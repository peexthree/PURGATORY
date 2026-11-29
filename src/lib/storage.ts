'use client';

import type { AgentRank, Locale } from '@/db/types';

const STORAGE_KEY = 'redacted_zero_profile_v1';

export interface CompletedCaseRecord {
  caseNumber: number;
  dateUtc: string;
  locale: Locale;
  totalStealth: number;
  threatLevel: number;
  percentile: number;
  rank: AgentRank;
}

export interface ReliquaryGem {
  label: string;
  popularity: number; // 0..1
  caseNumber: number;
  locale: Locale;
}

export interface AchievementDef {
  id: string;
  branch: 'light' | 'abyss';
  icon: string;
  titleRu: string;
  titleEn: string;
  descRu: string;
  descEn: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'pilgrim_3',
    branch: 'light',
    icon: '🕊️',
    titleRu: 'Пилигрим',
    titleEn: 'Pilgrim',
    descRu: 'Серия из 3+ ежедневных судов подряд',
    descEn: '3+ daily trials streak',
  },
  {
    id: 'guardian_pure',
    branch: 'light',
    icon: '🛡️',
    titleRu: 'Хранитель Чистоты',
    titleEn: 'Pure Guardian',
    descRu: 'Завершить суд с 0% Греха',
    descEn: 'Finish a trial with 0% Sin',
  },
  {
    id: 'archangel_rank',
    branch: 'light',
    icon: '👑',
    titleRu: 'Архангел',
    titleEn: 'Archangel',
    descRu: 'Достичь ранга АРХАНГЕЛ',
    descEn: 'Achieve ARCHANGEL rank',
  },
  {
    id: 'crowd_favorite',
    branch: 'abyss',
    icon: '🐑',
    titleRu: 'Любимец толпы',
    titleEn: 'Crowd Favorite',
    descRu: '3 раза за суд попасть в #1 ответ толпы',
    descEn: 'Hit the #1 crowd trap 3 times in one trial',
  },
  {
    id: 'sold_soul',
    branch: 'abyss',
    icon: '😈',
    titleRu: 'Продажная душа',
    titleEn: 'Sold Soul',
    descRu: 'Принять 5 Сделок с Бесом',
    descEn: "Accept 5 Devil's Bargains",
  },
  {
    id: 'icarus',
    branch: 'abyss',
    icon: '🔥',
    titleRu: 'Икар',
    titleEn: 'Icarus',
    descRu: 'Сгореть на Вере ×2 при серии ×1.35',
    descEn: 'Burn on Faith ×2 with a ×1.35 streak',
  },
];

export interface LocalProfile {
  version: 1;
  anonId: string;
  locale: Locale;
  muted: boolean;
  currentStreak: number;
  bestStreak: number;
  lastDailyDateUtc: string | null;
  bestStealth: number;
  history: CompletedCaseRecord[];
  reliquary: ReliquaryGem[];
  achievements: string[];
  bargainsAccepted: number;
  endlessBestRounds: number;
  endlessBestGrace: number;
}

function generateAnonId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `op-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function detectInitialLocale(): Locale {
  if (typeof navigator === 'undefined') return 'en';
  const lang = navigator.language.toLowerCase();
  return lang.startsWith('ru') ? 'ru' : 'en';
}

export function loadLocalProfile(): LocalProfile {
  if (typeof window === 'undefined') {
    return {
      version: 1,
      anonId: 'ssr-placeholder',
      locale: 'en',
      muted: false,
      currentStreak: 0,
      bestStreak: 0,
      lastDailyDateUtc: null,
      bestStealth: 0,
      history: [],
      reliquary: [],
      achievements: [],
      bargainsAccepted: 0,
      endlessBestRounds: 0,
      endlessBestGrace: 0,
    };
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalProfile>;
      if (parsed && parsed.version === 1 && typeof parsed.anonId === 'string') {
        return {
          version: 1,
          anonId: parsed.anonId,
          locale: parsed.locale === 'ru' ? 'ru' : 'en',
          muted: Boolean(parsed.muted),
          currentStreak: Number(parsed.currentStreak ?? 0),
          bestStreak: Number(parsed.bestStreak ?? 0),
          lastDailyDateUtc: parsed.lastDailyDateUtc ?? null,
          bestStealth: Number(parsed.bestStealth ?? 0),
          history: Array.isArray(parsed.history) ? parsed.history.slice(0, 30) : [],
          reliquary: Array.isArray(parsed.reliquary) ? parsed.reliquary.slice(0, 10) : [],
          achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
          bargainsAccepted: Number(parsed.bargainsAccepted ?? 0),
          endlessBestRounds: Number(parsed.endlessBestRounds ?? 0),
          endlessBestGrace: Number(parsed.endlessBestGrace ?? 0),
        };
      }
    }
  } catch {
    // Ignore corrupt localStorage and initialize clean profile
  }

  const fresh: LocalProfile = {
    version: 1,
    anonId: generateAnonId(),
    locale: detectInitialLocale(),
    muted: false,
    currentStreak: 0,
    bestStreak: 0,
    lastDailyDateUtc: null,
    bestStealth: 0,
    history: [],
    reliquary: [],
    achievements: [],
    bargainsAccepted: 0,
    endlessBestRounds: 0,
    endlessBestGrace: 0,
  };
  saveLocalProfile(fresh);
  return fresh;
}

export function saveLocalProfile(profile: LocalProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

function isConsecutiveUtcDay(prevDateUtc: string, nextDateUtc: string): boolean {
  const prevMs = Date.parse(`${prevDateUtc}T00:00:00Z`);
  const nextMs = Date.parse(`${nextDateUtc}T00:00:00Z`);
  return Math.round((nextMs - prevMs) / 86_400_000) === 1;
}

export function recordCompletedCase(
  profile: LocalProfile,
  record: CompletedCaseRecord,
  isTodayDaily: boolean,
): LocalProfile {
  const alreadyRecorded = profile.history.some(
    (h) => h.caseNumber === record.caseNumber && h.locale === record.locale,
  );

  let nextStreak = profile.currentStreak;
  let nextBestStreak = profile.bestStreak;
  let nextLastDaily = profile.lastDailyDateUtc;

  if (isTodayDaily && profile.lastDailyDateUtc !== record.dateUtc) {
    if (
      profile.lastDailyDateUtc &&
      isConsecutiveUtcDay(profile.lastDailyDateUtc, record.dateUtc)
    ) {
      nextStreak = profile.currentStreak + 1;
    } else {
      nextStreak = 1;
    }
    nextBestStreak = Math.max(profile.bestStreak, nextStreak);
    nextLastDaily = record.dateUtc;
  }

  const nextHistory = alreadyRecorded
    ? profile.history
    : [record, ...profile.history].slice(0, 30);

  const updated: LocalProfile = {
    ...profile,
    currentStreak: nextStreak,
    bestStreak: nextBestStreak,
    lastDailyDateUtc: nextLastDaily,
    bestStealth: Math.max(profile.bestStealth, record.totalStealth),
    history: nextHistory,
  };
  saveLocalProfile(updated);
  return updated;
}

export function recordRareGem(
  profile: LocalProfile,
  gem: ReliquaryGem,
): LocalProfile {
  const existing = profile.reliquary ?? [];
  if (
    existing.some(
      (g) => g.label === gem.label && g.caseNumber === gem.caseNumber,
    )
  ) {
    return profile;
  }
  const next = [...existing, gem]
    .sort((a, b) => a.popularity - b.popularity)
    .slice(0, 10);
  const updated: LocalProfile = { ...profile, reliquary: next };
  saveLocalProfile(updated);
  return updated;
}

export function unlockAchievements(
  profile: LocalProfile,
  newIds: string[],
): LocalProfile {
  if (newIds.length === 0) return profile;
  const set = new Set(profile.achievements ?? []);
  let changed = false;
  for (const id of newIds) {
    if (!set.has(id)) {
      set.add(id);
      changed = true;
    }
  }
  if (!changed) return profile;
  const updated: LocalProfile = { ...profile, achievements: Array.from(set) };
  saveLocalProfile(updated);
  return updated;
}

export function recordBargainAccepted(profile: LocalProfile): LocalProfile {
  const nextCount = (profile.bargainsAccepted ?? 0) + 1;
  const set = new Set(profile.achievements ?? []);
  if (nextCount >= 5) set.add('sold_soul');
  const updated: LocalProfile = {
    ...profile,
    bargainsAccepted: nextCount,
    achievements: Array.from(set),
  };
  saveLocalProfile(updated);
  return updated;
}

export function recordEndlessResult(
  profile: LocalProfile,
  rounds: number,
  grace: number,
): LocalProfile {
  const updated: LocalProfile = {
    ...profile,
    endlessBestRounds: Math.max(profile.endlessBestRounds ?? 0, rounds),
    endlessBestGrace: Math.max(profile.endlessBestGrace ?? 0, grace),
  };
  saveLocalProfile(updated);
  return updated;
}
