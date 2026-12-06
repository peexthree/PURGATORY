import { NextRequest, NextResponse } from 'next/server';
import { getGameRepository } from '@/db';
import type { Locale, Question, RoundSubmission } from '@/db/types';
import {
  BAYESIAN_ALPHA,
  buildCrowdBreakdown,
  computeEffectivePopularity,
  evaluateRoundScore,
} from '@/lib/engine';
import { matchAnswer, normalizeText } from '@/lib/matching';
import { checkRateLimitDistributed, getClientIp } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const locale: Locale = searchParams.get('locale') === 'ru' ? 'ru' : 'en';
    const excludeParam = searchParams.get('exclude') ?? '';
    const excludeIds = new Set(
      excludeParam
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isInteger(n) && n > 0),
    );

    const repo = getGameRepository();
    const sets = await repo.getAllPublishedSets();
    if (sets.length === 0) {
      return NextResponse.json({ error: 'No cases available' }, { status: 404 });
    }

    const allQuestions: Question[] = [];
    for (const s of sets) {
      const qs = await repo.getQuestionsBySetId(s.id);
      for (const q of qs) allQuestions.push(q);
    }

    const pool = allQuestions.filter((q) => !excludeIds.has(q.id));
    const candidates = pool.length > 0 ? pool : allQuestions;
    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    const answers = await repo.getCanonicalAnswers(picked.id);

    return NextResponse.json({
      question: {
        id: picked.id,
        prompt: locale === 'ru' ? picked.promptRu : picked.promptEn,
        hint: locale === 'ru' ? picked.hintRu : picked.hintEn,
        categoryType: picked.categoryType,
        answerPoolSize: answers.length,
      },
    });
  } catch (err) {
    console.error('[GET /api/endless]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      anonId?: string;
      questionId?: number;
      roundNumber?: number;
      locale?: Locale;
      rawInput?: string;
      streakBefore?: number;
      currentThreatLevel?: number;
      confirmedAnswerId?: number | null;
      blitzFastBonus?: boolean;
      blitzTimedOut?: boolean;
      responseMs?: number | null;
    };

    const anonId = (body.anonId ?? '').trim();
    const questionId = Number(body.questionId);
    const roundNumber = Math.max(1, Number(body.roundNumber ?? 1));
    const locale: Locale = body.locale === 'ru' ? 'ru' : 'en';
    const blitzTimedOut = Boolean(body.blitzTimedOut);
    const blitzFastBonus = !blitzTimedOut && Boolean(body.blitzFastBonus);
    const responseMs =
      !blitzTimedOut &&
      typeof body.responseMs === 'number' &&
      Number.isFinite(body.responseMs)
        ? Math.max(400, Math.min(25_000, Math.round(body.responseMs)))
        : null;
    const rawInput = blitzTimedOut
      ? '[BLITZ_TIMEOUT]'
      : (body.rawInput ?? '').trim().slice(0, 120);
    const streakBefore = Math.max(0, Number(body.streakBefore ?? 0));
    const currentThreatLevel = Math.max(
      0,
      Math.min(100, Number(body.currentThreatLevel ?? 0)),
    );
    const confirmedAnswerId =
      body.confirmedAnswerId !== undefined && body.confirmedAnswerId !== null
        ? Number(body.confirmedAnswerId)
        : null;

    if (!anonId || !Number.isInteger(questionId) || !rawInput) {
      return NextResponse.json({ error: 'Invalid endless payload' }, { status: 400 });
    }

    const ip = getClientIp(request);
    const rl = await checkRateLimitDistributed(`endless:${anonId}:${ip}`, 50, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Too many requests. Retry in ${rl.retryAfterSec}s` },
        { status: 429 },
      );
    }

    const repo = getGameRepository();
    const sets = await repo.getAllPublishedSets();
    let question: Question | null = null;
    for (const s of sets) {
      const qs = await repo.getQuestionsBySetId(s.id);
      const found = qs.find((q) => q.id === questionId);
      if (found) {
        question = found;
        break;
      }
    }

    if (!question) {
      return NextResponse.json({ error: 'Question not found' }, { status: 404 });
    }

    const answers = await repo.getCanonicalAnswers(question.id);
    const match = blitzTimedOut
      ? ({ status: 'unmatched' } as const)
      : matchAnswer(rawInput, answers, locale, { confirmedAnswerId });

    if (!blitzTimedOut && match.status === 'confirm') {
      return NextResponse.json({
        status: 'confirm',
        suggestions: match.suggestions,
      });
    }

    const prevAttempts =
      locale === 'ru' ? question.totalAttemptsRu : question.totalAttemptsEn;
    const nextTotalAttempts = prevAttempts + 1;

    let canonicalAnswerId: number | null = null;
    let canonicalLabel: string | null = null;
    let effectivePopularity: number | null = null;

    if (match.status === 'matched') {
      canonicalAnswerId = match.answer.id;
      canonicalLabel = match.matchedLabel;
      const prevCount =
        locale === 'ru' ? match.answer.countRu : match.answer.countEn;
      const prior =
        locale === 'ru' ? match.answer.priorRu : match.answer.priorEn;
      effectivePopularity = computeEffectivePopularity(
        prevCount + 1,
        nextTotalAttempts,
        prior,
      );
    } else if (!blitzTimedOut) {
      await repo.recordUnmatchedInput(
        question.id,
        locale,
        normalizeText(rawInput),
        rawInput,
      );
    }

    const evaluation = evaluateRoundScore({
      effectivePopularity,
      streakBeforeRound: streakBefore,
      overdriveUsed: false,
      currentThreatLevel,
      blitzFastBonus,
      responseMs,
    });

    const { topTraps, rarestGem } = buildCrowdBreakdown(
      answers,
      nextTotalAttempts,
      locale,
    );

    const submission: RoundSubmission = {
      id: Date.now(),
      sessionId: 0,
      questionId: question.id,
      roundIndex: roundNumber,
      canonicalAnswerId,
      canonicalLabel,
      rawInput,
      effectivePopularity: evaluation.effectivePopularity,
      baseStealth: evaluation.baseStealth,
      finalStealth: evaluation.finalStealth,
      threatDelta: evaluation.threatDelta,
      overdriveUsed: false,
      tier: evaluation.tier,
      streakAfter: evaluation.newStreak,
      createdAt: new Date().toISOString(),
    };

    return NextResponse.json({
      status: 'resolved',
      aftermath: {
        submission,
        topTraps,
        rarestGem,
        totalCrowdPool: nextTotalAttempts + BAYESIAN_ALPHA,
        purityHalo: evaluation.purityHalo,
        redemptionBonus: evaluation.redemptionBonus,
        blitzBonus: evaluation.blitzBonus,
        speedBonusPts: evaluation.speedBonusPts,
        speedBonusPct: evaluation.speedBonusPct,
        responseMs: evaluation.responseMs,
      },
      newStreak: evaluation.newStreak,
    });
  } catch (err) {
    console.error('[POST /api/endless]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
