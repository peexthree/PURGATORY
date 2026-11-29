'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Users } from 'lucide-react';
import type {
  AccountProfileSummary,
  AgentRank,
  DailySet,
  InterceptHint,
  Locale,
  PlayerSession,
  RoomState,
  RoundAftermath,
  RoundSubmission,
} from '@/db/types';
import { UI_COPY } from '@/lib/i18n';
import type { FuzzySuggestion } from '@/lib/matching';
import { soundFx } from '@/lib/sound';
import {
  getSupabaseBrowserClient,
  signInWithGoogle,
  signOutSupabase,
} from '@/lib/supabase-client';
import {
  loadLocalProfile,
  recordCompletedCase,
  saveLocalProfile,
  type LocalProfile,
} from '@/lib/storage';
import { AftermathDossier } from './AftermathDossier';
import { DossierDialog } from './DossierDialog';
import { FinalDossierReport } from './FinalDossierReport';
import { InterrogationConsole } from './InterrogationConsole';
import { LeaderboardPanel } from './LeaderboardPanel';
import { PurgatoryRealmBar } from './PurgatoryRealmBar';
import { RoomLobbyDialog } from './RoomLobbyDialog';
import {
  BookOfFatesIcon,
  BrandScalesIcon,
  OracleStatsIcon,
  ScrollGuideIcon,
  SoundOffIcon,
  SoundOnIcon,
  StreakFlameIcon,
} from './icons';

interface DailyQuestionDto {
  id: number;
  roundIndex: number;
  prompt: string;
  hint: string;
  categoryType: string;
  answerPoolSize?: number;
  totalAttempts?: number;
}

interface CaseOptionDto {
  caseNumber: number;
  themeEn: string;
  themeRu: string;
  isTodayDaily: boolean;
}

interface DailyApiPayload {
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
}

export function RedactedGame() {
  const [profile, setProfile] = useState<LocalProfile | null>(null);
  const [selectedCaseNumber, setSelectedCaseNumber] = useState<number | null>(null);
  const [data, setData] = useState<DailyApiPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [pendingAftermath, setPendingAftermath] = useState<RoundAftermath | null>(
    null,
  );
  const [activeIntercept, setActiveIntercept] = useState<InterceptHint | null>(
    null,
  );
  const [overdriveArmed, setOverdriveArmed] = useState(false);
  const [interceptLoading, setInterceptLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fuzzySuggestions, setFuzzySuggestions] = useState<
    FuzzySuggestion[] | null
  >(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [rulesOpen, setRulesOpen] = useState(false);
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [accountProfile, setAccountProfile] = useState<AccountProfileSummary | null>(null);
  const [editName, setEditName] = useState('');
  const [editBio, setEditBio] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [duelTarget, setDuelTarget] = useState<number | null>(null);
  const [challengerName, setChallengerName] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<{
    userId: string;
    displayName: string;
    avatarUrl: string | null;
  } | null>(null);
  const [authAvailable, setAuthAvailable] = useState(false);
  const [globalStats, setGlobalStats] = useState<{
    completedCount: number;
    avgGrace: number;
    avgSin: number;
    topGrace: number;
  } | null>(null);
  const [statsTab, setStatsTab] = useState<'leaderboard' | 'stats'>('leaderboard');
  const [roomOpen, setRoomOpen] = useState(false);
  const [activeRoom, setActiveRoom] = useState<RoomState | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [roomLoading, setRoomLoading] = useState(false);
  const pendingRoomCodeRef = useRef<string | null>(null);
  const prevRoomStatusRef = useRef<'waiting' | 'started' | null>(null);

  // Initialize client-only localStorage profile & URL duel/case params
  useEffect(() => {
    const loaded = loadLocalProfile();
    const params = new URLSearchParams(window.location.search);
    const caseParam = Number(params.get('case'));
    const duelParam = Number(params.get('duel'));
    const langParam = params.get('lang');
    const challengerParam = params.get('challenger');
    const roomParam = params.get('room');

    if (roomParam) {
      pendingRoomCodeRef.current = roomParam.trim().toUpperCase().slice(0, 12);
    }

    if (Number.isInteger(caseParam) && caseParam > 0) {
      setSelectedCaseNumber(caseParam);
    }
    if (challengerParam) {
      setChallengerName(challengerParam.slice(0, 40));
    }
    if (Number.isFinite(duelParam) && duelParam >= 0 && params.has('duel')) {
      setDuelTarget(Math.round(duelParam));
      void fetch('/api/telemetry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventName: 'duel_opened',
          caseNumber: Number.isInteger(caseParam) && caseParam > 0 ? caseParam : 1,
          locale: langParam === 'ru' ? 'ru' : loaded.locale,
          anonId: loaded.anonId,
        }),
      }).catch(() => {});
    }
    if (langParam === 'en' || langParam === 'ru') {
      const updated = { ...loaded, locale: langParam as Locale };
      saveLocalProfile(updated);
      setProfile(updated);
      return;
    }
    setProfile(loaded);
  }, []);

  const fetchCaseState = useCallback(
    async (anonId: string, locale: Locale, caseNum: number | null) => {
      setLoading(true);
      setLoadError(null);
      setPendingAftermath(null);
      setFuzzySuggestions(null);
      setActionError(null);
      setOverdriveArmed(false);

      try {
        const qs = new URLSearchParams({ anonId, locale });
        if (caseNum !== null) qs.set('case', String(caseNum));
        const res = await fetch(`/api/daily?${qs.toString()}`, {
          cache: 'no-store',
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const json = (await res.json()) as DailyApiPayload;
        setData(json);
        setActiveIntercept(json.activeIntercept);
        if (
          json.submissions.length === 0 &&
          typeof window !== 'undefined' &&
          !window.localStorage.getItem('purgatory_onboarded')
        ) {
          setWelcomeOpen(true);
        }

        // Keep html[lang] synced for accessibility & screen readers
        document.documentElement.lang = locale;
      } catch {
        setLoadError('Failed to connect to interrogation server.');
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (!profile) return;
    fetchCaseState(profile.anonId, profile.locale, selectedCaseNumber);
  }, [profile?.anonId, profile?.locale, selectedCaseNumber, fetchCaseState]);

  // Optional Supabase Google OAuth session sync
  useEffect(() => {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    setAuthAvailable(true);

    const syncToken = async (accessToken: string | undefined) => {
      if (!accessToken) {
        setAuthUser(null);
        return;
      }
      const currentProfile = loadLocalProfile();
      try {
        const res = await fetch('/api/auth/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ accessToken, anonId: currentProfile.anonId }),
        });
        if (!res.ok) return;
        const json = (await res.json()) as {
          userId: string;
          displayName: string;
          avatarUrl: string | null;
          linkedAnonId: string;
        };
        setAuthUser({
          userId: json.userId,
          displayName: json.displayName,
          avatarUrl: json.avatarUrl,
        });
        if (json.linkedAnonId && json.linkedAnonId !== currentProfile.anonId) {
          const synced = { ...currentProfile, anonId: json.linkedAnonId };
          saveLocalProfile(synced);
          setProfile(synced);
        }
      } catch {
        // Non-fatal
      }
    };

    void client.auth.getSession().then(({ data }) => {
      void syncToken(data.session?.access_token);
    });

    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      void syncToken(session?.access_token);
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  // Load persistent account profile & DB-backed lifetime stats when Profile modal opens
  useEffect(() => {
    if (!profile?.anonId) return;
    let cancelled = false;
    const qs = new URLSearchParams({ anonId: profile.anonId });
    if (authUser?.userId) qs.set('userId', authUser.userId);
    fetch(`/api/profile?${qs.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json: AccountProfileSummary | null) => {
        if (!cancelled && json) {
          setAccountProfile(json);
          setEditName(json.displayName || authUser?.displayName || '');
          setEditBio(json.bio || '');
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [profileOpen, profile?.anonId, authUser?.userId, authUser?.displayName]);

  useEffect(() => {
    if (!statsOpen || !data?.dailySet.id) return;
    let cancelled = false;
    fetch(`/api/stats?setId=${data.dailySet.id}&locale=${profile?.locale ?? 'en'}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled && json) setGlobalStats(json);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [statsOpen, data?.dailySet.id, profile?.locale]);

  const locale: Locale = profile?.locale ?? 'en';
  const copy = UI_COPY[locale];
  const muted = profile?.muted ?? false;

  const handleCreateRoom = useCallback(async () => {
    if (!profile?.anonId || !data?.dailySet) return;
    setRoomLoading(true);
    setRoomError(null);
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          anonId: profile.anonId,
          setId: data.dailySet.id,
          caseNumber: data.dailySet.caseNumber,
          locale,
          displayName: accountProfile?.displayName || authUser?.displayName || '',
          avatarUrl: authUser?.avatarUrl ?? null,
        }),
      });
      if (!res.ok) {
        setRoomError(locale === 'ru' ? 'Не удалось создать комнату' : 'Failed to create room');
        return;
      }
      const room = (await res.json()) as RoomState;
      prevRoomStatusRef.current = room.status;
      setActiveRoom(room);
    } catch {
      setRoomError(locale === 'ru' ? 'Ошибка сети' : 'Network error');
    } finally {
      setRoomLoading(false);
    }
  }, [profile?.anonId, data?.dailySet, locale, accountProfile?.displayName, authUser?.displayName, authUser?.avatarUrl]);

  const handleJoinRoom = useCallback(
    async (code: string) => {
      if (!profile?.anonId) return;
      setRoomLoading(true);
      setRoomError(null);
      try {
        const res = await fetch('/api/rooms', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'join',
            code,
            anonId: profile.anonId,
            displayName: accountProfile?.displayName || authUser?.displayName || '',
            avatarUrl: authUser?.avatarUrl ?? null,
          }),
        });
        if (!res.ok) {
          setRoomError(locale === 'ru' ? 'Комната не найдена' : 'Room not found');
          return;
        }
        const room = (await res.json()) as RoomState;
        prevRoomStatusRef.current = room.status;
        setActiveRoom(room);
        setSelectedCaseNumber(room.caseNumber);
        setRoomOpen(room.status === 'waiting');
      } catch {
        setRoomError(locale === 'ru' ? 'Ошибка сети' : 'Network error');
      } finally {
        setRoomLoading(false);
      }
    },
    [profile?.anonId, locale, accountProfile?.displayName, authUser?.displayName, authUser?.avatarUrl],
  );

  const handleToggleReady = useCallback(
    async (isReady: boolean) => {
      if (!profile?.anonId || !activeRoom) return;
      setRoomLoading(true);
      try {
        const res = await fetch('/api/rooms', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'ready',
            code: activeRoom.code,
            anonId: profile.anonId,
            isReady,
          }),
        });
        if (res.ok) {
          const room = (await res.json()) as RoomState;
          setActiveRoom(room);
        }
      } finally {
        setRoomLoading(false);
      }
    },
    [profile?.anonId, activeRoom],
  );

  const handleStartRoom = useCallback(async () => {
    if (!profile?.anonId || !activeRoom) return;
    setRoomLoading(true);
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'start',
          code: activeRoom.code,
          anonId: profile.anonId,
        }),
      });
      if (res.ok) {
        const room = (await res.json()) as RoomState;
        prevRoomStatusRef.current = room.status;
        setActiveRoom(room);
        setRoomOpen(false);
      }
    } finally {
      setRoomLoading(false);
    }
  }, [profile?.anonId, activeRoom]);

  const handleLeaveRoom = useCallback(() => {
    setActiveRoom(null);
    prevRoomStatusRef.current = null;
    setRoomError(null);
  }, []);

  // Auto-join room from ?room=CODE invite link
  useEffect(() => {
    const code = pendingRoomCodeRef.current;
    if (!code || !profile?.anonId) return;
    pendingRoomCodeRef.current = null;
    void handleJoinRoom(code);
  }, [profile?.anonId, handleJoinRoom]);

  // Poll active room every 2.5s for synchronous start and live scores
  useEffect(() => {
    if (!activeRoom?.code) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const res = await fetch(`/api/rooms?code=${encodeURIComponent(activeRoom.code)}`);
        if (!res.ok || cancelled) return;
        const next = (await res.json()) as RoomState;
        if (cancelled) return;
        if (prevRoomStatusRef.current === 'waiting' && next.status === 'started') {
          setSelectedCaseNumber(next.caseNumber);
          setRoomOpen(false);
        }
        prevRoomStatusRef.current = next.status;
        setActiveRoom(next);
      } catch {
        // ignore transient poll failures
      }
    };
    const id = window.setInterval(() => {
      void poll();
    }, 2500);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [activeRoom?.code]);

  const toggleLocale = () => {
    if (!profile) return;
    const nextLocale: Locale = profile.locale === 'en' ? 'ru' : 'en';
    soundFx.click(muted);
    const updated: LocalProfile = { ...profile, locale: nextLocale };
    saveLocalProfile(updated);
    setProfile(updated);
  };

  const toggleMute = () => {
    if (!profile) return;
    const nextMuted = !profile.muted;
    const updated: LocalProfile = { ...profile, muted: nextMuted };
    saveLocalProfile(updated);
    setProfile(updated);
    if (!nextMuted) soundFx.click(false);
  };

  const handleTriggerIntercept = async () => {
    if (!profile || !data || interceptLoading) return;
    const currentRound = data.submissions.length + 1;
    setInterceptLoading(true);
    setActionError(null);

    try {
      const res = await fetch('/api/intercept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          anonId: profile.anonId,
          sessionId: data.session.id,
          roundIndex: currentRound,
          locale,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setActionError(json.error ?? 'Intercept error');
        return;
      }
      soundFx.intercept(muted);
      setData((prev) => (prev ? { ...prev, session: json.session } : prev));
      setActiveIntercept(json.intercept);
    } catch {
      setActionError('Network error during Intercept');
    } finally {
      setInterceptLoading(false);
    }
  };

  const handleToggleOverdrive = () => {
    const next = !overdriveArmed;
    soundFx.armOverdrive(muted, next);
    setOverdriveArmed(next);
  };

  const handleSubmitAnswer = async (
    rawInput: string,
    confirmedAnswerId?: number | null,
  ) => {
    if (!profile || !data || submitting) return;
    const currentRound = data.submissions.length + 1;
    setSubmitting(true);
    setActionError(null);

    try {
      const res = await fetch('/api/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          anonId: profile.anonId,
          sessionId: data.session.id,
          roundIndex: currentRound,
          locale,
          rawInput,
          overdrive: overdriveArmed,
          confirmedAnswerId: confirmedAnswerId ?? null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setActionError(json.error ?? 'Submission failed');
        return;
      }

      if (json.status === 'confirm') {
        soundFx.click(muted);
        setFuzzySuggestions(json.suggestions);
        return;
      }

      const aftermath = json.aftermath as RoundAftermath;
      soundFx.stamp(muted, aftermath.submission.tier);

      setFuzzySuggestions(null);
      setOverdriveArmed(false);
      setActiveIntercept(null);
      setPendingAftermath(aftermath);

      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          session: json.session,
          submissions: [...prev.submissions, aftermath.submission],
          aftermathByRound: {
            ...prev.aftermathByRound,
            [aftermath.submission.roundIndex]: aftermath,
          },
          percentile: json.percentile ?? prev.percentile,
          agentRank: json.agentRank ?? prev.agentRank,
        };
      });

      if (
        aftermath.submission.roundIndex === 7 &&
        json.percentile !== null &&
        json.agentRank
      ) {
        const updatedProfile = recordCompletedCase(
          profile,
          {
            caseNumber: data.dailySet.caseNumber,
            dateUtc: data.dailySet.dateUtc,
            locale,
            totalStealth: json.session.totalStealth,
            threatLevel: json.session.threatLevel,
            percentile: json.percentile,
            rank: json.agentRank,
          },
          data.dailySet.isTodayDaily,
        );
        setProfile(updatedProfile);
      }
    } catch {
      setActionError('Network error submitting answer');
    } finally {
      setSubmitting(false);
    }
  };

  const currentRoundIndex = data ? Math.min(7, data.submissions.length + 1) : 1;
  const isCompleted = Boolean(data && data.submissions.length >= 7 && !pendingAftermath);
  const currentQuestion = data?.questions.find(
    (q) => q.roundIndex === currentRoundIndex,
  );
  const pendingQuestion = pendingAftermath
    ? data?.questions.find(
        (q) => q.roundIndex === pendingAftermath.submission.roundIndex,
      )
    : null;

  return (
    <div className="relative min-h-dvh w-full overflow-x-hidden">
      {/* Atmospheric Heaven & Hell Backdrop Artwork */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/art/bg-heaven-top.png"
          alt=""
          className="bg-heaven-fade absolute inset-x-0 top-0 h-52 w-full object-cover object-top opacity-75 sm:h-72 sm:opacity-85"
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/art/bg-hell-bottom.png"
          alt=""
          className="bg-hell-fade absolute inset-x-0 bottom-0 h-48 w-full object-cover object-bottom opacity-75 sm:h-64 sm:opacity-85"
        />
      </div>

      {/* Desktop Flanking Mascots (1280px+) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-1/2 left-5 z-0 hidden -translate-y-1/2 flex-col items-center gap-2.5 select-none xl:flex 2xl:left-12"
      >
        <div className="animate-soul-float h-36 w-36 overflow-hidden rounded-full border-4 border-[#140c24] bg-[#1e2756] ring-2 ring-[#fcd34d]/50 shadow-[0_8px_0_#140c24,0_0_36px_rgba(252,211,77,0.32)] 2xl:h-44 2xl:w-44">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/art/mascot-angel.png"
            alt=""
            className="h-full w-full object-cover object-center"
          />
        </div>
        <span className="font-mono-tech rounded-full border-2 border-[#140c24] bg-[#fcd34d] px-3 py-0.5 text-[10px] font-extrabold tracking-[0.14em] text-[#140c24] uppercase shadow-[0_3px_0_#140c24]">
          {copy.realmHeaven}
        </span>
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-1/2 right-5 z-0 hidden -translate-y-1/2 flex-col items-center gap-2.5 select-none xl:flex 2xl:right-12"
      >
        <div className="animate-soul-float h-36 w-36 overflow-hidden rounded-full border-4 border-[#140c24] bg-[#361529] ring-2 ring-[#fb4d58]/50 shadow-[0_8px_0_#140c24,0_0_36px_rgba(251,77,88,0.32)] 2xl:h-44 2xl:w-44">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/art/mascot-devil.png"
            alt=""
            className="h-full w-full object-cover object-center"
          />
        </div>
        <span className="font-mono-tech rounded-full border-2 border-[#140c24] bg-[#fb4d58] px-3 py-0.5 text-[10px] font-extrabold tracking-[0.14em] text-[#fdf8ef] uppercase shadow-[0_3px_0_#140c24]">
          {copy.realmHell}
        </span>
      </div>

      <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-3 py-2.5 sm:px-6 sm:py-6">
      {/* Top Purgatory Header */}
      <header className="cel-card flex flex-wrap items-center justify-between gap-2.5 rounded-2xl px-3 py-2.5 backdrop-blur-md sm:flex-nowrap sm:gap-3 sm:px-4 sm:py-3">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <div className="pg-trigger flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#140c24] bg-[#fcd34d]/20 shadow-[0_3px_0_#140c24] sm:h-11 sm:w-11">
            <BrandScalesIcon size={34} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:flex-nowrap sm:gap-2">
              <h1 className="font-mono-tech truncate text-sm font-extrabold tracking-[0.08em] text-[#fdf8ef] uppercase drop-shadow-[0_2px_0_#140c24] sm:text-base">
                {copy.brandPrimary}
              </h1>
              {data ? (
                <span
                  className={`font-mono-tech shrink-0 rounded-md border-2 border-[#140c24] px-1.5 py-0.5 text-[10px] font-bold tracking-[0.06em] uppercase shadow-[0_2px_0_#140c24] ${
                    data.dailySet.isTodayDaily
                      ? 'bg-[#fcd34d] text-[#140c24]'
                      : 'bg-[#67e8f9] text-[#140c24]'
                  }`}
                >
                  {data.dailySet.isTodayDaily
                    ? copy.dailyBadge
                    : copy.archiveBadge}{' '}
                  #{String(data.dailySet.caseNumber).padStart(3, '0')}
                </span>
              ) : null}
            </div>
            <p className="font-mono-tech truncate text-[9px] tracking-[0.1em] text-[#c2b8de] uppercase sm:text-[10px]">
              {data
                ? locale === 'ru'
                  ? data.dailySet.themeRu
                  : data.dailySet.themeEn
                : copy.brandSub}
            </p>
          </div>
        </div>

        {/* Header Controls */}
        <div className="flex w-full shrink-0 items-center justify-between gap-1.5 sm:w-auto sm:justify-end sm:gap-1.5">
          {profile && profile.currentStreak > 0 ? (
            <div
              data-tip={
                locale === 'ru'
                  ? 'Серия дней подряд без пропусков'
                  : 'Consecutive days cleared'
              }
              className="pg-tip pg-tip-bottom font-mono-tech inline-flex h-9 items-center gap-1 rounded-xl border-2 border-[#140c24] bg-[#241b44] px-2 text-xs font-bold text-[#fcd34d] shadow-[0_3px_0_#140c24] sm:h-10 sm:px-2.5 sm:text-sm"
            >
              <StreakFlameIcon size={22} active />
              <span>{profile.currentStreak}</span>
            </div>
          ) : null}

          <button
            type="button"
            onClick={toggleLocale}
            data-tip={
              locale === 'ru'
                ? 'Язык (у RU и EN своя статистика толпы)'
                : 'Language (EN & RU have separate crowd pools)'
            }
            className="pg-tip pg-tip-bottom icon-btn-touch font-mono-tech inline-flex h-9 items-center justify-center rounded-xl border-2 border-[#140c24] bg-[#241b44] px-2.5 text-xs font-bold tracking-[0.08em] text-[#fdf8ef] uppercase shadow-[0_3px_0_#140c24] transition-colors hover:border-[#fcd34d] hover:bg-[#2f2356] sm:h-10 sm:px-3"
            aria-label="Switch language"
          >
            {locale === 'en' ? 'RU' : 'EN'}
          </button>

          <button
            type="button"
            onClick={toggleMute}
            data-tip={locale === 'ru' ? 'Звуковые эффекты' : 'Sound effects'}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="pg-tip pg-tip-bottom pg-trigger icon-btn-touch inline-flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#140c24] bg-[#241b44] shadow-[0_3px_0_#140c24] transition-colors hover:border-[#624d99] hover:bg-[#2f2356] sm:h-10 sm:w-10"
          >
            {muted ? <SoundOffIcon size={26} /> : <SoundOnIcon size={26} active />}
          </button>

          <button
            type="button"
            onClick={() => setArchiveOpen(true)}
            data-tip={
              locale === 'ru'
                ? 'Архив прошедших судов'
                : 'Archive of past trials'
            }
            aria-label={copy.archiveTitle}
            className="pg-tip pg-tip-bottom pg-trigger icon-btn-touch inline-flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#140c24] bg-[#241b44] shadow-[0_3px_0_#140c24] transition-colors hover:border-[#624d99] hover:bg-[#2f2356] sm:h-10 sm:w-10"
          >
            <BookOfFatesIcon size={26} />
          </button>

          <button
            type="button"
            onClick={() => {
              setStatsTab('leaderboard');
              setStatsOpen(true);
            }}
            data-tip={
              locale === 'ru'
                ? 'Лидерборд и мировая сводка'
                : 'Leaderboard & global telemetry'
            }
            aria-label={copy.statsTitle}
            className="pg-tip pg-tip-bottom pg-trigger icon-btn-touch inline-flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#140c24] bg-[#241b44] shadow-[0_3px_0_#140c24] transition-colors hover:border-[#624d99] hover:bg-[#2f2356] sm:h-10 sm:w-10"
          >
            <OracleStatsIcon size={26} />
          </button>

          <button
            type="button"
            onClick={() => {
              setRoomError(null);
              setRoomOpen(true);
            }}
            data-tip={
              locale === 'ru'
                ? 'Комнаты для игры с друзьями'
                : 'Private rooms with friends'
            }
            aria-label={locale === 'ru' ? 'Комнаты' : 'Rooms'}
            className={`pg-tip pg-tip-bottom pg-trigger icon-btn-touch relative inline-flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#140c24] bg-[#241b44] shadow-[0_3px_0_#140c24] transition-colors hover:border-[#67e8f9] hover:bg-[#2f2356] sm:h-10 sm:w-10 ${
              activeRoom ? 'border-[#67e8f9]' : ''
            }`}
          >
            <Users className="h-4.5 w-4.5 text-[#67e8f9]" />
            {activeRoom ? (
              <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full border border-[#140c24] bg-[#a7f3d0]" />
            ) : null}
          </button>

          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            data-tip={locale === 'ru' ? 'Как играть (правила)' : 'How to Play (Rules)'}
            aria-label={copy.rulesTitle}
            className="pg-tip pg-tip-bottom pg-trigger icon-btn-touch inline-flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#140c24] bg-[#241b44] shadow-[0_3px_0_#140c24] transition-colors hover:border-[#624d99] hover:bg-[#2f2356] sm:h-10 sm:w-10"
          >
            <ScrollGuideIcon size={26} />
          </button>

          {/* Circular Profile Avatar Button */}
          <button
            type="button"
            onClick={() => {
              soundFx.click(muted);
              setProfileSaved(false);
              setProfileOpen(true);
            }}
            data-tip={
              authUser
                ? `${authUser.displayName} (${locale === 'ru' ? 'Профиль' : 'Profile'})`
                : locale === 'ru'
                  ? 'Профиль игрока (никнейм, о себе, вход)'
                  : 'Player Profile (name, bio, sign-in)'
            }
            aria-label={locale === 'ru' ? 'Профиль игрока' : 'Player Profile'}
            className={`pg-tip pg-tip-bottom icon-btn-touch relative inline-flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#140c24] bg-[#241b44] shadow-[0_3px_0_#140c24] transition-all hover:scale-105 sm:h-10 sm:w-10 ${
              authUser
                ? 'ring-2 ring-[#fcd34d]/80'
                : 'hover:border-[#fcd34d]'
            }`}
          >
            {authUser?.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={authUser.avatarUrl}
                alt={authUser.displayName}
                className="h-full w-full object-cover"
              />
            ) : (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="h-6 w-6 text-[#fcd34d]"
                aria-hidden="true"
              >
                <circle cx="12" cy="8.5" r="4" stroke="currentColor" strokeWidth="2.2" />
                <path
                  d="M4.5 19.5c1.5-3.4 4.3-5 7.5-5s6 1.6 7.5 5"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </svg>
            )}
          </button>
        </div>
      </header>

      {/* Main Play Surface */}
      <main className="mt-2 flex-1 space-y-2 sm:mt-4 sm:space-y-4">
        <p className="mx-auto hidden w-fit rounded-xl border border-[#7c66bd]/45 bg-[#191233]/62 px-3.5 py-1.5 text-center text-xs text-[#fdf8ef] shadow-[0_2px_0_rgba(14,8,28,0.65)] backdrop-blur-md sm:block sm:text-sm">
          {copy.tagline}
        </p>

        {activeRoom ? (
          <div className="cel-subcard flex flex-wrap items-center justify-between gap-2 rounded-xl border-[#67e8f9]/60 px-3.5 py-2">
            <div className="flex items-center gap-2 text-xs">
              <Users className="h-4 w-4 text-[#67e8f9]" />
              <span className="font-mono-tech font-bold text-[#67e8f9] uppercase">
                {locale === 'ru' ? `КОМНАТА #${activeRoom.code}` : `ROOM #${activeRoom.code}`}
              </span>
              <span className="font-mono-tech text-[#c2b8de]">
                · {activeRoom.members.length}{' '}
                {locale === 'ru' ? 'игр.' : 'players'}
              </span>
              {activeRoom.status === 'waiting' ? (
                <span className="font-mono-tech rounded bg-[#fcd34d]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#fcd34d] uppercase">
                  {locale === 'ru' ? 'ЖДЁМ СТАРТ' : 'WAITING'}
                </span>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => setRoomOpen(true)}
              className="font-mono-tech rounded-lg border border-[#67e8f9]/60 bg-[#0e2433] px-2.5 py-1 text-[10px] font-bold text-[#67e8f9] uppercase transition-colors hover:bg-[#16364d]"
            >
              {activeRoom.status === 'waiting'
                ? locale === 'ru'
                  ? 'Открыть лобби'
                  : 'Open lobby'
                : locale === 'ru'
                  ? 'Таблица комнаты'
                  : 'Room standings'}
            </button>
          </div>
        ) : null}

        {loading && !data ? (
          <div className="cel-card rounded-2xl p-8 text-center">
            <div className="font-mono-tech text-xs tracking-[0.16em] text-[#fcd34d] uppercase">
              WEIGHING THE SCALES...
            </div>
          </div>
        ) : loadError ? (
          <div className="cel-card rounded-2xl border-[#fb4d58]/70 p-6 text-center text-sm text-[#fb4d58]">
            {loadError}
          </div>
        ) : data ? (
          <>
            {duelTarget !== null && !isCompleted ? (
              <div className="flex items-center justify-between gap-2 rounded-xl border-2 border-[#140c24] bg-[#162942]/85 px-3.5 py-2 text-xs text-[#67e8f9] shadow-[0_3px_0_#140c24] backdrop-blur-sm">
                <span className="font-mono-tech font-extrabold tracking-[0.1em] uppercase">
                  {challengerName
                    ? locale === 'ru'
                      ? `ВЫЗОВ ОТ ${challengerName} · ПОБЕДИТЬ ${duelTarget.toLocaleString()}`
                      : `DUEL FROM ${challengerName} · BEAT ${duelTarget.toLocaleString()}`
                    : `${copy.duelBannerPrefix} ${duelTarget.toLocaleString()}`}
                </span>
                <span className="font-mono-tech font-bold text-[#fdf8ef]">
                  #{String(data.dailySet.caseNumber).padStart(3, '0')}
                </span>
              </div>
            ) : null}

            <PurgatoryRealmBar
              session={data.session}
              submissions={data.submissions}
              currentRoundIndex={
                pendingAftermath
                  ? pendingAftermath.submission.roundIndex
                  : currentRoundIndex
              }
              copy={copy}
            />

            {pendingAftermath && pendingQuestion ? (
              <AftermathDossier
                aftermath={pendingAftermath}
                prompt={pendingQuestion.prompt}
                locale={locale}
                isFinalRound={pendingAftermath.submission.roundIndex === 7}
                onContinue={() => {
                  soundFx.click(muted);
                  setPendingAftermath(null);
                }}
                copy={copy}
              />
            ) : isCompleted && data.agentRank && data.percentile !== null ? (
              <FinalDossierReport
                caseNumber={data.dailySet.caseNumber}
                isTodayDaily={data.dailySet.isTodayDaily}
                locale={locale}
                session={data.session}
                submissions={data.submissions}
                aftermathByRound={data.aftermathByRound}
                questions={data.questions}
                percentile={data.percentile}
                agentRank={data.agentRank}
                nextResetUtc={data.nextResetUtc}
                duelTarget={duelTarget}
                challengerName={accountProfile?.displayName || authUser?.displayName || null}
                onOpenArchive={() => setArchiveOpen(true)}
                onReturnToDaily={() => setSelectedCaseNumber(null)}
                copy={copy}
              />
            ) : currentQuestion ? (
              <InterrogationConsole
                key={`${data.session.id}-${currentQuestion.roundIndex}`}
                roundIndex={currentQuestion.roundIndex}
                prompt={currentQuestion.prompt}
                hint={currentQuestion.hint}
                categoryType={currentQuestion.categoryType}
                answerPoolSize={currentQuestion.answerPoolSize}
                locale={locale}
                copy={copy}
                interceptAvailable={data.session.interceptUsedRound === null}
                activeIntercept={activeIntercept}
                overdriveAvailable={data.session.overdriveUsedRound === null}
                overdriveArmed={overdriveArmed}
                onToggleOverdrive={handleToggleOverdrive}
                onTriggerIntercept={handleTriggerIntercept}
                interceptLoading={interceptLoading}
                onSubmitAnswer={handleSubmitAnswer}
                submitting={submitting}
                fuzzySuggestions={fuzzySuggestions}
                onClearFuzzy={() => setFuzzySuggestions(null)}
                errorMessage={actionError}
              />
            ) : null}
          </>
        ) : null}
      </main>

      {/* Native <dialog> Modals */}
      <DossierDialog
        open={welcomeOpen}
        onClose={() => {
          setWelcomeOpen(false);
          if (typeof window !== 'undefined') {
            window.localStorage.setItem('purgatory_onboarded', '1');
          }
        }}
        title={
          locale === 'ru'
            ? 'ДОБРО ПОЖАЛОВАТЬ В ЧИСТИЛИЩЕ'
            : 'WELCOME TO PURGATORY'
        }
        closeLabel={copy.closeBtn}
      >
        <div className="space-y-3 text-sm text-[#fdf8ef]">
          <p className="leading-relaxed text-[#c2b8de]">
            {locale === 'ru'
              ? 'Это ежедневная игра на оригинальность. Здесь НЕЛЬЗЯ отвечать как большинство — нужно угадать точный, но максимально редкий факт.'
              : 'This is a daily reverse-crowd trivia trial. Do NOT give the obvious answer — find a valid fact the crowd forgot.'}
          </p>

          <div className="cel-subcard rounded-xl p-3">
            <div className="font-mono-tech text-[11px] font-bold tracking-[0.1em] text-[#fcd34d] uppercase">
              {locale === 'ru' ? 'Пример на пальцах' : 'Quick Example'}
            </div>
            <p className="mt-1 text-xs text-[#c2b8de]">
              {locale === 'ru'
                ? 'Вопрос: «Страна без выхода к морю».'
                : 'Prompt: "Name a landlocked country".'}
            </p>
            <div className="mt-2 grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2">
              <div className="rounded-lg border border-[#fb4d58]/50 bg-[#fb4d58]/15 px-2.5 py-1.5 text-[#fb4d58]">
                {locale === 'ru'
                  ? '❌ «Швейцария» (19% толпы) → мало очков и +Грех'
                  : '❌ "Switzerland" (19% crowd) → low points + Sin'}
              </div>
              <div className="rounded-lg border border-[#a7f3d0]/50 bg-[#a7f3d0]/15 px-2.5 py-1.5 text-[#a7f3d0]">
                {locale === 'ru'
                  ? '✅ «Бутан» (1.2% толпы) → до +1 500 Благодати!'
                  : '✅ "Bhutan" (1.2% crowd) → up to +1,500 Grace!'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
            <div className="cel-subcard rounded-xl p-3">
              <div className="font-mono-tech font-bold text-[#fcd34d] uppercase">
                {locale === 'ru' ? '👁 Око Пророка (1× за суд)' : '👁 Divine Sight (1×)'}
              </div>
              <p className="mt-1 text-[#c2b8de]">
                {locale === 'ru'
                  ? 'Покажет Топ-3 самых популярных ответа с масками, чтобы вы в них не попали.'
                  : 'Reveals masked Top-3 crowd traps so you can avoid them.'}
              </p>
            </div>
            <div className="cel-subcard rounded-xl p-3">
              <div className="font-mono-tech font-bold text-[#fb4d58] uppercase">
                {locale === 'ru' ? '⚡ Вера ×2 (1× за суд)' : '⚡ Faith ×2 (1×)'}
              </div>
              <p className="mt-1 text-[#c2b8de]">
                {locale === 'ru'
                  ? 'Удвоит очки, если ответ реже 10%. Но если ≥10% или ошибка — сгорите в 0!'
                  : 'Doubles Grace if <10% rarity. ≥10% or miss burns the round to 0!'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundFx.click(muted);
              setWelcomeOpen(false);
              if (typeof window !== 'undefined') {
                window.localStorage.setItem('purgatory_onboarded', '1');
              }
            }}
            className="pg-trigger tap-target font-mono-tech mt-1 w-full rounded-xl border-2 border-[#140c24] bg-[#fcd34d] px-4 py-3 text-sm font-extrabold tracking-[0.1em] text-[#140c24] uppercase shadow-[0_4px_0_#140c24] transition-colors hover:bg-[#fde073]"
          >
            {locale === 'ru' ? 'ПОНЯТНО, НАЧАТЬ СУД!' : 'GOT IT, BEGIN TRIAL!'}
          </button>
        </div>
      </DossierDialog>

      <DossierDialog
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        title={locale === 'ru' ? 'ПРОФИЛЬ ДУШИ' : 'SOUL PROFILE'}
        closeLabel={copy.closeBtn}
      >
        <div className="space-y-4">
          {/* Avatar + Account Status */}
          <div className="cel-subcard flex items-center justify-between gap-3 rounded-xl p-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#140c24] bg-[#241b44] ring-2 ring-[#fcd34d]/60">
                {authUser?.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={authUser.avatarUrl}
                    alt={authUser.displayName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <svg viewBox="0 0 24 24" fill="none" className="h-7 w-7 text-[#fcd34d]">
                    <circle cx="12" cy="8.5" r="4" stroke="currentColor" strokeWidth="2.2" />
                    <path
                      d="M4.5 19.5c1.5-3.4 4.3-5 7.5-5s6 1.6 7.5 5"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                  </svg>
                )}
              </div>
              <div className="min-w-0">
                <div className="truncate text-base font-bold text-[#fdf8ef]">
                  {editName || authUser?.displayName || (locale === 'ru' ? 'Странник' : 'Wanderer')}
                </div>
                <div className="font-mono-tech text-[10px] uppercase">
                  {authUser ? (
                    <span className="text-[#a7f3d0]">
                      {locale === 'ru' ? 'Привязан к Google' : 'Linked to Google'}
                    </span>
                  ) : (
                    <span className="text-[#c2b8de]">
                      {locale === 'ru' ? 'Гостевой режим' : 'Guest mode'}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {authAvailable ? (
              authUser ? (
                <button
                  type="button"
                  onClick={() => {
                    void signOutSupabase();
                    setAuthUser(null);
                  }}
                  className="font-mono-tech shrink-0 rounded-lg border-2 border-[#140c24] bg-[#241b44] px-2.5 py-1.5 text-[11px] font-bold text-[#c2b8de] uppercase hover:border-[#fb4d58] hover:text-[#fdf8ef]"
                >
                  {locale === 'ru' ? 'Выйти' : 'Sign out'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="font-mono-tech shrink-0 rounded-lg border-2 border-[#140c24] bg-[#fdf8ef] px-3 py-1.5 text-[11px] font-extrabold text-[#140c24] uppercase shadow-[0_2px_0_#140c24] hover:bg-white"
                >
                  {locale === 'ru' ? 'G Войти' : 'G Sign in'}
                </button>
              )
            ) : null}
          </div>

          {/* Accumulated Account Stats from Database */}
          {accountProfile ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="cel-subcard rounded-xl p-2.5 text-center">
                <div className="font-mono-tech text-[9px] text-[#c2b8de] uppercase">
                  {locale === 'ru' ? 'Сыграно' : 'Played'}
                </div>
                <div className="font-mono-tech mt-0.5 text-lg font-extrabold text-[#fdf8ef]">
                  {accountProfile.gamesStarted}
                </div>
              </div>
              <div className="cel-subcard rounded-xl p-2.5 text-center">
                <div className="font-mono-tech text-[9px] text-[#c2b8de] uppercase">
                  {locale === 'ru' ? 'Завершено' : 'Cleared'}
                </div>
                <div className="font-mono-tech mt-0.5 text-lg font-extrabold text-[#a7f3d0]">
                  {accountProfile.gamesCompleted}
                </div>
              </div>
              <div className="cel-subcard rounded-xl p-2.5 text-center">
                <div className="font-mono-tech text-[9px] text-[#c2b8de] uppercase">
                  {locale === 'ru' ? 'Рекорд' : 'Best'}
                </div>
                <div className="font-mono-tech mt-0.5 text-lg font-extrabold text-[#fcd34d]">
                  {accountProfile.bestGrace.toLocaleString()}
                </div>
              </div>
              <div className="cel-subcard rounded-xl p-2.5 text-center">
                <div className="font-mono-tech text-[9px] text-[#c2b8de] uppercase">
                  {locale === 'ru' ? 'Всего очков' : 'Total Grace'}
                </div>
                <div className="font-mono-tech mt-0.5 text-lg font-extrabold text-[#67e8f9]">
                  {accountProfile.totalGrace.toLocaleString()}
                </div>
              </div>
            </div>
          ) : null}

          {/* Editable Nickname & Bio */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!profile?.anonId || profileSaving) return;
              setProfileSaving(true);
              setProfileSaved(false);
              try {
                const client = getSupabaseBrowserClient();
                const sessionData = client ? await client.auth.getSession() : null;
                const accessToken = sessionData?.data.session?.access_token ?? null;
                const res = await fetch('/api/profile', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    anonId: profile.anonId,
                    accessToken,
                    displayName: editName,
                    bio: editBio,
                  }),
                });
                if (res.ok) {
                  const saved = (await res.json()) as { displayName: string; bio: string };
                  setEditName(saved.displayName);
                  setEditBio(saved.bio);
                  setAccountProfile((prev) =>
                    prev
                      ? { ...prev, displayName: saved.displayName, bio: saved.bio }
                      : prev,
                  );
                  setProfileSaved(true);
                }
              } finally {
                setProfileSaving(false);
              }
            }}
            className="space-y-3"
          >
            <div>
              <label className="font-mono-tech mb-1 block text-[10px] font-bold tracking-[0.12em] text-[#c2b8de] uppercase">
                {locale === 'ru' ? 'Никнейм (для дуэлей)' : 'Nickname (shown in duels)'}
              </label>
              <input
                type="text"
                maxLength={40}
                value={editName}
                onChange={(e) => {
                  setEditName(e.target.value);
                  setProfileSaved(false);
                }}
                placeholder={locale === 'ru' ? 'Введите никнейм...' : 'Enter nickname...'}
                className="dossier-input font-mono-tech w-full rounded-xl border-2 border-[#7c66bd]/45 bg-[#160f30]/58 px-3 py-2 text-sm text-[#fdf8ef] placeholder:text-[#c2b8de]/50 focus:border-[#fcd34d] focus:outline-none"
              />
            </div>

            <div>
              <label className="font-mono-tech mb-1 block text-[10px] font-bold tracking-[0.12em] text-[#c2b8de] uppercase">
                {locale === 'ru' ? 'О себе' : 'About me'}
              </label>
              <textarea
                rows={2}
                maxLength={160}
                value={editBio}
                onChange={(e) => {
                  setEditBio(e.target.value);
                  setProfileSaved(false);
                }}
                placeholder={
                  locale === 'ru'
                    ? 'Пара слов о себе или девиз...'
                    : 'A few words about you...'
                }
                className="w-full rounded-xl border-2 border-[#7c66bd]/45 bg-[#160f30]/58 px-3 py-2 text-sm text-[#fdf8ef] placeholder:text-[#c2b8de]/50 focus:border-[#fcd34d] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={profileSaving}
              className="pg-trigger tap-target font-mono-tech w-full rounded-xl border-2 border-[#140c24] bg-[#fcd34d] px-4 py-2.5 text-xs font-extrabold tracking-[0.1em] text-[#140c24] uppercase shadow-[0_3px_0_#140c24] transition-colors hover:bg-[#fde073] disabled:opacity-50"
            >
              {profileSaving
                ? locale === 'ru'
                  ? 'СОХРАНЕНИЕ...'
                  : 'SAVING...'
                : profileSaved
                  ? locale === 'ru'
                    ? '✓ ПРОФИЛЬ СОХРАНЁН'
                    : '✓ PROFILE SAVED'
                  : locale === 'ru'
                    ? 'СОХРАНИТЬ ПРОФИЛЬ'
                    : 'SAVE PROFILE'}
            </button>
          </form>
        </div>
      </DossierDialog>

      <DossierDialog
        open={rulesOpen}
        onClose={() => setRulesOpen(false)}
        title={copy.rulesTitle}
        closeLabel={copy.closeBtn}
      >
        <p className="text-sm leading-relaxed text-[#fdf8ef]">{copy.rulesIntro}</p>
        <ul className="mt-4 space-y-2.5 text-sm text-[#c2b8de]">
          {copy.rulesBullets.map((item, idx) => (
            <li
              key={idx}
              className="cel-subcard rounded-xl px-3.5 py-2.5"
            >
              {item}
            </li>
          ))}
        </ul>
      </DossierDialog>

      <DossierDialog
        open={statsOpen}
        onClose={() => setStatsOpen(false)}
        title={
          statsTab === 'leaderboard'
            ? locale === 'ru'
              ? 'ЛИДЕРБОРД ЧИСТИЛИЩА'
              : 'PURGATORY LEADERBOARD'
            : copy.statsTitle
        }
        closeLabel={copy.closeBtn}
      >
        {profile ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-1.5 rounded-xl border-2 border-[#140c24] bg-[#160f30] p-1">
              <button
                type="button"
                onClick={() => setStatsTab('leaderboard')}
                className={`font-mono-tech rounded-lg px-3 py-1.5 text-[11px] font-bold tracking-[0.08em] uppercase transition-colors ${
                  statsTab === 'leaderboard'
                    ? 'bg-[#fcd34d] text-[#140c24]'
                    : 'text-[#c2b8de] hover:text-[#fdf8ef]'
                }`}
              >
                {locale === 'ru' ? 'Лидерборд' : 'Leaderboard'}
              </button>
              <button
                type="button"
                onClick={() => setStatsTab('stats')}
                className={`font-mono-tech rounded-lg px-3 py-1.5 text-[11px] font-bold tracking-[0.08em] uppercase transition-colors ${
                  statsTab === 'stats'
                    ? 'bg-[#67e8f9] text-[#140c24]'
                    : 'text-[#c2b8de] hover:text-[#fdf8ef]'
                }`}
              >
                {locale === 'ru' ? 'Моя сводка' : 'My Stats'}
              </button>
            </div>

            {statsTab === 'leaderboard' ? (
              <LeaderboardPanel
                setId={data?.dailySet.id ?? 1}
                caseNumber={data?.dailySet.caseNumber ?? 1}
                locale={locale}
                anonId={profile.anonId}
                open={statsOpen && statsTab === 'leaderboard'}
              />
            ) : (
              <>
            {/* Optional Google OAuth Soul Binding */}
            {authAvailable ? (
              <div className="cel-subcard flex items-center justify-between gap-3 rounded-xl p-3">
                {authUser ? (
                  <>
                    <div className="flex min-w-0 items-center gap-2.5">
                      {authUser.avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={authUser.avatarUrl}
                          alt=""
                          className="h-9 w-9 shrink-0 rounded-full border-2 border-[#140c24]"
                        />
                      ) : null}
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-[#fdf8ef]">
                          {authUser.displayName}
                        </div>
                        <div className="font-mono-tech text-[10px] text-[#a7f3d0] uppercase">
                          {locale === 'ru'
                            ? 'Душа привязана к Google'
                            : 'Soul linked to Google'}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        void signOutSupabase();
                        setAuthUser(null);
                      }}
                      className="font-mono-tech shrink-0 rounded-lg border-2 border-[#140c24] bg-[#241b44] px-2.5 py-1.5 text-[11px] font-bold text-[#c2b8de] uppercase hover:border-[#fb4d58] hover:text-[#fdf8ef]"
                    >
                      {locale === 'ru' ? 'Выйти' : 'Sign out'}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    className="font-mono-tech flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#140c24] bg-[#fdf8ef] px-4 py-2.5 text-xs font-extrabold tracking-[0.06em] text-[#140c24] uppercase shadow-[0_3px_0_#140c24] transition-colors hover:bg-white"
                  >
                    <span>G</span>
                    <span>
                      {locale === 'ru'
                        ? 'Войти через Google (сохранить серию)'
                        : 'Sign in with Google (Save Streak)'}
                    </span>
                  </button>
                )}
              </div>
            ) : null}

            <div className="grid grid-cols-2 gap-2.5">
              <div className="cel-subcard rounded-xl p-3">
                <div className="font-mono-tech text-[10px] tracking-[0.12em] text-[#c2b8de] uppercase">
                  {copy.statsLabels.streak}
                </div>
                <div className="font-mono-tech mt-1 text-2xl font-extrabold text-[#fcd34d]">
                  {profile.currentStreak}
                </div>
              </div>
              <div className="cel-subcard rounded-xl p-3">
                <div className="font-mono-tech text-[10px] tracking-[0.12em] text-[#c2b8de] uppercase">
                  {copy.statsLabels.bestStreak}
                </div>
                <div className="font-mono-tech mt-1 text-2xl font-extrabold text-[#fdf8ef]">
                  {profile.bestStreak}
                </div>
              </div>
              <div className="cel-subcard rounded-xl p-3">
                <div className="font-mono-tech text-[10px] tracking-[0.12em] text-[#c2b8de] uppercase">
                  {copy.statsLabels.casesCleared}
                </div>
                <div className="font-mono-tech mt-1 text-2xl font-extrabold text-[#67e8f9]">
                  {profile.history.length}
                </div>
              </div>
              <div className="cel-subcard rounded-xl p-3">
                <div className="font-mono-tech text-[10px] tracking-[0.12em] text-[#c2b8de] uppercase">
                  {copy.statsLabels.bestStealth}
                </div>
                <div className="font-mono-tech mt-1 text-2xl font-extrabold text-[#a7f3d0]">
                  {profile.bestStealth.toLocaleString()}
                </div>
              </div>
            </div>

            {globalStats ? (
              <div className="cel-subcard rounded-xl p-3">
                <div className="font-mono-tech mb-2 text-[10px] font-bold tracking-[0.12em] text-[#fcd34d] uppercase">
                  {locale === 'ru'
                    ? `Мировая статистика дела #${String(data?.dailySet.caseNumber ?? 1).padStart(3, '0')}`
                    : `Global Case #${String(data?.dailySet.caseNumber ?? 1).padStart(3, '0')} Telemetry`}
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div>
                    <div className="font-mono-tech text-[10px] text-[#c2b8de] uppercase">
                      {locale === 'ru' ? 'Душ прошло' : 'Souls'}
                    </div>
                    <div className="font-mono-tech text-base font-extrabold text-[#fdf8ef]">
                      {globalStats.completedCount}
                    </div>
                  </div>
                  <div>
                    <div className="font-mono-tech text-[10px] text-[#c2b8de] uppercase">
                      {locale === 'ru' ? 'Средняя' : 'Avg Grace'}
                    </div>
                    <div className="font-mono-tech text-base font-extrabold text-[#67e8f9]">
                      {globalStats.avgGrace.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="font-mono-tech text-[10px] text-[#c2b8de] uppercase">
                      {locale === 'ru' ? 'Рекорд' : 'Top Grace'}
                    </div>
                    <div className="font-mono-tech text-base font-extrabold text-[#fcd34d]">
                      {globalStats.topGrace.toLocaleString()}
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            <div>
              <div className="font-mono-tech mb-2 text-xs font-bold tracking-[0.12em] text-[#c2b8de] uppercase">
                {copy.statsLabels.recentHistory}
              </div>
              {profile.history.length === 0 ? (
                <p className="text-sm text-[#c2b8de]">
                  {copy.statsLabels.noHistory}
                </p>
              ) : (
                <div className="space-y-2">
                  {profile.history.slice(0, 8).map((rec) => (
                    <div
                      key={`${rec.caseNumber}-${rec.locale}`}
                      className="cel-subcard flex items-center justify-between rounded-xl px-3 py-2 text-xs"
                    >
                      <span className="font-mono-tech font-bold text-[#fdf8ef]">
                        #{String(rec.caseNumber).padStart(3, '0')} [
                        {rec.locale.toUpperCase()}]
                      </span>
                      <span className="font-mono-tech text-[#fcd34d]">
                        {copy.rankNames[rec.rank]} · {copy.topPercentPrefix}{' '}
                        {rec.percentile}%
                      </span>
                      <span className="font-mono-tech font-bold text-[#a7f3d0]">
                        {rec.totalStealth.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
              </>
            )}
          </div>
        ) : null}
      </DossierDialog>

      <DossierDialog
        open={archiveOpen}
        onClose={() => setArchiveOpen(false)}
        title={copy.archiveTitle}
        closeLabel={copy.closeBtn}
      >
        {data ? (
          <div className="space-y-2">
            {data.availableCases.map((c) => {
              const isSelected = data.dailySet.caseNumber === c.caseNumber;
              return (
                <button
                  key={c.caseNumber}
                  type="button"
                  onClick={() => {
                    soundFx.click(muted);
                    setSelectedCaseNumber(c.isTodayDaily ? null : c.caseNumber);
                    setArchiveOpen(false);
                  }}
                  className={`tap-target flex w-full items-center justify-between rounded-xl border-2 px-4 py-3 text-left transition-colors ${
                    isSelected
                      ? 'border-[#fcd34d] bg-[#fcd34d]/15 shadow-[0_3px_0_#140c24]'
                      : 'cel-subcard hover:border-[#fcd34d]'
                  }`}
                >
                  <div>
                    <div className="font-mono-tech flex items-center gap-2 text-xs font-bold text-[#fcd34d]">
                      <span>#{String(c.caseNumber).padStart(3, '0')}</span>
                      {c.isTodayDaily ? (
                        <span className="rounded-md border border-[#140c24] bg-[#a7f3d0] px-1.5 py-0.5 text-[10px] font-extrabold text-[#140c24]">
                          {copy.dailyBadge}
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-0.5 text-sm font-semibold text-[#fdf8ef]">
                      {locale === 'ru' ? c.themeRu : c.themeEn}
                    </div>
                  </div>
                  <span className="font-mono-tech text-xs text-[#c2b8de]">
                    {copy.roundsCountLabel}
                  </span>
                </button>
              );
            })}
            {data.availableCases.length <= 1 ? (
              <p className="rounded-xl border border-[#3d2e68] bg-[#17112b] px-4 py-3 text-xs leading-relaxed text-[#c2b8de]">
                {locale === 'ru'
                  ? 'Новый суд открывается каждый день в 00:00 UTC. Прошедшие дела автоматически попадают сюда, в архив.'
                  : 'A new trial unlocks every day at 00:00 UTC. Past trials automatically move into this archive.'}
              </p>
            ) : null}
          </div>
        ) : null}
      </DossierDialog>
      <RoomLobbyDialog
        open={roomOpen}
        onClose={() => setRoomOpen(false)}
        room={activeRoom}
        anonId={profile?.anonId ?? null}
        locale={locale}
        caseNumber={data?.dailySet.caseNumber ?? 1}
        onCreateRoom={handleCreateRoom}
        onJoinRoom={handleJoinRoom}
        onToggleReady={handleToggleReady}
        onStartRoom={handleStartRoom}
        onLeaveRoom={handleLeaveRoom}
        roomError={roomError}
        roomLoading={roomLoading}
      />
      </div>
    </div>
  );
}
