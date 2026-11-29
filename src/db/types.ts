export type Locale = 'ru' | 'en';

export type ClearanceTier =
  | 'GHOST'
  | 'SHADOW'
  | 'COVERT'
  | 'EXPOSED'
  | 'BURNED';

export type AgentRank =
  | 'PHANTOM'
  | 'OPERATIVE'
  | 'SLEEPER'
  | 'COMPROMISED'
  | 'BURN_NOTICE';

export interface DailySet {
  id: number;
  caseNumber: number;
  dateUtc: string;
  themeEn: string;
  themeRu: string;
  published: boolean;
}

export interface Question {
  id: number;
  setId: number;
  roundIndex: number; // 1..7
  promptEn: string;
  promptRu: string;
  hintEn: string;
  hintRu: string;
  categoryType: string;
  totalAttemptsEn: number;
  totalAttemptsRu: number;
}

export interface CanonicalAnswer {
  id: number;
  questionId: number;
  canonicalEn: string;
  canonicalRu: string;
  synonymsEn: string[];
  synonymsRu: string[];
  priorEn: number;
  priorRu: number;
  countEn: number;
  countRu: number;
}

export interface PlayerSession {
  id: number;
  anonId: string;
  setId: number;
  locale: Locale;
  totalStealth: number;
  threatLevel: number; // 0..100
  streakCount: number;
  maxStreak: number;
  overdriveUsedRound: number | null;
  interceptUsedRound: number | null;
  completedAt: string | null;
  createdAt: string;
}

export interface CrowdTopEntry {
  answerId: number;
  label: string;
  effectiveShare: number; // 0..1
  count: number;
}

export interface RoundSubmission {
  id: number;
  sessionId: number;
  questionId: number;
  roundIndex: number;
  canonicalAnswerId: number | null;
  canonicalLabel: string | null;
  rawInput: string;
  effectivePopularity: number | null; // 0..1
  baseStealth: number;
  finalStealth: number;
  threatDelta: number;
  overdriveUsed: boolean;
  tier: ClearanceTier;
  streakAfter: number;
  createdAt: string;
}

export interface InterceptTrapItem {
  maskedLabel: string;
  firstLetter: string;
  lengthHint: number;
  effectiveShare: number;
}

export interface InterceptHint {
  roundIndex: number;
  traps: InterceptTrapItem[];
}

export interface RoundAftermath {
  submission: RoundSubmission;
  topTraps: CrowdTopEntry[];
  rarestGem: CrowdTopEntry | null;
  totalCrowdPool: number;
}

export interface GameRepository {
  ensureInitialized(): Promise<void>;
  getDailySetForDate(dateUtc: string): Promise<DailySet | null>;
  getAllPublishedSets(): Promise<DailySet[]>;
  getQuestionsBySetId(setId: number): Promise<Question[]>;
  getQuestionByRound(setId: number, roundIndex: number): Promise<Question | null>;
  getCanonicalAnswers(questionId: number): Promise<CanonicalAnswer[]>;
  getOrCreateSession(
    anonId: string,
    setId: number,
    locale: Locale,
  ): Promise<PlayerSession>;
  getSessionById(sessionId: number): Promise<PlayerSession | null>;
  getSessionSubmissions(sessionId: number): Promise<RoundSubmission[]>;
  markInterceptUsed(sessionId: number, roundIndex: number): Promise<PlayerSession>;
  getFuzzyPromptCount(sessionId: number, roundIndex: number): Promise<number>;
  incrementFuzzyPromptCount(sessionId: number, roundIndex: number): Promise<number>;
  recordUnmatchedInput(
    questionId: number,
    lang: Locale,
    normalizedInput: string,
    rawSample: string,
  ): Promise<void>;
  recordRoundSubmission(params: {
    sessionId: number;
    questionId: number;
    roundIndex: number;
    locale: Locale;
    canonicalAnswerId: number | null;
    canonicalLabel: string | null;
    rawInput: string;
    effectivePopularity: number | null;
    baseStealth: number;
    finalStealth: number;
    threatDelta: number;
    overdriveUsed: boolean;
    tier: ClearanceTier;
    newStreak: number;
    newMaxStreak: number;
    isFinalRound: boolean;
  }): Promise<{ session: PlayerSession; submission: RoundSubmission }>;
  getSessionPercentile(
    setId: number,
    locale: Locale,
    totalStealth: number,
  ): Promise<number>;
  recordFunnelEvent(
    eventName: FunnelEventName,
    caseNumber: number,
    locale: Locale,
    anonId?: string,
  ): Promise<void>;
  getGlobalDailyStats(setId: number, locale: Locale): Promise<GlobalDailyStats>;
  syncUserProfile(params: {
    userId: string;
    displayName: string;
    avatarUrl: string | null;
    anonId: string;
  }): Promise<{ linkedAnonId: string }>;
  getAccountProfile(params: {
    anonId: string;
    userId?: string | null;
  }): Promise<AccountProfileSummary>;
  updateAccountProfile(params: {
    anonId: string;
    userId?: string | null;
    displayName: string;
    bio: string;
  }): Promise<{ displayName: string; bio: string }>;
  getLeaderboard(params: {
    setId: number;
    locale: Locale;
    anonId?: string | null;
    limit?: number;
  }): Promise<LeaderboardResponse>;
  createRoom(params: {
    setId: number;
    caseNumber: number;
    locale: Locale;
    hostAnonId: string;
    displayName?: string;
    avatarUrl?: string | null;
  }): Promise<RoomState>;
  joinRoom(params: {
    code: string;
    anonId: string;
    displayName?: string;
    avatarUrl?: string | null;
  }): Promise<RoomState | null>;
  setRoomReady(params: {
    code: string;
    anonId: string;
    isReady: boolean;
  }): Promise<RoomState | null>;
  startRoom(params: {
    code: string;
    hostAnonId: string;
  }): Promise<RoomState | null>;
  getRoomState(code: string): Promise<RoomState | null>;
}

export interface LeaderboardEntry {
  rank: number;
  anonId: string;
  displayName: string;
  avatarUrl: string | null;
  totalGrace: number;
  threatLevel: number;
  maxStreak: number;
  gamesCompleted?: number;
  isCurrentUser: boolean;
}

export interface LeaderboardResponse {
  daily: LeaderboardEntry[];
  allTime: LeaderboardEntry[];
  myDailyRank: number | null;
  myAllTimeRank: number | null;
}

export type RoomStatus = 'waiting' | 'started';

export interface RoomMemberState {
  anonId: string;
  displayName: string;
  avatarUrl: string | null;
  isHost: boolean;
  isReady: boolean;
  roundsCompleted: number;
  totalGrace: number;
  threatLevel: number;
  completed: boolean;
}

export interface RoomState {
  code: string;
  setId: number;
  caseNumber: number;
  locale: Locale;
  hostAnonId: string;
  status: RoomStatus;
  startedAt: string | null;
  createdAt: string;
  members: RoomMemberState[];
}

export interface AccountProfileSummary {
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  gamesStarted: number;
  gamesCompleted: number;
  totalGrace: number;
  bestGrace: number;
  avgSin: number;
}

export interface GlobalDailyStats {
  completedCount: number;
  avgGrace: number;
  avgSin: number;
  topGrace: number;
}

export type FunnelEventName = 'share_copied' | 'duel_copied' | 'duel_opened';

/**
 * Redis-ready hot counter interface so high-concurrency bursts at 00:00 UTC
 * can increment counters in Redis and flush periodically to PostgreSQL.
 */
export interface CounterCacheAdapter {
  incrementQuestionAttempt(
    questionId: number,
    locale: Locale,
    answerId: number | null,
  ): Promise<void>;
  getWarmCounts(
    questionId: number,
    locale: Locale,
  ): Promise<{ totalAttempts: number; answerCounts: Map<number, number> } | null>;
}
