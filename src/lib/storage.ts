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
