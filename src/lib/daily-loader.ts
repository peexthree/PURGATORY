import { getGameRepository } from '@/db';
import type {
  AgentRank,
  CanonicalAnswer,
  DailySet,
  InterceptHint,
  Locale,
  PlayerSession,
  RoundAftermath,
  RoundSubmission,
} from '@/db/types';
import { getUtcDateString } from './engine';
import { parseMascotQuipPool, type MascotQuipPool } from './quips';

export interface DailyQuestionDto {
  id: number;
  roundIndex: number;
  prompt: string;
  hint: string;
  categoryType: string;
  answerPoolSize?: number;
  totalAttempts?: number;
}

export interface CaseOptionDto {
  caseNumber: number;
  themeEn: string;
  themeRu: string;
  isTodayDaily: boolean;
}

export interface DailyDispatchDto {
  oracleTip?: { en: string; ru: string };
  yesterdayDigest?: { en: string; ru: string };
}

export interface DailyApiPayload {
  dailySet: DailySet & { isTodayDaily: boolean };
  todayCaseNumber: number;
  availableCases: CaseOptionDto[];
  questions: DailyQuestionDto[];
  session: PlayerSession;
  submissions: RoundSubmission[];
  aftermathByRound: Record<number, RoundAftermath>;
  activeIntercept: InterceptHint | null;
  percentile: number | null;
  agentRank: AgentRank | null;
  nextResetUtc: string;
  dailyMotto?: { en: string; ru: string } | null;
  dailyDispatch?: DailyDispatchDto | null;
  mascotQuips?: MascotQuipPool | null;
}

export function getNextUtcMidnightIso(now: Date = new Date()): string {
  const next = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0),
  );
  return next.toISOString();
}

export function parseDailyMotto(rawMotto: string | null): {
  dailyMotto: { en: string; ru: string } | null;
  dailyDispatch: DailyDispatchDto | null;
} {
  if (!rawMotto) return { dailyMotto: null, dailyDispatch: null };
  try {
    const parsed = JSON.parse(rawMotto) as {
      en?: string;
      ru?: string;
      oracleTip?: { en: string; ru: string };
      yesterdayDigest?: { en: string; ru: string };
    };
    const dailyMotto =
      parsed.en && parsed.ru ? { en: parsed.en, ru: parsed.ru } : null;
    const dailyDispatch =
      parsed.oracleTip || parsed.yesterdayDigest
        ? {
            oracleTip: parsed.oracleTip,
            yesterdayDigest: parsed.yesterdayDigest,
          }
        : null;
    return { dailyMotto, dailyDispatch };
  } catch {
    return { dailyMotto: null, dailyDispatch: null };
  }
}

/**
 * Loads public daily trial payload on the server for SSR initial paint,
 * avoiding an empty PURGATORY // 0 loading screen before client hydration.
 */
export async function loadPublicDailyPayload(
  locale: Locale,
  requestedCaseNumber?: number | null,
): Promise<DailyApiPayload | null> {
  try {
    const repo = getGameRepository();
    const todayUtc = getUtcDateString();
    const [todaySet, allSets, rawMotto, rawMascotQuips] = await Promise.all([
      repo.getDailySetForDate(todayUtc),
      repo.getAllPublishedSets(),
      repo.getAppSetting('daily_motto').catch(() => null),
      repo.getAppSetting('mascot_quips').catch(() => null),
    ]);

    if (!todaySet || allSets.length === 0) return null;

    const unlockedSets = allSets.filter(
      (s) => s.dateUtc <= todayUtc || s.id === todaySet.id,
    );

    let activeSet = todaySet;
    if (requestedCaseNumber && Number.isInteger(requestedCaseNumber)) {
      const found = unlockedSets.find((s) => s.caseNumber === requestedCaseNumber);
      if (found) activeSet = found;
    }

    const questions = await repo.getQuestionsBySetId(activeSet.id);
    const answersEntries = await Promise.all(
      questions.map(async (q) => [q.id, await repo.getCanonicalAnswers(q.id)] as const),
    );
    const answersByQuestionId = new Map<number, CanonicalAnswer[]>(answersEntries);
    const { dailyMotto, dailyDispatch } = parseDailyMotto(rawMotto);
    const mascotQuips = parseMascotQuipPool(rawMascotQuips);

    const placeholderSession: PlayerSession = {
      id: 0,
      anonId: '',
      setId: activeSet.id,
      locale,
      totalStealth: 0,
      threatLevel: 0,
      streakCount: 0,
      maxStreak: 0,
      overdriveUsedRound: null,
      interceptUsedRound: null,
      bargainUsedRound: null,
      appealUsedRound: null,
      completedAt: null,
      createdAt: new Date().toISOString(),
    };

    return {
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
      session: placeholderSession,
      submissions: [],
      aftermathByRound: {},
      activeIntercept: null,
      percentile: null,
      agentRank: null,
      nextResetUtc: getNextUtcMidnightIso(),
      dailyMotto,
      dailyDispatch,
      mascotQuips,
    };
  } catch (err) {
    console.error('[loadPublicDailyPayload]', err);
    return null;
  }
}
