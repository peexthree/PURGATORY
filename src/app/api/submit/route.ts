import { NextRequest, NextResponse } from 'next/server';
import { getGameRepository } from '@/db';
import type { Locale } from '@/db/types';
import {
  BAYESIAN_ALPHA,
  buildCrowdBreakdown,
  computeEffectivePopularity,
  evaluateRoundScore,
  getAgentRank,
} from '@/lib/engine';
import { matchAnswer, normalizeText } from '@/lib/matching';
import { checkRateLimitDistributed, getClientIp } from '@/lib/rate-limit';

const MAX_FUZZY_PROMPTS_PER_ROUND = 2;

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      anonId?: string;
      sessionId?: number;
      roundIndex?: number;
      locale?: Locale;
      rawInput?: string;
      overdrive?: boolean;
      confirmedAnswerId?: number | null;
      blitzFastBonus?: boolean;
      blitzTimedOut?: boolean;
      responseMs?: number | null;
    };

    const anonId = (body.anonId ?? '').trim();
    const sessionId = Number(body.sessionId);
    const roundIndex = Number(body.roundIndex);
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
    const overdriveRequested = Boolean(body.overdrive);
    const confirmedAnswerId =
      body.confirmedAnswerId !== undefined && body.confirmedAnswerId !== null
        ? Number(body.confirmedAnswerId)
        : null;

    if (
      !anonId ||
      !Number.isInteger(sessionId) ||
      !Number.isInteger(roundIndex) ||
      roundIndex < 1 ||
      roundIndex > 7 ||
      !rawInput
    ) {
      return NextResponse.json({ error: 'Invalid submission payload' }, { status: 400 });
    }

    const ip = getClientIp(request);
    const rl = await checkRateLimitDistributed(`submit:${anonId}:${ip}`, 40, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Too many requests. Retry in ${rl.retryAfterSec}s` },
        { status: 429 },
      );
    }

    const repo = getGameRepository();
    const session = await repo.getSessionById(sessionId);
    if (!session || session.anonId !== anonId || session.locale !== locale) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 });
    }

    const existingSubs = await repo.getSessionSubmissions(session.id);
    if (existingSubs.some((s) => s.roundIndex === roundIndex)) {
      return NextResponse.json(
        { error: 'Round already submitted' },
        { status: 409 },
      );
    }

    const expectedNextRound = existingSubs.length + 1;
    if (roundIndex !== expectedNextRound) {
      return NextResponse.json(
        { error: `Expected round ${expectedNextRound}` },
        { status: 409 },
      );
    }

    if (overdriveRequested && session.overdriveUsedRound !== null) {
      return NextResponse.json(
        { error: 'Double Agent overdrive already used in this session' },
        { status: 409 },
      );
    }

    const question = await repo.getQuestionByRound(session.setId, roundIndex);
    if (!question) {
      return NextResponse.json({ error: 'Question not found' }, { status: 404 });
    }

    const answers = await repo.getCanonicalAnswers(question.id);
    const match = blitzTimedOut
      ? ({ status: 'unrecognized' } as const)
      : matchAnswer(rawInput, answers, locale, { confirmedAnswerId });

    // Non-penalizing fuzzy typo confirmation ("Did you mean...?") capped at 2x per round
    let fuzzyCapReached = false;
    if (!blitzTimedOut && match.status === 'confirm') {
      const usedPrompts = await repo.getFuzzyPromptCount(session.id, roundIndex);
      if (usedPrompts < MAX_FUZZY_PROMPTS_PER_ROUND) {
        const newUsed = await repo.incrementFuzzyPromptCount(session.id, roundIndex);
        return NextResponse.json({
          status: 'confirm',
          suggestions: match.suggestions,
          remainingConfirms: MAX_FUZZY_PROMPTS_PER_ROUND - newUsed,
        });
      }
      fuzzyCapReached = true;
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
      // Log unrecognized or fuzzy-cap-exceeded inputs for future dictionary curation
      await repo.recordUnmatchedInput(
        question.id,
        locale,
        normalizeText(rawInput),
        rawInput,
      );
    }

    const evaluation = evaluateRoundScore({
      effectivePopularity,
      streakBeforeRound: session.streakCount,
      overdriveUsed: overdriveRequested,
      currentThreatLevel: session.threatLevel,
      blitzFastBonus,
      responseMs,
    });

    const newMaxStreak = Math.max(session.maxStreak, evaluation.newStreak);
    const isFinalRound = roundIndex === 7;

    let updatedSession;
    let submission;
    try {
      const recorded = await repo.recordRoundSubmission({
        sessionId: session.id,
        questionId: question.id,
        roundIndex,
        locale,
        canonicalAnswerId,
        canonicalLabel,
        rawInput,
        effectivePopularity: evaluation.effectivePopularity,
        baseStealth: evaluation.baseStealth,
        finalStealth: evaluation.finalStealth,
        threatDelta: evaluation.threatDelta,
        overdriveUsed: overdriveRequested,
        tier: evaluation.tier,
        newStreak: evaluation.newStreak,
        newMaxStreak,
        isFinalRound,
      });
      updatedSession = recorded.session;
      submission = recorded.submission;
    } catch (err) {
      const code = (err as { code?: string })?.code;
      const msg = err instanceof Error ? err.message : '';
      if (code === '23505' || code === 'SQLITE_CONSTRAINT_UNIQUE' || msg.includes('UNIQUE constraint')) {
        return NextResponse.json({ error: 'Round already submitted' }, { status: 409 });
      }
      throw err;
    }

    const updatedAnswers = await repo.getCanonicalAnswers(question.id);
    const { topTraps, rarestGem } = buildCrowdBreakdown(
      updatedAnswers,
      nextTotalAttempts,
      locale,
    );

    let percentile: number | null = null;
    let agentRank = null;
    if (isFinalRound) {
      percentile = await repo.getSessionPercentile(
        session.setId,
        locale,
        updatedSession.totalStealth,
      );
      agentRank = getAgentRank(
        updatedSession.totalStealth,
        updatedSession.threatLevel,
      );
    }

    return NextResponse.json({
      status: 'resolved',
      fuzzyCapReached,
      session: updatedSession,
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
      percentile,
      agentRank,
    });
  } catch (err) {
    console.error('[POST /api/submit]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
