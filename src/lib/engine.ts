import type {
  AgentRank,
  CanonicalAnswer,
  ClearanceTier,
  CrowdTopEntry,
  InterceptHint,
  Locale,
} from '@/db/types';

/**
 * Bayesian virtual crowd sample size (cold-start protection).
 * Blends LLM/curated prior weights with live crowd counts until traffic exceeds ~1,000/day.
 */
export const BAYESIAN_ALPHA = 150;
export const MAX_ROUND_STEALTH = 1500;
export const RARE_THRESHOLD = 0.10; // <10% builds Ghost Chain & wins Double Agent

export function computeEffectivePopularity(
  realCount: number,
  totalAttempts: number,
  priorWeight: number,
  alpha: number = BAYESIAN_ALPHA,
): number {
  const safeTotal = Math.max(0, totalAttempts);
  const safeCount = Math.max(0, realCount);
  const safePrior = Math.min(0.95, Math.max(0.0005, priorWeight));
  const raw = (safeCount + alpha * safePrior) / (safeTotal + alpha);
  return Math.min(0.99, Math.max(0.0005, raw));
}

export function computeBaseStealth(effectivePopularity: number): number {
  const clamped = Math.min(0.99, Math.max(0.0005, effectivePopularity));
  return Math.round(MAX_ROUND_STEALTH * (1 - Math.sqrt(clamped)));
}

export function getTierForPopularity(effectivePopularity: number | null): ClearanceTier {
  if (effectivePopularity === null) return 'BURNED';
  if (effectivePopularity < 0.015) return 'GHOST';
  if (effectivePopularity < 0.06) return 'SHADOW';
  if (effectivePopularity < 0.18) return 'COVERT';
  return 'EXPOSED';
}

export function getStreakMultiplier(streakBeforeRound: number): number {
  if (streakBeforeRound >= 3) return 1.35;
  if (streakBeforeRound === 2) return 1.2;
  if (streakBeforeRound === 1) return 1.1;
  return 1.0;
}

export interface ScoreEvaluation {
  tier: ClearanceTier;
  effectivePopularity: number | null;
  baseStealth: number;
  finalStealth: number;
  threatDelta: number;
  newStreak: number;
  purityHalo: boolean;
  redemptionBonus: boolean;
  blitzBonus: boolean;
}

export function evaluateRoundScore(params: {
  effectivePopularity: number | null;
  streakBeforeRound: number;
  overdriveUsed: boolean;
  currentThreatLevel?: number;
  blitzFastBonus?: boolean;
}): ScoreEvaluation {
  const {
    effectivePopularity,
    streakBeforeRound,
    overdriveUsed,
    currentThreatLevel = 0,
    blitzFastBonus = false,
  } = params;

  if (effectivePopularity === null) {
    return {
      tier: 'BURNED',
      effectivePopularity: null,
      baseStealth: 0,
      finalStealth: 0,
      threatDelta: overdriveUsed ? 32 : 25,
      newStreak: 0,
      purityHalo: false,
      redemptionBonus: false,
      blitzBonus: false,
    };
  }

  const tier = getTierForPopularity(effectivePopularity);
  const baseStealth = computeBaseStealth(effectivePopularity);
  const streakMult = getStreakMultiplier(streakBeforeRound);
  const isRare = effectivePopularity < RARE_THRESHOLD;

  let finalStealth = Math.round(baseStealth * streakMult);
  let threatDelta = 0;
  let purityHalo = false;
  let redemptionBonus = false;
  let blitzBonus = false;

  if (tier === 'GHOST') {
    if (currentThreatLevel > 0) {
      threatDelta = -12;
      redemptionBonus = true;
    } else {
      threatDelta = -4;
      purityHalo = true;
    }
  } else if (tier === 'SHADOW') {
    threatDelta = 0;
  } else if (tier === 'COVERT') {
    threatDelta = 6;
  } else {
    threatDelta = 18;
  }

  if (overdriveUsed) {
    if (isRare) {
      finalStealth = Math.round(baseStealth * streakMult * 2);
      threatDelta = Math.min(threatDelta, -8);
    } else {
      // Double Agent backfire when picking a common >=10% answer
      finalStealth = 0;
      threatDelta = 28;
      purityHalo = false;
      redemptionBonus = false;
    }
  }

  if (purityHalo && finalStealth > 0) {
    finalStealth += 150;
  }

  if (blitzFastBonus && finalStealth > 0) {
    finalStealth = Math.round(finalStealth * 1.15);
    blitzBonus = true;
  }

  const newStreak =
    isRare && !(overdriveUsed && !isRare) ? streakBeforeRound + 1 : 0;

  return {
    tier,
    effectivePopularity,
    baseStealth,
    finalStealth,
    threatDelta,
    newStreak,
    purityHalo,
    redemptionBonus,
    blitzBonus,
  };
}

export function getAgentRank(totalStealth: number, threatLevel: number): AgentRank {
  if (threatLevel >= 85) return 'BURN_NOTICE';
  if (totalStealth >= 9000 && threatLevel <= 30) return 'PHANTOM';
  if (totalStealth >= 7200 && threatLevel <= 55) return 'OPERATIVE';
  if (totalStealth >= 5000) return 'SLEEPER';
  return 'COMPROMISED';
}

export function buildCrowdBreakdown(
  answers: CanonicalAnswer[],
  totalAttempts: number,
  locale: Locale,
): { topTraps: CrowdTopEntry[]; rarestGem: CrowdTopEntry | null } {
  const entries: CrowdTopEntry[] = answers.map((ans) => {
    const count = locale === 'ru' ? ans.countRu : ans.countEn;
    const prior = locale === 'ru' ? ans.priorRu : ans.priorEn;
    const label = locale === 'ru' ? ans.canonicalRu : ans.canonicalEn;
    return {
      answerId: ans.id,
      label,
      count,
      effectiveShare: computeEffectivePopularity(count, totalAttempts, prior),
    };
  });

  const sortedDesc = [...entries].sort(
    (a, b) => b.effectiveShare - a.effectiveShare,
  );
  const topTraps = sortedDesc.slice(0, 5);
  const rarestGem = sortedDesc.length > 0 ? sortedDesc[sortedDesc.length - 1] : null;

  return { topTraps, rarestGem };
}

/**
 * Generates a tactical "INTERCEPT / ПЕРЕХВАТ" mask for the Top-3 most crowded trap answers.
 * E.g. "France" -> "F•••••" (first visible character + bullet mask).
 */
export function maskTrapLabel(rawLabel: string): {
  maskedLabel: string;
  firstLetter: string;
  lengthHint: number;
} {
  const trimmed = rawLabel.trim();
  const chars = Array.from(trimmed);
  const firstLetter = chars[0] ?? '?';
  const maskedLabel = chars
    .map((ch, idx) => {
      if (idx === 0) return ch;
      if (ch === ' ' || ch === '-') return ch;
      return '•';
    })
    .join('');
  return { maskedLabel, firstLetter, lengthHint: chars.length };
}

export function buildInterceptHint(
  roundIndex: number,
  answers: CanonicalAnswer[],
  totalAttempts: number,
  locale: Locale,
  limit: number = 3,
): InterceptHint {
  const { topTraps } = buildCrowdBreakdown(answers, totalAttempts, locale);
  const traps = topTraps.slice(0, Math.max(1, Math.min(5, limit))).map((item) => {
    const masked = maskTrapLabel(item.label);
    return {
      ...masked,
      effectiveShare: item.effectiveShare,
    };
  });

  if (traps.length === 0) {
    traps.push({
      maskedLabel: '••••',
      firstLetter: '?',
      lengthHint: 4,
      effectiveShare: 0.25,
    });
  }

  return {
    roundIndex,
    traps,
  };
}

export function getUtcDateString(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}
