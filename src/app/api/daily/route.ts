import { NextRequest, NextResponse } from 'next/server';
import { getGameRepository } from '@/db';
import type { CanonicalAnswer, Locale, RoundAftermath } from '@/db/types';
import {
  BAYESIAN_ALPHA,
  buildCrowdBreakdown,
  buildInterceptHint,
  getAgentRank,
  getUtcDateString,
} from '@/lib/engine';
import { parseMascotQuipPool } from '@/lib/quips';

export const dynamic = 'force-dynamic';

function getNextUtcMidnightIso(now: Date = new Date()): string {
  const next = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0),
  );
  return next.toISOString();
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const locale: Locale = searchParams.get('locale') === 'ru' ? 'ru' : 'en';
    const anonId = (searchParams.get('anonId') ?? '').trim();
    const caseParam = searchParams.get('case');

    if (!anonId || anonId.length < 8 || anonId.length > 64) {
      return NextResponse.json(
        { error: 'Valid anonId is required' },
        { status: 400 },
      );
    }

    const repo = getGameRepository();
    const todayUtc = getUtcDateString();
    const todaySet = await repo.getDailySetForDate(todayUtc);
    const allSets = await repo.getAllPublishedSets();

    if (!todaySet || allSets.length === 0) {
      return NextResponse.json(
        { error: 'No published daily cases found' },
        { status: 404 },
      );
    }

    const unlockedSets = allSets.filter(
      (s) => s.dateUtc <= todayUtc || s.id === todaySet.id,
    );

    let activeSet = todaySet;
    if (caseParam) {
      const requestedCase = Number(caseParam);
      const found = unlockedSets.find((s) => s.caseNumber === requestedCase);
      if (found) activeSet = found;
    }

    const [questions, session, rawMotto, rawMascotQuips] = await Promise.all([
      repo.getQuestionsBySetId(activeSet.id),
      repo.getOrCreateSession(anonId, activeSet.id, locale),
      repo.getAppSetting('daily_motto').catch(() => null),
      repo.getAppSetting('mascot_quips').catch(() => null),
    ]);
    const mascotQuips = parseMascotQuipPool(rawMascotQuips);

    let dailyMotto: { en: string; ru: string } | null = null;
    let dailyDispatch: {
      oracleTip?: { en: string; ru: string };
      yesterdayDigest?: { en: string; ru: string };
    } | null = null;
    if (rawMotto) {
      try {
        const parsed = JSON.parse(rawMotto) as {
          en?: string;
          ru?: string;
          oracleTip?: { en: string; ru: string };
          yesterdayDigest?: { en: string; ru: string };
        };
        if (parsed.en && parsed.ru) {
          dailyMotto = { en: parsed.en, ru: parsed.ru };
        }
        if (parsed.oracleTip || parsed.yesterdayDigest) {
          dailyDispatch = {
            oracleTip: parsed.oracleTip,
            yesterdayDigest: parsed.yesterdayDigest,
          };
        }
      } catch {
        // ignore malformed motto
      }
    }

    const [submissions, answersEntries] = await Promise.all([
      repo.getSessionSubmissions(session.id),
      Promise.all(
        questions.map(async (q) => [q.id, await repo.getCanonicalAnswers(q.id)] as const),
      ),
    ]);
    const answersByQuestionId = new Map<number, CanonicalAnswer[]>(answersEntries);

    // Build aftermath metadata for any already-completed rounds (for reload persistence)
    const aftermathByRound: Record<number, RoundAftermath> = {};
    for (const sub of submissions) {
      const q = questions.find((item) => item.id === sub.questionId);
      if (!q) continue;
      const answers = answersByQuestionId.get(q.id) ?? [];
      const totalAttempts = locale === 'ru' ? q.totalAttemptsRu : q.totalAttemptsEn;
      const { topTraps, rarestGem } = buildCrowdBreakdown(answers, totalAttempts, locale);
      aftermathByRound[sub.roundIndex] = {
        submission: sub,
        topTraps,
        rarestGem,
        totalCrowdPool: totalAttempts + BAYESIAN_ALPHA,
      };
    }

    // Restore active intercept hint if player used Intercept on an unanswered round
    let activeIntercept = null;
    if (session.interceptUsedRound !== null) {
      const alreadyAnswered = submissions.some(
        (s) => s.roundIndex === session.interceptUsedRound,
      );
      if (!alreadyAnswered) {
        const q = questions.find(
          (item) => item.roundIndex === session.interceptUsedRound,
        );
        if (q) {
          const answers = answersByQuestionId.get(q.id) ?? [];
          const totalAttempts =
            locale === 'ru' ? q.totalAttemptsRu : q.totalAttemptsEn;
          activeIntercept = buildInterceptHint(
            q.roundIndex,
            answers,
            totalAttempts,
            locale,
          );
        }
      }
    }

    let percentile: number | null = null;
    let agentRank = null;
    if (session.completedAt || submissions.length >= 7) {
      percentile = await repo.getSessionPercentile(
        activeSet.id,
        locale,
        session.totalStealth,
      );
      agentRank = getAgentRank(session.totalStealth, session.threatLevel);
    }

    return NextResponse.json({
      dailySet: {
        ...activeSet,
        isTodayDaily: activeSet.id === todaySet.id,
      },
      todayCaseNumber: todaySet.caseNumber,
      availableCases: [...unlockedSets].reverse().map((s) => ({
        caseNumber: s.caseNumber,
        themeEn: s.themeEn,
        themeRu: s.themeRu,
        isTodayDaily: s.id === todaySet.id,
      })),
      questions: questions.map((q) => ({
        id: q.id,
        roundIndex: q.roundIndex,
        prompt: locale === 'ru' ? q.promptRu : q.promptEn,
        hint: locale === 'ru' ? q.hintRu : q.hintEn,
        categoryType: q.categoryType,
        answerPoolSize: answersByQuestionId.get(q.id)?.length ?? 0,
        totalAttempts: locale === 'ru' ? q.totalAttemptsRu : q.totalAttemptsEn,
      })),
      session,
      submissions,
      aftermathByRound,
      activeIntercept,
      percentile,
      agentRank,
      nextResetUtc: getNextUtcMidnightIso(),
      dailyMotto,
      dailyDispatch,
      mascotQuips,
    });
  } catch (err) {
    console.error('[GET /api/daily]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
