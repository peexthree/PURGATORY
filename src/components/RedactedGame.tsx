'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import type {
  AccountProfileSummary,
  DailySet,
  EarnedTitleRecord,
  GhostDuelRecord,
  GlobalDailyStats,
  InterceptHint,
  Locale,
  RoomState,
  RoundAftermath,
  StreamerRoundPhase,
} from '@/db/types';
import type { DailyApiPayload } from '@/lib/daily-loader';
import { UI_COPY } from '@/lib/i18n';
import type { FuzzySuggestion } from '@/lib/matching';
import { soundFx } from '@/lib/sound';
import {
  getSupabaseBrowserClient,
  signInWithGoogle,
  signOutSupabase,
} from '@/lib/supabase-client';
import { getMascotQuip, type MascotQuip } from '@/lib/quips';
import {
  ACHIEVEMENTS,
  loadLocalProfile,
  recordBargainAccepted,
  recordCompletedCase,
  recordEndlessResult,
  recordRareGem,
  saveLocalProfile,
  unlockAchievements,
  type LocalProfile,
} from '@/lib/storage';
import { ArrowLeft, BarChart3, Clock, Flame, Play, Trophy, Users } from 'lucide-react';
import { CollapsibleWindow } from './CollapsibleWindow';
import { DossierDialog } from './DossierDialog';
import { InterrogationConsole } from './InterrogationConsole';
import { PurgatoryLoader } from './PurgatoryLoader';
import { PurgatoryRealmBar } from './PurgatoryRealmBar';
import type { StreamerRoomState } from './RoomLobbyDialog';
import { TIER_STYLES, TierIcon } from './TierBadge';

const AftermathDossier = dynamic(
  () => import('./AftermathDossier').then((m) => m.AftermathDossier),
  { ssr: false },
);
const FinalDossierReport = dynamic(
  () => import('./FinalDossierReport').then((m) => m.FinalDossierReport),
  { ssr: false },
);
const GlobalInsightsDashboard = dynamic(
  () =>
    import('./GlobalInsightsDashboard').then((m) => m.GlobalInsightsDashboard),
  { ssr: false },
);
const LeaderboardPanel = dynamic(
  () => import('./LeaderboardPanel').then((m) => m.LeaderboardPanel),
  { ssr: false },
);
const RoomLobbyDialog = dynamic(
  () => import('./RoomLobbyDialog').then((m) => m.RoomLobbyDialog),
  { ssr: false },
);
import {
  BookOfFatesIcon,
  BrandScalesIcon,
  CrowdSinnersIcon,
  EndlessFlameIcon,
  GhostDuelCrestSvg,
  GhostDuelSwordsIcon,
  MascotDevilMiniIcon,
  OracleStatsIcon,
  ProphetOracleIcon,
  ReliquaryChestIcon,
  RoomSoulsIcon,
  ScrollGuideIcon,
  SecretKeeperKeyIcon,
  SoundOffIcon,
  SoundOnIcon,
  SoulKeyGoogleIcon,
  StreakFlameIcon,
  TacticWingsX2Icon,
  TierAngelicIcon,
  TierPilgrimIcon,
  TitleRibbonProphetSvg,
  TitleRibbonSecretKeeperSvg,
  VerdictCrownIcon,
} from './icons';

export interface RedactedGameProps {
  initialDaily?: DailyApiPayload | null;
  initialLocale?: Locale;
}

export function RedactedGame({
  initialDaily = null,
  initialLocale,
}: RedactedGameProps) {
  const [profile, setProfile] = useState<LocalProfile | null>(null);
  const [selectedCaseNumber, setSelectedCaseNumber] = useState<number | null>(
    initialDaily?.dailySet.caseNumber ?? null,
  );
  const [data, setData] = useState<DailyApiPayload | null>(initialDaily);
  const [loading, setLoading] = useState(!initialDaily);
  const [loadError, setLoadError] = useState<string | null>(null);
  const dataRef = useRef<DailyApiPayload | null>(initialDaily);
  dataRef.current = data;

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
  const [statsOpen, setStatsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [accountProfile, setAccountProfile] = useState<AccountProfileSummary | null>(null);
  const [editName, setEditName] = useState('');
  const [editBio, setEditBio] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [duelTarget, setDuelTarget] = useState<number | null>(null);
  const [duelPattern, setDuelPattern] = useState<string | null>(null);
  const [ghostDuel, setGhostDuel] = useState<GhostDuelRecord | null>(null);
  const [earnedTitles, setEarnedTitles] = useState<EarnedTitleRecord[]>([]);
  const [newlyAwardedTitles, setNewlyAwardedTitles] = useState<EarnedTitleRecord[]>([]);
  const [appealLoading, setAppealLoading] = useState(false);
  const [appealVerdict, setAppealVerdict] = useState<{
    granted: boolean;
    judgeComment: string;
  } | null>(null);
  const [challengerName, setChallengerName] = useState<string | null>(null);
  const [bargainLoading, setBargainLoading] = useState(false);
  const [blitzRoundsUsed, setBlitzRoundsUsed] = useState(0);
  const [activeQuip, setActiveQuip] = useState<MascotQuip | null>(null);
  const [aftermathVerdict, setAftermathVerdict] = useState<{
    aftermath: RoundAftermath;
    quip: MascotQuip | null;
  } | null>(null);

  // Endless Purgatory Survival Mode state
  const [endlessActive, setEndlessActive] = useState(false);
  const [endlessQuestion, setEndlessQuestion] = useState<{
    id: number;
    prompt: string;
    hint: string;
    categoryType: string;
    answerPoolSize?: number;
  } | null>(null);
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
  const [authUser, setAuthUser] = useState<{
    userId: string;
    displayName: string;
    avatarUrl: string | null;
  } | null>(null);
  const [authAvailable, setAuthAvailable] = useState(false);
  const [globalStats, setGlobalStats] = useState<GlobalDailyStats | null>(null);
  const [inTrial, setInTrial] = useState(true);
  const [royaleCodeParam, setRoyaleCodeParam] = useState<string | null>(null);
  const [leaderboardWindowOpen, setLeaderboardWindowOpen] = useState(false);
  const [insightsWindowOpen, setInsightsWindowOpen] = useState(false);
  const [dailyCountdown, setDailyCountdown] = useState('00:00:00');
  const [statsTab, setStatsTab] = useState<'leaderboard' | 'stats'>('leaderboard');
  const [roomOpen, setRoomOpen] = useState(false);
  const [activeRoom, setActiveRoom] = useState<StreamerRoomState | null>(null);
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
    const royaleParam = params.get('royale');
    const ghostParam = params.get('ghost');

    if (royaleParam) {
      setRoyaleCodeParam(royaleParam.trim().toUpperCase().slice(0, 8));
      setRoomOpen(true);
    }

    if (ghostParam) {
      const cleanGhost = ghostParam.trim().toUpperCase().slice(0, 16);
      void fetch(`/api/duels?id=${encodeURIComponent(cleanGhost)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((gd: GhostDuelRecord | null) => {
          if (gd) {
            setGhostDuel(gd);
            setDuelTarget(gd.totalGrace);
            setChallengerName(gd.creatorName);
            setInTrial(true);
          }
        })
        .catch(() => {});
    }

    if (roomParam) {
      pendingRoomCodeRef.current = roomParam.trim().toUpperCase().slice(0, 12);
    }

    if (Number.isInteger(caseParam) && caseParam > 0) {
      setSelectedCaseNumber(caseParam);
    }
    if (challengerParam) {
      setChallengerName(challengerParam.slice(0, 40));
    }
    const patternParam = params.get('p');
    if (patternParam) {
      setDuelPattern(patternParam.slice(0, 40));
    }
    if (Number.isFinite(duelParam) && duelParam >= 0 && params.has('duel')) {
      setDuelTarget(Math.round(duelParam));
      setInTrial(true);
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
      const currentData = dataRef.current;
      const switchingCase =
        currentData !== null &&
        caseNum !== null &&
        currentData.dailySet.caseNumber !== caseNum;
      if (!currentData || switchingCase) {
        setLoading(true);
      }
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
    if (!data?.dailySet.id) return;
    let cancelled = false;
    fetch(`/api/stats?setId=${data.dailySet.id}&locale=${profile?.locale ?? 'en'}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json: GlobalDailyStats | null) => {
        if (!cancelled && json) setGlobalStats(json);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [statsOpen, insightsWindowOpen, data?.dailySet.id, profile?.locale]);

  useEffect(() => {
    const targetIso = data?.nextResetUtc;
    const update = () => {
      if (!targetIso) {
        setDailyCountdown('--:--:--');
        return;
      }
      const diff = Math.max(0, new Date(targetIso).getTime() - Date.now());
      const h = Math.floor(diff / 3_600_000);
      const m = Math.floor((diff % 3_600_000) / 60_000);
      const s = Math.floor((diff % 60_000) / 1000);
      setDailyCountdown(
        `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`,
      );
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [data?.nextResetUtc]);

  const locale: Locale = profile?.locale ?? initialLocale ?? 'en';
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
      const room = (await res.json()) as StreamerRoomState;
      prevRoomStatusRef.current = room.status;
      setActiveRoom(room);
    } catch {
      setRoomError(locale === 'ru' ? 'Ошибка сети' : 'Network error');
    } finally {
      setRoomLoading(false);
    }
  }, [profile?.anonId, data?.dailySet, locale, accountProfile?.displayName, authUser?.displayName, authUser?.avatarUrl]);

  const handleCreateStreamerRoom = useCallback(async () => {
    if (!profile?.anonId || !data?.dailySet) return;
    setRoomLoading(true);
    setRoomError(null);
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_streamer',
          anonId: profile.anonId,
          setId: data.dailySet.id,
          caseNumber: data.dailySet.caseNumber,
          locale,
          displayName: accountProfile?.displayName || authUser?.displayName || '',
          avatarUrl: authUser?.avatarUrl ?? null,
        }),
      });
      if (!res.ok) {
        setRoomError(locale === 'ru' ? 'Не удалось создать лайв-комнату' : 'Failed to create live room');
        return;
      }
      const room = (await res.json()) as StreamerRoomState;
      setActiveRoom(room);
    } catch {
      setRoomError(locale === 'ru' ? 'Ошибка сети' : 'Network error');
    } finally {
      setRoomLoading(false);
    }
  }, [profile?.anonId, data?.dailySet, locale, accountProfile?.displayName, authUser?.displayName, authUser?.avatarUrl]);

  const handleStreamerPhase = useCallback(
    async (roundIndex: number, phase: StreamerRoundPhase) => {
      if (!profile?.anonId || !activeRoom) return;
      setRoomLoading(true);
      try {
        const res = await fetch('/api/rooms', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'streamer_phase',
            code: activeRoom.code,
            anonId: profile.anonId,
            roundIndex,
            phase,
          }),
        });
        if (res.ok) {
          const updated = (await res.json()) as StreamerRoomState;
          setActiveRoom(updated);
        }
      } finally {
        setRoomLoading(false);
      }
    },
    [profile?.anonId, activeRoom],
  );

  const handleStreamerVote = useCallback(
    async (rawInput: string) => {
      if (!profile?.anonId || !activeRoom) return;
      setRoomLoading(true);
      try {
        const res = await fetch('/api/rooms', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'streamer_vote',
            code: activeRoom.code,
            anonId: profile.anonId,
            displayName: accountProfile?.displayName || authUser?.displayName || '',
            rawInput,
          }),
        });
        if (res.ok) {
          const updated = (await res.json()) as StreamerRoomState;
          setActiveRoom(updated);
        }
      } finally {
        setRoomLoading(false);
      }
    },
    [profile?.anonId, activeRoom, accountProfile?.displayName, authUser?.displayName],
  );

  const handleStreamerAnswer = useCallback(
    async (rawInput: string) => {
      if (!profile?.anonId || !activeRoom) return;
      setRoomLoading(true);
      try {
        const res = await fetch('/api/rooms', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'streamer_answer',
            code: activeRoom.code,
            anonId: profile.anonId,
            rawInput,
          }),
        });
        if (res.ok) {
          const updated = (await res.json()) as StreamerRoomState;
          setActiveRoom(updated);
        }
      } finally {
        setRoomLoading(false);
      }
    },
    [profile?.anonId, activeRoom],
  );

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
        const next = (await res.json()) as StreamerRoomState;
        if (cancelled) return;
        if (
          prevRoomStatusRef.current === 'waiting' &&
          next.status === 'started' &&
          next.mode !== 'streamer'
        ) {
          setSelectedCaseNumber(next.caseNumber);
          setRoomOpen(false);
          setInTrial(true);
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
    setActiveQuip(
      next
        ? getMascotQuip('overdrive_armed', locale, data?.mascotQuips, activeQuip?.text)
        : null,
    );
  };

  const handleAcceptBargain = async (kind: 'replay' | 'sight5', roundIndex: number) => {
    if (!profile || !data || bargainLoading) return;
    setBargainLoading(true);
    setActionError(null);
    try {
      const res = await fetch('/api/bargain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          anonId: profile.anonId,
          sessionId: data.session.id,
          roundIndex,
          locale,
          kind,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setActionError(json.error ?? 'Bargain failed');
        return;
      }
      soundFx.bargain(muted);
      setActiveQuip(getMascotQuip('bargain', locale, data?.mascotQuips, activeQuip?.text));
      const updatedProfile = recordBargainAccepted(profile);
      setProfile(updatedProfile);

      if (kind === 'sight5') {
        setData((prev) => (prev ? { ...prev, session: json.session } : prev));
        if (json.intercept) setActiveIntercept(json.intercept);
      } else {
        setPendingAftermath(null);
        setData((prev) => {
          if (!prev) return prev;
          const nextAftermath = { ...prev.aftermathByRound };
          delete nextAftermath[roundIndex];
          return {
            ...prev,
            session: json.session,
            submissions: prev.submissions.filter((s) => s.roundIndex !== roundIndex),
            aftermathByRound: nextAftermath,
          };
        });
      }
    } catch {
      setActionError('Network error during bargain');
    } finally {
      setBargainLoading(false);
    }
  };

  const handleAppeal = async (roundIndex: number) => {
    if (!profile || !data || appealLoading) return;
    setAppealLoading(true);
    setActionError(null);
    try {
      const res = await fetch('/api/appeal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          anonId: profile.anonId,
          sessionId: data.session.id,
          roundIndex,
          locale,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setActionError(json.error ?? 'Appeal failed');
        return;
      }
      setAppealVerdict({
        granted: Boolean(json.granted),
        judgeComment: String(json.judgeComment ?? ''),
      });
      if (json.granted) {
        soundFx.stamp(muted, 'GHOST');
      } else {
        soundFx.stamp(muted, 'BURNED');
      }
      setPendingAftermath((prev) =>
        prev
          ? {
              ...prev,
              submission: json.submission,
            }
          : prev,
      );
      setData((prev) => {
        if (!prev) return prev;
        const nextSubs = prev.submissions.map((s) =>
          s.roundIndex === roundIndex ? json.submission : s,
        );
        const prevAft = prev.aftermathByRound[roundIndex];
        return {
          ...prev,
          session: json.session,
          submissions: nextSubs,
          aftermathByRound: prevAft
            ? {
                ...prev.aftermathByRound,
                [roundIndex]: { ...prevAft, submission: json.submission },
              }
            : prev.aftermathByRound,
        };
      });
    } catch {
      setActionError('Network error during appeal');
    } finally {
      setAppealLoading(false);
    }
  };

  const handleSubmitAnswer = async (
    rawInput: string,
    confirmedAnswerId?: number | null,
    options?: { blitzFastBonus?: boolean; blitzTimedOut?: boolean; blitzUsed?: boolean; responseMs?: number | null },
  ) => {
    if (!profile || !data || submitting) return;
    const currentRound = data.submissions.length + 1;
    const streakBefore = data.session.streakCount;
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
          blitzFastBonus: Boolean(options?.blitzFastBonus),
          blitzTimedOut: Boolean(options?.blitzTimedOut),
          responseMs: options?.responseMs ?? null,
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
        setActiveQuip(getMascotQuip('fuzzy', locale, data?.mascotQuips, activeQuip?.text));
        return;
      }

      const aftermath = json.aftermath as RoundAftermath;
      if (options?.blitzUsed) {
        setBlitzRoundsUsed((c) => c + 1);
      }

      setFuzzySuggestions(null);
      setOverdriveArmed(false);
      setActiveIntercept(null);
      setActiveQuip(null);
      setAftermathVerdict(null);
      setPendingAftermath(aftermath);

      let workingProfile = profile;
      if (
        aftermath.submission.canonicalLabel &&
        aftermath.submission.effectivePopularity !== null
      ) {
        workingProfile = recordRareGem(workingProfile, {
          label: aftermath.submission.canonicalLabel,
          popularity: aftermath.submission.effectivePopularity,
          caseNumber: data.dailySet.caseNumber,
          locale,
        });
      }

      const unlockedNow: string[] = [];
      if (
        aftermath.submission.overdriveUsed &&
        aftermath.submission.finalStealth === 0 &&
        streakBefore >= 3
      ) {
        unlockedNow.push('icarus');
      }

      const nextSubmissions = [...data.submissions, aftermath.submission];
      const nextAftermathByRound = {
        ...data.aftermathByRound,
        [aftermath.submission.roundIndex]: aftermath,
      };

      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          session: json.session,
          submissions: nextSubmissions,
          aftermathByRound: nextAftermathByRound,
          percentile: json.percentile ?? prev.percentile,
          agentRank: json.agentRank ?? prev.agentRank,
        };
      });

      if (
        aftermath.submission.roundIndex === 7 &&
        json.percentile !== null &&
        json.agentRank
      ) {
        workingProfile = recordCompletedCase(
          workingProfile,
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
        if (workingProfile.currentStreak >= 3) unlockedNow.push('pilgrim_3');
        if (json.session.threatLevel === 0) unlockedNow.push('guardian_pure');
        if (json.agentRank === 'PHANTOM') unlockedNow.push('archangel_rank');
        const top1Hits = nextSubmissions.filter((s) => {
          const am = nextAftermathByRound[s.roundIndex];
          return (
            am &&
            am.topTraps.length > 0 &&
            s.canonicalAnswerId === am.topTraps[0].answerId
          );
        }).length;
        if (top1Hits >= 3) unlockedNow.push('crowd_favorite');
      }

      if (unlockedNow.length > 0) {
        workingProfile = unlockAchievements(workingProfile, unlockedNow);
      }
      setProfile(workingProfile);
    } catch {
      setActionError('Network error submitting answer');
    } finally {
      setSubmitting(false);
    }
  };

  // Endless Purgatory Survival handlers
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
    [locale],
  );

  const handleStartEndless = () => {
    soundFx.click(muted);
    setEndlessActive(true);
    setEndlessGrace(0);
    setEndlessSin(0);
    setEndlessStreak(0);
    setEndlessRounds(0);
    setEndlessMisses(0);
    setEndlessSeenIds([]);
    setEndlessAftermath(null);
    setAftermathVerdict(null);
    setEndlessFuzzy(null);
    setEndlessGameOver(false);
    void fetchNextEndlessQuestion([]);
  };

  const handleEndlessSubmit = async (
    rawInput: string,
    confirmedAnswerId?: number | null,
    options?: { blitzFastBonus?: boolean; blitzTimedOut?: boolean; blitzUsed?: boolean; responseMs?: number | null },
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
      setAftermathVerdict(null);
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

      if (
        aftermath.submission.canonicalLabel &&
        aftermath.submission.effectivePopularity !== null
      ) {
        const updated = recordRareGem(profile, {
          label: aftermath.submission.canonicalLabel,
          popularity: aftermath.submission.effectivePopularity,
          caseNumber: 0,
          locale,
        });
        setProfile(updated);
      }

      if (nextSin >= 100 || nextMisses >= 3) {
        setEndlessGameOver(true);
        const updated = recordEndlessResult(profile, nextRounds, nextGrace);
        setProfile(updated);
      }
    } catch {
      setActionError('Network error in Endless Survival');
    } finally {
      setSubmitting(false);
    }
  };

  const currentRoundIndex = data ? Math.min(7, data.submissions.length + 1) : 1;
  const isCompleted = Boolean(data && data.submissions.length >= 7 && !pendingAftermath);

  useEffect(() => {
    if (!profile?.anonId) return;
    void fetch(`/api/titles?anonId=${encodeURIComponent(profile.anonId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((res: { titles?: EarnedTitleRecord[] } | null) => {
        if (res?.titles) setEarnedTitles(res.titles);
      })
      .catch(() => {});
  }, [profile?.anonId]);

  useEffect(() => {
    if (!isCompleted || !profile?.anonId) return;
    void fetch('/api/titles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ anonId: profile.anonId }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((res: { newlyAwarded?: EarnedTitleRecord[]; allTitles?: EarnedTitleRecord[] } | null) => {
        if (res?.newlyAwarded) setNewlyAwardedTitles(res.newlyAwarded);
        if (res?.allTitles) setEarnedTitles(res.allTitles);
      })
      .catch(() => {});

    if (ghostDuel?.id) {
      void fetch(`/api/duels?id=${encodeURIComponent(ghostDuel.id)}&reveal=1`)
        .then((r) => (r.ok ? r.json() : null))
        .then((gd: GhostDuelRecord | null) => {
          if (gd) setGhostDuel(gd);
        })
        .catch(() => {});
    }
  }, [isCompleted, profile?.anonId, ghostDuel?.id]);
  const currentQuestion = data?.questions.find(
    (q) => q.roundIndex === currentRoundIndex,
  );
  const pendingQuestion = pendingAftermath
    ? data?.questions.find(
        (q) => q.roundIndex === pendingAftermath.submission.roundIndex,
      )
    : null;

  const activeVerdictSub = aftermathVerdict?.aftermath.submission ?? null;
  const isAngelVerdict =
    activeVerdictSub !== null &&
    (activeVerdictSub.tier === 'GHOST' ||
      activeVerdictSub.tier === 'SHADOW' ||
      activeVerdictSub.tier === 'COVERT');
  const angelVerdict = isAngelVerdict ? activeVerdictSub : null;
  const devilVerdict =
    activeVerdictSub !== null && !isAngelVerdict ? activeVerdictSub : null;

  const angelQuip =
    (aftermathVerdict?.quip?.speaker === 'angel' ? aftermathVerdict.quip : null) ??
    (activeQuip?.speaker === 'angel' ? activeQuip : null);
  const devilQuip =
    (aftermathVerdict?.quip?.speaker === 'devil' ? aftermathVerdict.quip : null) ??
    (activeQuip?.speaker === 'devil' ? activeQuip : null);

  return (
    <div className="relative min-h-dvh w-full overflow-x-hidden">
      {/* Atmospheric Full-Screen Purgatory Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/art/background.webp"
          alt=""
          className="h-full w-full object-cover object-center opacity-100 brightness-110 saturate-110"
        />
        <div
          className="absolute inset-x-0 top-0 h-64 transition-opacity duration-700"
          style={{
            opacity: Math.max(0.15, 0.75 - ((data?.session.threatLevel ?? 0) / 100) * 0.6),
            background:
              'linear-gradient(180deg, rgba(103, 232, 249, 0.16) 0%, rgba(252, 211, 77, 0.08) 45%, transparent 100%)',
          }}
        />
        <div
          className="absolute inset-x-0 bottom-0 h-64 transition-opacity duration-700"
          style={{
            opacity: Math.min(0.85, 0.2 + ((data?.session.threatLevel ?? 0) / 100) * 0.65),
            background:
              'linear-gradient(0deg, rgba(251, 77, 88, 0.28) 0%, rgba(225, 59, 69, 0.1) 45%, transparent 100%)',
          }}
        />
      </div>

      {/* Desktop Flanking Mascots (1280px+) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-1/2 left-5 z-0 hidden -translate-y-1/2 flex-col items-center gap-2.5 select-none xl:flex 2xl:left-12"
      >
        <div
          className={`animate-soul-float h-36 w-36 overflow-hidden rounded-full border-4 border-[#140c24] bg-[#1e2756] shadow-[0_8px_0_#140c24,0_0_36px_rgba(252,211,77,0.32)] transition-all 2xl:h-44 2xl:w-44 ${
            angelVerdict
              ? 'scale-105 ring-4 ring-[#fcd34d] shadow-[0_8px_0_#140c24,0_0_48px_rgba(252,211,77,0.65)]'
              : 'ring-2 ring-[#fcd34d]/50'
          }`}
        >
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
        {angelVerdict ? (
          <div
            className={`animate-stamp-in font-mono-tech inline-flex items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold tracking-[0.12em] uppercase shadow-[0_4px_0_#140c24] ${TIER_STYLES[angelVerdict.tier].border} ${TIER_STYLES[angelVerdict.tier].bg} ${TIER_STYLES[angelVerdict.tier].text}`}
          >
            <TierIcon tier={angelVerdict.tier} size={36} />
            <span>{copy.tierNames[angelVerdict.tier]}</span>
            {angelVerdict.overdriveUsed ? (
              <TacticWingsX2Icon size={28} armed />
            ) : null}
          </div>
        ) : null}
        {angelQuip ? (
          <div className="animate-panel-enter max-w-[200px] rounded-xl border-2 border-[#140c24] bg-[#fdf8ef] px-3 py-2 text-center text-[11px] font-bold text-[#140c24] shadow-[0_4px_0_#140c24]">
            {angelQuip.text}
          </div>
        ) : null}
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-1/2 right-5 z-0 hidden -translate-y-1/2 flex-col items-center gap-2.5 select-none xl:flex 2xl:right-12"
      >
        <div
          className={`animate-soul-float h-36 w-36 overflow-hidden rounded-full border-4 border-[#140c24] bg-[#361529] shadow-[0_8px_0_#140c24,0_0_36px_rgba(251,77,88,0.32)] transition-all 2xl:h-44 2xl:w-44 ${
            devilVerdict
              ? 'scale-105 ring-4 ring-[#fb4d58] shadow-[0_8px_0_#140c24,0_0_48px_rgba(251,77,88,0.65)]'
              : 'ring-2 ring-[#fb4d58]/50'
          }`}
        >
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
        {devilVerdict ? (
          <div
            className={`animate-stamp-in font-mono-tech inline-flex items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold tracking-[0.12em] uppercase shadow-[0_4px_0_#140c24] ${TIER_STYLES[devilVerdict.tier].border} ${TIER_STYLES[devilVerdict.tier].bg} ${TIER_STYLES[devilVerdict.tier].text}`}
          >
            <TierIcon tier={devilVerdict.tier} size={36} />
            <span>{copy.tierNames[devilVerdict.tier]}</span>
            {devilVerdict.overdriveUsed ? (
              <TacticWingsX2Icon size={28} armed />
            ) : null}
          </div>
        ) : null}
        {devilQuip ? (
          <div className="animate-panel-enter max-w-[200px] rounded-xl border-2 border-[#140c24] bg-[#fb4d58] px-3 py-2 text-center text-[11px] font-bold text-[#fdf8ef] shadow-[0_4px_0_#140c24]">
            {devilQuip.text}
          </div>
        ) : null}
      </div>

      <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-3 py-2.5 sm:px-6 sm:py-6">
      {/* Top Purgatory Header */}
      <header className="cel-card flex flex-wrap items-center justify-between gap-2.5 rounded-2xl px-3 py-2.5 backdrop-blur-md sm:flex-nowrap sm:gap-3 sm:px-4 sm:py-3">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <div className="pg-trigger flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-[#140c24] bg-[#fcd34d]/20 shadow-[0_3px_0_#140c24] sm:h-12 sm:w-12">
            <BrandScalesIcon size={38} />
          </div>
          <div className="min-w-0">
            <h1 className="font-mono-tech whitespace-nowrap text-sm font-extrabold tracking-[0.08em] text-[#fdf8ef] uppercase drop-shadow-[0_2px_0_#140c24] sm:text-base">
              {copy.brandPrimary}
            </h1>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
              {data ? (
                <span
                  className={`font-mono-tech shrink-0 rounded-md border border-[#140c24] px-1.5 py-0.5 text-[9px] font-bold tracking-[0.06em] uppercase shadow-[0_1px_0_#140c24] ${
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
              <p className="font-mono-tech truncate text-[9px] tracking-[0.08em] text-[#c2b8de] uppercase sm:text-[10px]">
                {data
                  ? locale === 'ru'
                    ? data.dailySet.themeRu
                    : data.dailySet.themeEn
                  : copy.brandSub}
              </p>
            </div>
          </div>
        </div>

        {/* Header Controls: Game Sections | Settings | Player */}
        <nav
          aria-label={locale === 'ru' ? 'Навигация игры' : 'Game navigation'}
          className="flex w-full flex-wrap items-center justify-between gap-1.5 sm:w-auto sm:flex-nowrap sm:justify-end sm:gap-1.5"
        >
          {/* Game Sections */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setArchiveOpen(true)}
              data-tip={
                locale === 'ru'
                  ? 'Архив прошедших судов'
                  : 'Archive of past trials'
              }
              aria-label={copy.archiveTitle}
              className="cel-press pg-tip pg-tip-bottom pg-trigger icon-btn-touch inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#140c24] bg-[#241b44] shadow-[0_3px_0_#140c24] transition-colors hover:border-[#624d99] hover:bg-[#2f2356] sm:h-11 sm:w-11"
            >
              <BookOfFatesIcon size={28} />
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
              className="cel-press pg-tip pg-tip-bottom pg-trigger icon-btn-touch inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#140c24] bg-[#241b44] shadow-[0_3px_0_#140c24] transition-colors hover:border-[#624d99] hover:bg-[#2f2356] sm:h-11 sm:w-11"
            >
              <OracleStatsIcon size={28} />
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
              className={`cel-press pg-tip pg-tip-bottom pg-trigger icon-btn-touch relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#140c24] bg-[#241b44] shadow-[0_3px_0_#140c24] transition-colors hover:border-[#67e8f9] hover:bg-[#2f2356] sm:h-11 sm:w-11 ${
                activeRoom ? 'border-[#67e8f9]' : ''
              }`}
            >
              <RoomSoulsIcon size={28} />
              {activeRoom ? (
                <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full border border-[#140c24] bg-[#a7f3d0]" />
              ) : null}
            </button>

            <button
              type="button"
              onClick={() => setRulesOpen(true)}
              data-tip={locale === 'ru' ? 'Как играть (правила)' : 'How to Play (Rules)'}
              aria-label={copy.rulesTitle}
              className="cel-press pg-tip pg-tip-bottom pg-trigger icon-btn-touch inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#140c24] bg-[#241b44] shadow-[0_3px_0_#140c24] transition-colors hover:border-[#624d99] hover:bg-[#2f2356] sm:h-11 sm:w-11"
            >
              <ScrollGuideIcon size={28} />
            </button>
          </div>

          <span
            aria-hidden="true"
            className="mx-0.5 hidden h-6 w-px bg-[#433470]/80 sm:block"
          />

          {/* Settings & Player */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleMute}
              data-tip={locale === 'ru' ? 'Звуковые эффекты' : 'Sound effects'}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="cel-press pg-tip pg-tip-bottom pg-trigger icon-btn-touch inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#140c24] bg-[#241b44] shadow-[0_3px_0_#140c24] transition-colors hover:border-[#624d99] hover:bg-[#2f2356] sm:h-11 sm:w-11"
            >
              {muted ? <SoundOffIcon size={28} /> : <SoundOnIcon size={28} active />}
            </button>

            <button
              type="button"
              onClick={toggleLocale}
              data-tip={
                locale === 'ru'
                  ? 'Язык (у RU и EN своя статистика толпы)'
                  : 'Language (EN & RU have separate crowd pools)'
              }
              className="cel-press pg-tip pg-tip-bottom icon-btn-touch font-mono-tech inline-flex h-10 items-center justify-center rounded-xl border-2 border-[#140c24] bg-[#241b44] px-2.5 text-xs font-bold tracking-[0.08em] text-[#fdf8ef] uppercase shadow-[0_3px_0_#140c24] transition-colors hover:border-[#fcd34d] hover:bg-[#2f2356] sm:h-11 sm:px-3"
              aria-label="Switch language"
            >
              {locale === 'en' ? 'RU' : 'EN'}
            </button>

            {profile && profile.currentStreak > 0 ? (
              <div
                data-tip={
                  locale === 'ru'
                    ? 'Серия дней подряд без пропусков'
                    : 'Consecutive days cleared'
                }
                className="pg-tip pg-tip-bottom font-mono-tech inline-flex h-10 items-center gap-1 rounded-xl border-2 border-[#140c24] bg-[#241b44] px-2 text-xs font-bold text-[#fcd34d] shadow-[0_3px_0_#140c24] sm:h-11 sm:px-2.5 sm:text-sm"
              >
                <StreakFlameIcon size={24} active />
                <span>{profile.currentStreak}</span>
              </div>
            ) : null}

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
              className={`cel-press pg-tip pg-tip-bottom icon-btn-touch relative inline-flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#140c24] bg-[#241b44] shadow-[0_3px_0_#140c24] transition-transform hover:scale-105 sm:h-12 sm:w-12 ${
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
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src="/art/avatar-default.png"
                  alt={locale === 'ru' ? 'Профиль игрока' : 'Player Profile'}
                  className="h-full w-full object-cover"
                />
              )}
            </button>
          </div>
        </nav>
      </header>

      {/* Main Play Surface */}
      <main className="mt-2 flex-1 space-y-2 sm:mt-4 sm:space-y-4">
        <p className="mx-auto w-fit rounded-xl border border-[#7c66bd]/45 bg-[#191233]/72 px-3.5 py-1.5 text-center text-xs text-[#fdf8ef] shadow-[0_2px_0_rgba(14,8,28,0.65)] backdrop-blur-md sm:text-sm">
          {data?.dailyMotto
            ? locale === 'ru'
              ? data.dailyMotto.ru
              : data.dailyMotto.en
            : copy.tagline}
        </p>

        {activeRoom ? (
          <div className="cel-subcard flex flex-wrap items-center justify-between gap-2 rounded-xl border-[#67e8f9]/60 px-3.5 py-2">
            <div className="flex items-center gap-2 text-xs">
              <RoomSoulsIcon size={28} className="shrink-0" />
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
          <PurgatoryLoader
            label={
              locale === 'ru'
                ? 'ПОИСК ИСПЫТАНИЯ'
                : 'WEIGHING THE SCALES'
            }
            sublabel={
              locale === 'ru'
                ? 'Подготавливаем 7 испытаний Чистилища...'
                : 'Preparing 7 Purgatory trials...'
            }
          />
        ) : loadError ? (
          <div className="cel-card rounded-2xl border-[#fb4d58]/70 p-6 text-center text-sm text-[#fb4d58]">
            {loadError}
          </div>
        ) : endlessActive ? (
          <div className="space-y-3">
            {/* Endless Survival Telemetry Bar */}
            <div className="cel-card flex flex-wrap items-center justify-between gap-2 rounded-2xl p-3 sm:p-4">
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/art/mode-endless.png"
                  alt=""
                  className="h-10 w-10 shrink-0 rounded-xl border-2 border-[#140c24] bg-[#1b1433] object-cover shadow-[0_2px_0_#140c24]"
                />
                <div>
                  <div className="font-mono-tech text-[10px] font-bold tracking-[0.12em] text-[#fb4d58] uppercase">
                    {locale === 'ru'
                      ? 'БЕСКОНЕЧНОЕ ЧИСТИЛИЩЕ'
                      : 'ENDLESS PURGATORY'}
                  </div>
                <div className="font-mono-tech mt-0.5 flex flex-wrap items-center gap-3 text-xs font-extrabold text-[#fdf8ef] sm:text-sm">
                  <span className="text-[#fcd34d]">
                    {copy.stealthLabel}: {endlessGrace.toLocaleString()}
                  </span>
                  <span className="text-[#fb4d58]">
                    {copy.threatLabel}: {endlessSin}%
                  </span>
                  <span className="text-[#67e8f9]">
                    {locale === 'ru' ? `Раунд: ${endlessRounds}` : `Round: ${endlessRounds}`}
                  </span>
                  <span className="text-[#c2b8de]">
                    {locale === 'ru'
                      ? `Промахи: ${endlessMisses}/3`
                      : `Misses: ${endlessMisses}/3`}
                  </span>
                </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEndlessActive(false);
                  setEndlessAftermath(null);
                  setAftermathVerdict(null);
                  setEndlessGameOver(false);
                }}
                className="font-mono-tech rounded-xl border-2 border-[#140c24] bg-[#241b44] px-3 py-1.5 text-xs font-bold text-[#fdf8ef] uppercase shadow-[0_2px_0_#140c24] hover:border-[#fcd34d]"
              >
                {locale === 'ru' ? '← Выйти' : '← Exit'}
              </button>
            </div>

            {endlessAftermath && endlessQuestion ? (
              <AftermathDossier
                aftermath={endlessAftermath}
                prompt={endlessQuestion.prompt}
                locale={locale}
                mascotQuips={data?.mascotQuips ?? null}
                isFinalRound={endlessGameOver}
                muted={muted}
                onWeighingDone={(af, q) =>
                  setAftermathVerdict({ aftermath: af, quip: q })
                }
                onContinue={() => {
                  soundFx.click(muted);
                  setAftermathVerdict(null);
                  if (endlessGameOver) {
                    setEndlessAftermath(null);
                  } else {
                    setEndlessAftermath(null);
                    void fetchNextEndlessQuestion(endlessSeenIds);
                  }
                }}
                copy={copy}
              />
            ) : endlessGameOver ? (
              <div className="cel-card animate-panel-enter space-y-4 rounded-2xl p-6 text-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/art/mode-endless.png"
                  alt=""
                  className="mx-auto h-16 w-16 rounded-2xl border-2 border-[#140c24] bg-[#1b1433] object-cover shadow-[0_4px_0_#140c24]"
                />
                <div className="font-mono-tech text-xs font-bold tracking-[0.14em] text-[#fb4d58] uppercase">
                  {locale === 'ru' ? 'ДУША ПАЛА В БЕЗДНУ' : 'SOUL CLAIMED BY THE ABYSS'}
                </div>
                <h2 className="font-mono-tech text-2xl font-extrabold text-[#fcd34d]">
                  {locale === 'ru'
                    ? `Пройдено раундов: ${endlessRounds}`
                    : `Rounds Survived: ${endlessRounds}`}
                </h2>
                <p className="font-mono-tech text-sm text-[#fdf8ef]">
                  {copy.stealthLabel}: {endlessGrace.toLocaleString()} ·{' '}
                  {locale === 'ru'
                    ? `Рекорд: ${profile?.endlessBestRounds ?? endlessRounds} раундов`
                    : `Best: ${profile?.endlessBestRounds ?? endlessRounds} rounds`}
                </p>
                <div className="flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={handleStartEndless}
                    className="pg-trigger font-mono-tech inline-flex items-center gap-2 rounded-xl border-2 border-[#140c24] bg-[#fcd34d] px-5 py-2.5 text-xs font-extrabold text-[#140c24] uppercase shadow-[0_3px_0_#140c24] hover:bg-[#fde073]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/art/mode-endless.png"
                      alt=""
                      className="h-4 w-4 rounded-sm object-cover"
                    />
                    <span>{locale === 'ru' ? 'Ещё раз' : 'Play Again'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEndlessActive(false)}
                    className="pg-trigger font-mono-tech rounded-xl border-2 border-[#140c24] bg-[#241b44] px-5 py-2.5 text-xs font-bold text-[#fdf8ef] uppercase shadow-[0_3px_0_#140c24] hover:border-[#67e8f9]"
                  >
                    {copy.returnToDaily}
                  </button>
                </div>
              </div>
            ) : endlessLoading || !endlessQuestion ? (
              <div className="cel-card flex min-h-[240px] items-center justify-center rounded-2xl p-6">
                <div className="font-mono-tech text-xs tracking-[0.16em] text-[#fcd34d] uppercase">
                  {locale === 'ru' ? 'ПОИСК ИСПЫТАНИЯ...' : 'SUMMONING TRIAL...'}
                </div>
              </div>
            ) : (
              <InterrogationConsole
                key={`endless-${endlessQuestion.id}-${endlessRounds}`}
                roundIndex={endlessRounds + 1}
                prompt={endlessQuestion.prompt}
                hint={endlessQuestion.hint}
                categoryType={endlessQuestion.categoryType}
                answerPoolSize={endlessQuestion.answerPoolSize}
                threatLevel={endlessSin}
                locale={locale}
                copy={copy}
                interceptAvailable={false}
                activeIntercept={null}
                overdriveAvailable={false}
                overdriveArmed={false}
                onToggleOverdrive={() => {}}
                onTriggerIntercept={async () => {}}
                interceptLoading={false}
                onSubmitAnswer={handleEndlessSubmit}
                submitting={submitting}
                fuzzySuggestions={endlessFuzzy}
                onClearFuzzy={() => setEndlessFuzzy(null)}
                errorMessage={actionError}
              />
            )}
          </div>
        ) : data && !inTrial ? (
          <div className="space-y-3 sm:space-y-4">
            {/* Compact Daily Case Banner */}
            <section className="cel-card rounded-2xl p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`font-mono-tech rounded-lg border-2 border-[#140c24] px-2.5 py-0.5 text-[11px] font-extrabold uppercase shadow-[0_2px_0_#140c24] ${
                      data.dailySet.isTodayDaily
                        ? 'bg-[#fcd34d] text-[#140c24]'
                        : 'bg-[#67e8f9] text-[#140c24]'
                    }`}
                  >
                    {data.dailySet.isTodayDaily ? copy.dailyBadge : copy.archiveBadge} #
                    {String(data.dailySet.caseNumber).padStart(3, '0')}
                  </span>
                  <span className="font-mono-tech rounded-lg border border-[#67e8f9]/50 bg-[#0e2433]/80 px-2 py-0.5 text-[10px] font-bold text-[#67e8f9] uppercase">
                    ⚡ {locale === 'ru' ? 'Блиц 25с' : 'Blitz 25s'}
                  </span>
                </div>
                <span className="font-mono-tech text-[11px] font-bold text-[#c2b8de]">
                  {data.submissions.length}/7 {locale === 'ru' ? 'раундов' : 'rounds'}
                </span>
              </div>

              <h2 className="mt-2.5 text-lg font-extrabold tracking-tight text-[#fdf8ef] sm:text-2xl">
                {locale === 'ru' ? data.dailySet.themeRu : data.dailySet.themeEn}
              </h2>

              {/* Large Daily Event Countdown */}
              <div className="cel-subcard mt-3 flex flex-col items-center justify-between gap-1.5 rounded-2xl border-[#fcd34d]/50 bg-[#160f30]/90 px-4 py-3 text-center sm:flex-row sm:text-left">
                <div className="flex items-center gap-2">
                  <Clock className="h-5 w-5 shrink-0 text-[#fcd34d]" />
                  <span className="font-mono-tech text-xs font-extrabold tracking-[0.1em] text-[#fdf8ef] uppercase sm:text-sm">
                    {locale === 'ru' ? 'НОВЫЙ СУД ЧЕРЕЗ:' : 'NEXT TRIAL IN:'}
                  </span>
                </div>
                <div className="font-mono-tech text-2xl font-extrabold tracking-[0.14em] text-[#fcd34d] tabular-nums drop-shadow-[0_2px_0_#140c24] sm:text-3xl">
                  {dailyCountdown}
                </div>
              </div>

              {/* 3 Main Big Menu Buttons */}
              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-3">
                <button
                  type="button"
                  onClick={() => {
                    soundFx.click(muted);
                    setInTrial(true);
                  }}
                  className="pg-trigger tap-target flex items-center justify-center gap-2.5 rounded-2xl border-2 border-[#140c24] bg-[#fcd34d] px-5 py-4 text-left text-[#140c24] shadow-[0_4px_0_#140c24] transition-transform hover:-translate-y-0.5 hover:bg-[#fde073] active:translate-y-0 sm:flex-col sm:py-5 sm:text-center"
                >
                  <Play className="h-6 w-6 shrink-0 fill-current" />
                  <div>
                    <div className="font-mono-tech text-sm font-extrabold tracking-[0.06em] uppercase sm:text-base">
                      {isCompleted
                        ? locale === 'ru'
                          ? 'Итоги суда'
                          : 'Trial Verdict'
                        : data.submissions.length > 0
                          ? locale === 'ru'
                            ? 'Продолжить суд'
                            : 'Continue Trial'
                          : locale === 'ru'
                            ? 'Начать суд'
                            : 'Start Trial'}
                    </div>
                    <div className="font-mono-tech text-[10px] font-bold opacity-80">
                      {locale === 'ru' ? '7 испытаний · Блиц' : '7 trials · Blitz'}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundFx.click(muted);
                    setArchiveOpen(true);
                  }}
                  className="pg-trigger tap-target flex items-center justify-center gap-2.5 rounded-2xl border-2 border-[#140c24] bg-[#241b44] px-5 py-4 text-left text-[#fdf8ef] shadow-[0_4px_0_#140c24] transition-transform hover:-translate-y-0.5 hover:border-[#67e8f9] hover:bg-[#2f2356] active:translate-y-0 sm:flex-col sm:py-5 sm:text-center"
                >
                  <BookOfFatesIcon size={56} />
                  <div>
                    <div className="font-mono-tech text-sm font-extrabold tracking-[0.06em] uppercase sm:text-base">
                      {locale === 'ru' ? 'Архив' : 'Archive'}
                    </div>
                    <div className="font-mono-tech text-[10px] text-[#c2b8de]">
                      {data.availableCases.length}{' '}
                      {locale === 'ru' ? 'дел доступно' : 'cases available'}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={handleStartEndless}
                  className="pg-trigger tap-target flex items-center justify-center gap-2.5 rounded-2xl border-2 border-[#140c24] bg-[#361529] px-5 py-4 text-left text-[#fdf8ef] shadow-[0_4px_0_#140c24] transition-transform hover:-translate-y-0.5 hover:border-[#fb4d58] hover:bg-[#491b37] active:translate-y-0 sm:flex-col sm:py-5 sm:text-center"
                >
                  <Flame className="h-6 w-6 shrink-0 text-[#fb4d58]" />
                  <div>
                    <div className="font-mono-tech text-sm font-extrabold tracking-[0.06em] uppercase sm:text-base">
                      {locale === 'ru' ? 'Выживание' : 'Survival'}
                    </div>
                    <div className="font-mono-tech text-[10px] text-[#fda4af]">
                      {profile && profile.endlessBestRounds > 0
                        ? locale === 'ru'
                          ? `Рекорд: ${profile.endlessBestRounds} р.`
                          : `Best: ${profile.endlessBestRounds} rds`
                        : locale === 'ru'
                          ? 'Бесконечный блиц'
                          : 'Endless blitz'}
                    </div>
                  </div>
                </button>
              </div>
            </section>

            {/* Collapsible Leaderboard Window */}
            <CollapsibleWindow
              title={locale === 'ru' ? 'Лидерборд' : 'Leaderboard'}
              badge={
                globalStats
                  ? `${globalStats.completedCount} ${locale === 'ru' ? 'игр.' : 'runs'}`
                  : undefined
              }
              icon={<Trophy className="h-4 w-4 text-[#fcd34d]" />}
              open={leaderboardWindowOpen}
              onToggle={setLeaderboardWindowOpen}
            >
              <LeaderboardPanel
                setId={data.dailySet.id}
                caseNumber={data.dailySet.caseNumber}
                locale={locale}
                anonId={profile?.anonId ?? null}
                open={leaderboardWindowOpen}
              />
            </CollapsibleWindow>

            {/* Collapsible Global Insights Dashboard Window */}
            <CollapsibleWindow
              title={
                locale === 'ru'
                  ? 'Дашборд интересностей'
                  : 'Global Insights Dashboard'
              }
              badge={
                globalStats?.community
                  ? `${globalStats.community.totalSoulsJudged} ${locale === 'ru' ? 'душ' : 'souls'} · ${globalStats.community.seraphRatePct}% ★`
                  : undefined
              }
              icon={<BarChart3 className="h-4 w-4 text-[#67e8f9]" />}
              open={insightsWindowOpen}
              onToggle={setInsightsWindowOpen}
            >
              <GlobalInsightsDashboard
                stats={globalStats}
                caseNumber={data.dailySet.caseNumber}
                locale={locale}
                dailyDispatch={data.dailyDispatch}
              />
            </CollapsibleWindow>

            {/* Collapsible Rooms & Profile Window */}
            <CollapsibleWindow
              title={
                locale === 'ru'
                  ? 'Комнаты, профиль и правила'
                  : 'Rooms, Profile & Rules'
              }
              badge={
                profile
                  ? `${locale === 'ru' ? 'Серия' : 'Streak'}: ${profile.currentStreak} · ${locale === 'ru' ? 'Игр' : 'Runs'}: ${profile.history.length}`
                  : undefined
              }
              icon={<Users className="h-4 w-4 text-[#a7f3d0]" />}
              defaultOpen={false}
            >
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => {
                    setRoomError(null);
                    setRoomOpen(true);
                  }}
                  className="cel-subcard flex items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 font-mono-tech text-xs font-bold text-[#67e8f9] uppercase transition-colors hover:border-[#67e8f9]"
                >
                  <RoomSoulsIcon size={40} />
                  <span>{locale === 'ru' ? 'Комнаты с друзьями' : 'Private Rooms'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundFx.click(muted);
                    setProfileSaved(false);
                    setProfileOpen(true);
                  }}
                  className="cel-subcard flex items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 font-mono-tech text-xs font-bold text-[#fcd34d] uppercase transition-colors hover:border-[#fcd34d]"
                >
                  <span>{locale === 'ru' ? 'Профиль и достижения' : 'Profile & Badges'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRulesOpen(true)}
                  className="cel-subcard flex items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 font-mono-tech text-xs font-bold text-[#c2b8de] uppercase transition-colors hover:border-[#fcd34d] hover:text-[#fdf8ef]"
                >
                  <ScrollGuideIcon size={40} />
                  <span>{locale === 'ru' ? 'Правила суда' : 'How to Play'}</span>
                </button>
              </div>
            </CollapsibleWindow>
          </div>
        ) : data ? (
          <>
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  soundFx.click(muted);
                  setInTrial(false);
                }}
                className="font-mono-tech inline-flex items-center gap-1.5 rounded-xl border-2 border-[#140c24] bg-[#241b44] px-3 py-1.5 text-xs font-bold text-[#fdf8ef] uppercase shadow-[0_2px_0_#140c24] transition-colors hover:border-[#fcd34d]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{locale === 'ru' ? 'Меню' : 'Menu'}</span>
              </button>
              <span className="font-mono-tech text-[11px] font-bold text-[#c2b8de] uppercase">
                {locale === 'ru'
                  ? `Суд #${String(data.dailySet.caseNumber).padStart(3, '0')}`
                  : `Trial #${String(data.dailySet.caseNumber).padStart(3, '0')}`}
              </span>
            </div>

            {duelTarget !== null && !isCompleted ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[#140c24] bg-[#162942]/85 px-3.5 py-2 text-xs text-[#67e8f9] shadow-[0_3px_0_#140c24] backdrop-blur-sm">
                <span className="font-mono-tech inline-flex items-center gap-2 font-extrabold tracking-[0.1em] uppercase">
                  <GhostDuelCrestSvg className="h-9 w-auto shrink-0" />
                  <GhostDuelSwordsIcon size={56} active />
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
              ghostDuel={ghostDuel}
              copy={copy}
            />

            {pendingAftermath && pendingQuestion ? (
              <AftermathDossier
                aftermath={pendingAftermath}
                prompt={pendingQuestion.prompt}
                locale={locale}
                mascotQuips={data?.mascotQuips ?? null}
                isFinalRound={pendingAftermath.submission.roundIndex === 7}
                muted={muted}
                bargainAvailable={
                  data.session.bargainUsedRound === null ||
                  data.session.bargainUsedRound === undefined
                }
                bargainLoading={bargainLoading}
                onAcceptReplayBargain={() =>
                  handleAcceptBargain('replay', pendingAftermath.submission.roundIndex)
                }
                appealAvailable={
                  data.session.appealUsedRound === null ||
                  data.session.appealUsedRound === undefined
                }
                appealLoading={appealLoading}
                appealVerdict={appealVerdict}
                onAppeal={() => handleAppeal(pendingAftermath.submission.roundIndex)}
                onWeighingDone={(af, q) =>
                  setAftermathVerdict({ aftermath: af, quip: q })
                }
                onContinue={() => {
                  soundFx.click(muted);
                  setAftermathVerdict(null);
                  setAppealVerdict(null);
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
                duelPattern={duelPattern}
                ghostDuel={ghostDuel}
                newlyAwardedTitles={newlyAwardedTitles}
                challengerName={accountProfile?.displayName || authUser?.displayName || null}
                blitzCompleted={blitzRoundsUsed >= 7}
                onOpenArchive={() => setArchiveOpen(true)}
                onReturnToDaily={() => setSelectedCaseNumber(null)}
                onStartEndless={handleStartEndless}
                onRematchOtherCase={() => {
                  const other = data.availableCases.find(
                    (c) => c.caseNumber !== data.dailySet.caseNumber,
                  );
                  if (other) {
                    setDuelTarget(null);
                    setDuelPattern(null);
                    setSelectedCaseNumber(other.caseNumber);
                  } else {
                    setArchiveOpen(true);
                  }
                }}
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
                threatLevel={data.session.threatLevel}
                locale={locale}
                copy={copy}
                interceptAvailable={data.session.interceptUsedRound === null}
                activeIntercept={activeIntercept}
                overdriveAvailable={data.session.overdriveUsedRound === null}
                overdriveArmed={overdriveArmed}
                bargainAvailable={
                  data.session.bargainUsedRound === null ||
                  data.session.bargainUsedRound === undefined
                }
                bargainLoading={bargainLoading}
                onAcceptSight5Bargain={() =>
                  handleAcceptBargain('sight5', currentQuestion.roundIndex)
                }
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

      <footer className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#433470]/45 bg-[#160f30]/55 px-4 py-2.5 text-[11px] text-[#c2b8de] backdrop-blur-sm">
        <span className="font-mono-tech uppercase tracking-[0.08em] text-[#c2b8de]/85">
          {copy.brandPrimary}
        </span>
        <div className="flex flex-wrap items-center gap-4">
          <Link href="/privacy" className="underline-offset-4 hover:text-[#fdf8ef] hover:underline">
            {locale === 'ru' ? 'Политика приватности' : 'Privacy Policy'}
          </Link>
          <Link href="/terms" className="underline-offset-4 hover:text-[#fdf8ef] hover:underline">
            {locale === 'ru' ? 'Условия использования' : 'Terms of Use'}
          </Link>
          <a
            href={`mailto:${process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? 'support@purgatory.game'}`}
            className="underline-offset-4 hover:text-[#fdf8ef] hover:underline"
          >
            {locale === 'ru' ? 'Связаться с нами' : 'Contact'}
          </a>
          <a
            href="https://appseal.online/verified/purga.pro"
            target="_blank"
            rel="noopener"
            title="AppSeal Security Verified - live security grade"
            className="inline-flex items-center transition-opacity hover:opacity-90 shrink-0"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="https://appseal.online/api/badge?host=purga.pro"
              alt="AppSeal Verified: purga.pro"
              width={228}
              height={44}
              loading="lazy"
              decoding="async"
              className="h-9 w-auto object-contain rounded-lg"
            />
          </a>
        </div>
      </footer>

      {/* Native <dialog> Modals */}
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
              <div className="flex h-48 w-48 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#140c24] bg-[#241b44] ring-2 ring-[#fcd34d]/60">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={authUser?.avatarUrl || '/art/avatar-default.png'}
                  alt={authUser?.displayName || (locale === 'ru' ? 'Странник' : 'Wanderer')}
                  className="h-full w-full object-cover"
                />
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
                  className="pg-trigger font-mono-tech inline-flex shrink-0 items-center gap-1.5 rounded-lg border-2 border-[#140c24] bg-[#fdf8ef] px-3 py-1.5 text-[11px] font-extrabold text-[#140c24] uppercase shadow-[0_2px_0_#140c24] hover:bg-white"
                >
                  <SoulKeyGoogleIcon size={32} />
                  <span>{locale === 'ru' ? 'Войти' : 'Sign in'}</span>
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
              <label
                htmlFor="profile-nickname"
                className="font-mono-tech mb-1 block text-[10px] font-bold tracking-[0.12em] text-[#c2b8de] uppercase"
              >
                {locale === 'ru' ? 'Никнейм (для дуэлей)' : 'Nickname (shown in duels)'}
              </label>
              <input
                id="profile-nickname"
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
              <label
                htmlFor="profile-bio"
                className="font-mono-tech mb-1 block text-[10px] font-bold tracking-[0.12em] text-[#c2b8de] uppercase"
              >
                {locale === 'ru' ? 'О себе' : 'About me'}
              </label>
              <textarea
                id="profile-bio"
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

          {/* Reliquary of Rare Answers */}
          <div className="cel-subcard rounded-xl p-3">
            <div className="font-mono-tech flex items-center gap-2 text-[10px] font-bold tracking-[0.12em] text-[#fcd34d] uppercase">
              <ReliquaryChestIcon size={52} />
              <span>
                {locale === 'ru'
                  ? 'РЕЛИКВАРИЙ РЕДКИХ ОТВЕТОВ (ТОП-10)'
                  : 'RARE ANSWERS RELIQUARY (TOP-10)'}
              </span>
            </div>
            {(profile?.reliquary?.length ?? 0) === 0 ? (
              <p className="mt-1.5 text-xs text-[#9e97ad]">
                {locale === 'ru'
                  ? 'Пока пусто. Назовите редкий ответ, чтобы увековечить его здесь.'
                  : 'Empty so far. Name a rare valid answer to enshrine it here.'}
              </p>
            ) : (
              <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {(profile?.reliquary ?? []).map((gem, idx) => (
                  <div
                    key={`${gem.label}-${gem.caseNumber}-${idx}`}
                    className="flex items-center justify-between rounded-lg border border-[#433470]/60 bg-[#140e27] px-2.5 py-1.5 text-xs"
                  >
                    <span className="truncate font-bold text-[#fdf8ef]">
                      {gem.label}
                    </span>
                    <span className="font-mono-tech ml-2 shrink-0 font-bold text-[#a7f3d0]">
                      {(gem.popularity * 100).toFixed(2)}%
                    </span>
                  </div>
                ))}
              </div>
            )}
            {earnedTitles.length > 0 ? (
              <div className="mt-3 border-t border-[#433470]/50 pt-2.5">
                <div className="font-mono-tech mb-1.5 text-[10px] font-bold tracking-[0.1em] text-[#fcd34d] uppercase">
                  {locale === 'ru' ? 'ТИТУЛЫ ЖИВОЙ ТОЛПЫ' : 'LIVE CROWD TITLES'}
                </div>
                <div className="flex flex-wrap gap-2">
                  {earnedTitles.map((t) => (
                    <div
                      key={t.id}
                      className="font-mono-tech inline-flex items-center gap-1.5 rounded-lg border border-[#fcd34d]/60 bg-[#2b2109] px-2.5 py-1 text-[10px] font-bold text-[#fcd34d]"
                    >
                      {t.titleId === 'secret_keeper' ? (
                        <TitleRibbonSecretKeeperSvg active className="h-7 w-auto shrink-0" />
                      ) : (
                        <TitleRibbonProphetSvg active className="h-7 w-auto shrink-0" />
                      )}
                      {t.titleId === 'secret_keeper' ? (
                        <SecretKeeperKeyIcon size={48} active />
                      ) : (
                        <ProphetOracleIcon size={48} active />
                      )}
                      <span>
                        {t.titleId === 'secret_keeper'
                          ? locale === 'ru'
                            ? 'Хранитель Тайны'
                            : 'Secret Keeper'
                          : locale === 'ru'
                            ? 'Пророк'
                            : 'Prophet'}
                      </span>
                      <span className="text-[#c2b8de]">({t.wordLabel})</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          {/* Light & Abyss Achievements + Endless Record */}
          <div className="cel-subcard rounded-xl p-3">
            <div className="flex items-center justify-between">
              <span className="font-mono-tech inline-flex items-center gap-1.5 text-[10px] font-bold tracking-[0.12em] text-[#67e8f9] uppercase">
                <BrandScalesIcon size={14} />
                <span>
                  {locale === 'ru'
                    ? 'ПЕЧАТИ СВЕТА И БЕЗДНЫ'
                    : 'SEALS OF LIGHT & ABYSS'}
                </span>
              </span>
              {(profile?.endlessBestRounds ?? 0) > 0 ? (
                <span className="font-mono-tech inline-flex items-center gap-1.5 text-[10px] font-bold text-[#fb4d58]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/art/mode-endless.png"
                    alt=""
                    className="h-3.5 w-3.5 rounded-sm object-cover"
                  />
                  <span>
                    {locale === 'ru'
                      ? `Выживание: ${profile?.endlessBestRounds} р.`
                      : `Endless: ${profile?.endlessBestRounds} rds`}
                  </span>
                </span>
              ) : null}
            </div>
            <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {ACHIEVEMENTS.map((ach) => {
                const unlocked = profile?.achievements?.includes(ach.id) ?? false;
                return (
                  <div
                    key={ach.id}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs ${
                      unlocked
                        ? ach.branch === 'light'
                          ? 'border-[#fcd34d]/60 bg-[#fcd34d]/12 text-[#fdf8ef]'
                          : 'border-[#fb4d58]/60 bg-[#fb4d58]/12 text-[#fdf8ef]'
                        : 'border-[#433470]/40 bg-[#140e27]/60 text-[#9e97ad]/60'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-bold">
                      {ach.id === 'pilgrim_3' ? (
                        <TierPilgrimIcon size={15} />
                      ) : ach.id === 'guardian_pure' ? (
                        <TierAngelicIcon size={15} />
                      ) : ach.id === 'archangel_rank' ? (
                        <VerdictCrownIcon size={15} />
                      ) : ach.id === 'crowd_favorite' ? (
                        <CrowdSinnersIcon size={15} />
                      ) : ach.id === 'sold_soul' ? (
                        <MascotDevilMiniIcon size={15} />
                      ) : (
                        <EndlessFlameIcon size={15} />
                      )}
                      <span>{locale === 'ru' ? ach.titleRu : ach.titleEn}</span>
                    </div>
                    <div className="text-[10px] opacity-85">
                      {locale === 'ru' ? ach.descRu : ach.descEn}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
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
                          className="h-36 w-36 shrink-0 rounded-full border-2 border-[#140c24]"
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
                    className="pg-trigger font-mono-tech flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#140c24] bg-[#fdf8ef] px-4 py-2.5 text-xs font-extrabold tracking-[0.06em] text-[#140c24] uppercase shadow-[0_3px_0_#140c24] transition-colors hover:bg-white"
                  >
                    <SoulKeyGoogleIcon size={36} />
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
                    setEndlessActive(false);
                    setInTrial(true);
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
      {roomOpen ? (
        <RoomLobbyDialog
          open={roomOpen}
          onClose={() => setRoomOpen(false)}
          room={activeRoom}
          anonId={profile?.anonId ?? null}
          locale={locale}
          caseNumber={data?.dailySet.caseNumber ?? 1}
          onCreateRoom={handleCreateRoom}
          onCreateStreamerRoom={handleCreateStreamerRoom}
          onStreamerPhase={handleStreamerPhase}
          onStreamerVote={handleStreamerVote}
          onStreamerAnswer={handleStreamerAnswer}
          onJoinRoom={handleJoinRoom}
          onToggleReady={handleToggleReady}
          onStartRoom={handleStartRoom}
          onLeaveRoom={handleLeaveRoom}
          roomError={roomError}
          roomLoading={roomLoading}
          initialRoyaleCode={royaleCodeParam}
        />
      ) : null}
      </div>
    </div>
  );
}
