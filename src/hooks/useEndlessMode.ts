'use client';

import { useCallback, useState } from 'react';
import type { Locale, RoundAftermath } from '@/db/types';
import type { FuzzySuggestion } from '@/lib/matching';
import { soundFx } from '@/lib/sound';
import { recordEndlessResult, recordRareGem, type LocalProfile } from '@/lib/storage';

export interface EndlessQuestion {
  id: number;
  prompt: string;
  hint: string;
  categoryType: string;
  answerPoolSize?: number;
}

interface UseEndlessModeOptions {
  profile: LocalProfile | null;
  locale: Locale;
  muted: boolean;
  submitting: boolean;
  setSubmitting: (v: boolean) => void;
  setActionError: (msg: string | null) => void;
  onProfileUpdate: (updated: LocalProfile) => void;
  onClearVerdict: () => void;
}

/**
 * Encapsulates Endless Purgatory Survival Mode state, question fetching, and answer submission.
 */
export function useEndlessMode({
  profile,
  locale,
  muted,
  submitting,
  setSubmitting,
  setActionError,
  onProfileUpdate,
  onClearVerdict,
}: UseEndlessModeOptions) {
  const [endlessActive, setEndlessActive] = useState(false);
  const [endlessQuestion, setEndlessQuestion] = useState<EndlessQuestion | null>(null);
  const [endlessGrace, setEndlessGrace] = useState(0);
  const [endlessSin, setEndlessSin] = useState(0);
  const [endlessStreak, setEndlessStreak] = useState(0);
  const [endlessRounds, setEndlessRounds] = useState(0);
  const [endlessMisses, setEndlessMisses] = useState(0);
  const [endlessSeenIds, setEndlessSeenIds] = useState<number[]>([]);
  const [endlessAftermath, setEndlessAftermath] = useState<RoundAftermath | null>(null);
  const [endlessFuzzy, setEndlessFuzzy] = useState<FuzzySuggestion[] | null>(null);
  const [endlessLoading, setEndlessLoading] = useState(false);
  const [endlessGameOver, setEndlessGameOver] = useState(false);

  const fetchNextEndlessQuestion = useCallback(
    async (seenIds: number[]) => {
      setEndlessLoading(true);
      setActionError(null);
      try {
        const qs = new URLSearchParams({
          locale,
          exclude: seenIds.slice(-40).join(','),
        });
        const res = await fetch(`/api/endless?${qs.toString()}`, {
          cache: 'no-store',
        });
        if (!res.ok) throw new Error('Failed to load endless question');
        const json = await res.json();
        setEndlessQuestion(json.question);
        setEndlessSeenIds((prev) => [...prev, json.question.id]);
      } catch {
        setActionError(
          locale === 'ru'
            ? 'Не удалось загрузить вопрос выживания'
            : 'Failed to load survival question',
        );
      } finally {
        setEndlessLoading(false);
      }
    },
    [locale, setActionError],
  );

  const handleStartEndless = useCallback(() => {
    soundFx.click(muted);
    setEndlessActive(true);
    setEndlessGrace(0);
    setEndlessSin(0);
    setEndlessStreak(0);
    setEndlessRounds(0);
    setEndlessMisses(0);
    setEndlessSeenIds([]);
    setEndlessAftermath(null);
    onClearVerdict();
    setEndlessFuzzy(null);
    setEndlessGameOver(false);
    void fetchNextEndlessQuestion([]);
  }, [muted, onClearVerdict, fetchNextEndlessQuestion]);

  const handleEndlessSubmit = useCallback(
    async (
      rawInput: string,
      confirmedAnswerId?: number | null,
      options?: {
        blitzFastBonus?: boolean;
        blitzTimedOut?: boolean;
        blitzUsed?: boolean;
        responseMs?: number | null;
      },
    ) => {
      if (!profile || !endlessQuestion || submitting) return;
      setSubmitting(true);
      setActionError(null);
      try {
        const res = await fetch('/api/endless', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            anonId: profile.anonId,
            questionId: endlessQuestion.id,
            roundNumber: endlessRounds + 1,
            locale,
            rawInput,
            streakBefore: endlessStreak,
            currentThreatLevel: endlessSin,
            confirmedAnswerId: confirmedAnswerId ?? null,
            blitzFastBonus: Boolean(options?.blitzFastBonus),
            blitzTimedOut: Boolean(options?.blitzTimedOut),
            responseMs: options?.responseMs ?? null,
          }),
        });
        const json = await res.json();
        if (!res.ok) {
          setActionError(json.error ?? 'Endless submission failed');
          return;
        }
        if (json.status === 'confirm') {
          soundFx.click(muted);
          setEndlessFuzzy(json.suggestions);
          return;
        }
        const aftermath = json.aftermath as RoundAftermath;
        setEndlessFuzzy(null);
        onClearVerdict();
        setEndlessAftermath(aftermath);

        const nextGrace = endlessGrace + aftermath.submission.finalStealth;
        const nextSin = Math.max(
          0,
          Math.min(100, endlessSin + aftermath.submission.threatDelta),
        );
        const nextMisses =
          aftermath.submission.tier === 'BURNED'
            ? endlessMisses + 1
            : endlessMisses;
        const nextRounds = endlessRounds + 1;

        setEndlessGrace(nextGrace);
        setEndlessSin(nextSin);
        setEndlessStreak(json.newStreak ?? 0);
        setEndlessMisses(nextMisses);
        setEndlessRounds(nextRounds);

        let latestProfile = profile;
        if (
          aftermath.submission.canonicalLabel &&
          aftermath.submission.effectivePopularity !== null
        ) {
          latestProfile = recordRareGem(latestProfile, {
            label: aftermath.submission.canonicalLabel,
            popularity: aftermath.submission.effectivePopularity,
            caseNumber: 0,
            locale,
          });
          onProfileUpdate(latestProfile);
        }

        if (nextSin >= 100 || nextMisses >= 3) {
          setEndlessGameOver(true);
          latestProfile = recordEndlessResult(latestProfile, nextRounds, nextGrace);
          onProfileUpdate(latestProfile);
        }
      } catch {
        setActionError('Network error in Endless Survival');
      } finally {
        setSubmitting(false);
      }
    },
    [
      profile,
      endlessQuestion,
      submitting,
      setSubmitting,
      setActionError,
      endlessRounds,
      locale,
      endlessStreak,
      endlessSin,
      muted,
      onClearVerdict,
      endlessGrace,
      endlessMisses,
      onProfileUpdate,
    ],
  );

  return {
    endlessActive,
    setEndlessActive,
    endlessQuestion,
    endlessGrace,
    endlessSin,
    endlessStreak,
    endlessRounds,
    endlessMisses,
    endlessSeenIds,
    endlessAftermath,
    setEndlessAftermath,
    endlessFuzzy,
    setEndlessFuzzy,
    endlessLoading,
    endlessGameOver,
    setEndlessGameOver,
    fetchNextEndlessQuestion,
    handleStartEndless,
    handleEndlessSubmit,
  };
}
