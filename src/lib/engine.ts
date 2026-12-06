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
export const BLITZ_DURATION_MS = 25_000;
export const MAX_SPEED_BONUS_RATE = 0.25; // Up to +25% bonus PTS for faster answers

export function computeSpeedBonusMultiplier(
  responseMs: number | null | undefined,
  maxDurationMs: number = BLITZ_DURATION_MS,
): number {
  if (typeof responseMs !== 'number' || !Number.isFinite(responseMs) || maxDurationMs <= 0) {
    return 0;
  }
  const clamped = Math.max(0, Math.min(maxDurationMs, responseMs));
  const ratio = 1 - clamped / maxDurationMs;
  return MAX_SPEED_BONUS_RATE * ratio;
}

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
  speedBonusPts: number;
  speedBonusPct: number;
  responseMs: number | null;
}

export function evaluateRoundScore(params: {
  effectivePopularity: number | null;
  streakBeforeRound: number;
  overdriveUsed: boolean;
  currentThreatLevel?: number;
  blitzFastBonus?: boolean;
  responseMs?: number | null;
}): ScoreEvaluation {
  const {
    effectivePopularity,
    streakBeforeRound,
    overdriveUsed,
    currentThreatLevel = 0,
    blitzFastBonus = false,
    responseMs = null,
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
      speedBonusPts: 0,
      speedBonusPct: 0,
      responseMs: typeof responseMs === 'number' && Number.isFinite(responseMs) ? Math.round(responseMs) : null,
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

  let speedBonusPts = 0;
  let speedBonusPct = 0;
  const normalizedResponseMs =
    typeof responseMs === 'number' && Number.isFinite(responseMs)
      ? Math.max(0, Math.min(BLITZ_DURATION_MS, Math.round(responseMs)))
      : null;

  if (finalStealth > 0) {
    if (normalizedResponseMs !== null) {
      const rate = computeSpeedBonusMultiplier(normalizedResponseMs);
      speedBonusPts = Math.round(finalStealth * rate);
      speedBonusPct = Math.round(rate * 100);
      finalStealth += speedBonusPts;
      blitzBonus = speedBonusPct >= 10;
    } else if (blitzFastBonus) {
      speedBonusPts = Math.round(finalStealth * 0.15);
      speedBonusPct = 15;
      finalStealth += speedBonusPts;
      blitzBonus = true;
    }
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
    speedBonusPts,
    speedBonusPct,
    responseMs: normalizedResponseMs,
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

/**
 * Computes soul position (5..95%) along Inferno (0%) <-> Purgatory (50%) <-> 7th Heaven (100%).
 */
export function computeSoulPosPct(totalGrace: number, threatLevel: number): number {
  const gracePush = Math.min(50, (totalGrace / 10000) * 50);
  const sinPull = Math.min(50, (threatLevel / 100) * 50);
  return Math.max(5, Math.min(95, Math.round((50 + gracePush - sinPull) * 10) / 10));
}

export function getHeavenLevel(totalGrace: number, threatLevel: number): number {
  const pos = computeSoulPosPct(totalGrace, threatLevel);
  if (pos >= 86) return 7;
  if (pos >= 75) return 6;
  if (pos >= 64) return 5;
  if (pos >= 54) return 4;
  if (pos >= 43) return 3;
  if (pos >= 30) return 2;
  return 1;
}

export function getRoundTrajectoryEmoji(sub: {
  tier: string;
  overdriveUsed?: boolean;
  effectivePopularity?: number | null;
}): string {
  if (sub.overdriveUsed && (sub.tier === 'BURNED' || sub.tier === 'EXPOSED')) {
    return '⚡';
  }
  if (
    sub.tier === 'GHOST' &&
    sub.effectivePopularity !== null &&
    sub.effectivePopularity !== undefined &&
    sub.effectivePopularity < 0.01
  ) {
    return '👑';
  }
  switch (sub.tier) {
    case 'GHOST':
      return '✨';
    case 'SHADOW':
      return '🕊️';
    case 'COVERT':
      return '☁️';
    case 'EXPOSED':
      return '🔥';
    case 'BURNED':
    default:
      return '😈';
  }
}

export function buildVerdictSummary(params: {
  submissions: Array<{
    roundIndex: number;
    tier: string;
    overdriveUsed: boolean;
    effectivePopularity: number | null;
    canonicalLabel: string | null;
  }>;
  totalGrace: number;
  threatLevel: number;
  locale: Locale;
}): {
  emojiTrail: string;
  rarestPctStr: string | null;
  rarestRound: number | null;
  dramaLine: string;
  heavenLevel: number;
} {
  const ordered = [...params.submissions].sort((a, b) => a.roundIndex - b.roundIndex);
  const emojiTrail = ordered.map((s) => getRoundTrajectoryEmoji(s)).join(' ');
  const heavenLevel = getHeavenLevel(params.totalGrace, params.threatLevel);

  const validWithPop = ordered.filter(
    (s) => s.canonicalLabel !== null && s.effectivePopularity !== null,
  );
  let rarestSub = validWithPop[0] ?? null;
  for (const s of validWithPop) {
    if (
      s.effectivePopularity !== null &&
      rarestSub?.effectivePopularity !== null &&
      s.effectivePopularity < rarestSub.effectivePopularity
    ) {
      rarestSub = s;
    }
  }

  const rarestPct =
    rarestSub && rarestSub.effectivePopularity !== null
      ? Math.max(0.1, Math.round(rarestSub.effectivePopularity * 1000) / 10)
      : null;
  const rarestPctStr = rarestPct !== null ? `${rarestPct.toFixed(1)}%` : null;

  const isRu = params.locale === 'ru';
  const burnedLeap = ordered.find(
    (s) => s.overdriveUsed && (s.tier === 'BURNED' || s.tier === 'EXPOSED'),
  );
  const clutchLeap = ordered.find(
    (s) => s.overdriveUsed && (s.tier === 'GHOST' || s.tier === 'SHADOW'),
  );

  let dramaLine: string;
  if (burnedLeap) {
    dramaLine = isRu
      ? `Сгорел на Прыжке Веры на ${burnedLeap.roundIndex}-м вопросе`
      : `Burned on Leap of Faith at Trial #${burnedLeap.roundIndex}`;
  } else if (clutchLeap) {
    dramaLine = isRu
      ? `Идеальный Прыжок Веры x2 на ${clutchLeap.roundIndex}-м вопросе`
      : `Clutch Leap of Faith x2 at Trial #${clutchLeap.roundIndex}`;
  } else if (rarestPct !== null && rarestPct <= 1.0 && rarestSub) {
    dramaLine = isRu
      ? `Чудо в ${rarestSub.roundIndex}-м испытании (${rarestPctStr})`
      : `Miracle at Trial #${rarestSub.roundIndex} (${rarestPctStr})`;
  } else if (params.threatLevel >= 80) {
    dramaLine = isRu
      ? `Поглощён толпой (${params.threatLevel}% Греха)`
      : `Swallowed by the crowd (${params.threatLevel}% Sin)`;
  } else {
    dramaLine = isRu
      ? `Дошёл до ${heavenLevel}-го Неба (${params.threatLevel}% Греха)`
      : `Reached ${heavenLevel}th Heaven (${params.threatLevel}% Sin)`;
  }

  return {
    emojiTrail,
    rarestPctStr,
    rarestRound: rarestSub?.roundIndex ?? null,
    dramaLine,
    heavenLevel,
  };
}
