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
  bargainUsedRound?: number | null;
  appealUsedRound?: number | null;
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
  purityHalo?: boolean;
  redemptionBonus?: boolean;
  blitzBonus?: boolean;
  speedBonusPts?: number;
  speedBonusPct?: number;
  responseMs?: number | null;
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
  markInterceptUsed(sessionId: number, roundIndex: number): Promise<PlayerSession | null>;
  applyDevilsBargain(params: {
    sessionId: number;
    roundIndex: number;
    kind: 'replay' | 'sight5';
  }): Promise<PlayerSession | null>;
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
  getScheduleBufferMeta(todayUtc: string): Promise<{
    futureSetsCount: number;
    nextCaseNumber: number;
    nextDateUtc: string;
    recentThemes: string[];
  }>;
  createGeneratedDailySet(input: GeneratedDailySetInput): Promise<DailySet>;
  getTopUnmatchedInputs(limit?: number, minHits?: number): Promise<UnmatchedInputRecord[]>;
  applyCurationActions(actions: CurationAction[]): Promise<{
    synonymsAdded: number;
    answersCreated: number;
    rejected: number;
  }>;
  getAppSetting(key: string): Promise<string | null>;
  setAppSetting(key: string, value: string): Promise<void>;

  // Ghost Duel (Async PvP)
  createGhostDuel(params: {
    sessionId: number;
    creatorName: string;
  }): Promise<GhostDuelRecord | null>;
  getGhostDuel(id: string): Promise<GhostDuelRecord | null>;

  // Streamer vs Chat mode
  createStreamerRoom(params: {
    setId: number;
    caseNumber: number;
    locale: Locale;
    hostAnonId: string;
    displayName?: string;
    avatarUrl?: string | null;
  }): Promise<RoomState>;
  setStreamerRoundPhase(params: {
    code: string;
    hostAnonId: string;
    roundIndex: number;
    phase: StreamerRoundPhase;
    deadlineAt?: string | null;
    streamerInput?: string | null;
    streamerCanonicalId?: number | null;
    streamerCanonicalLabel?: string | null;
    streamerWon?: boolean | null;
  }): Promise<RoomState | null>;
  submitStreamerChatVote(params: {
    code: string;
    roundIndex: number;
    anonId: string;
    displayName?: string;
    rawInput: string;
    canonicalAnswerId: number | null;
    canonicalLabel: string;
  }): Promise<RoomState | null>;

  // Live Crowd Titles (Prophet & Secret Keeper)
  evaluateAndAwardTitles(anonId: string): Promise<{
    newlyAwarded: EarnedTitleRecord[];
    allTitles: EarnedTitleRecord[];
  }>;
  getEarnedTitles(anonId: string): Promise<EarnedTitleRecord[]>;

  // AI Judge Appeal & Caching
  applyAppealVerdict(params: {
    sessionId: number;
    roundIndex: number;
    locale: Locale;
    granted: boolean;
    matchedCanonicalId: number | null;
    newCanonicalEn?: string;
    newCanonicalRu?: string;
    rawInput: string;
    bonusGrace: number;
    extraSin: number;
  }): Promise<{ session: PlayerSession; submission: RoundSubmission } | null>;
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
export type RoomMode = 'standard' | 'streamer';
export type StreamerRoundPhase = 'waiting' | 'collecting' | 'streamer_turn' | 'revealed';

export interface StreamerChatTrap {
  canonicalAnswerId: number | null;
  label: string;
  count: number;
  share: number;
}

export interface StreamerVerdict {
  roundIndex: number;
  streamerInput: string;
  canonicalLabel: string | null;
  hitTrap: boolean;
  valid: boolean;
  streamerWon: boolean;
}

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
  mode?: RoomMode;
  currentRound?: number;
  roundPhase?: StreamerRoundPhase;
  roundDeadlineAt?: string | null;
  streamerChatTraps?: StreamerChatTrap[];
  streamerTotalChatVotes?: number;
  streamerVerdict?: StreamerVerdict | null;
  startedAt: string | null;
  createdAt: string;
  members: RoomMemberState[];
}

export interface GhostRoundSnapshot {
  roundIndex: number;
  soulPosPct: number;
  tier: ClearanceTier;
  graceAfter: number;
  threatAfter: number;
  overdriveUsed: boolean;
  wordLabel: string | null;
}

export interface GhostDuelRecord {
  id: string;
  setId: number;
  caseNumber: number;
  locale: Locale;
  creatorName: string;
  totalGrace: number;
  threatLevel: number;
  agentRank: AgentRank;
  rounds: GhostRoundSnapshot[];
  createdAt: string;
}

export type SpecialTitleId = 'prophet' | 'secret_keeper';

export interface EarnedTitleRecord {
  id: number;
  anonId: string;
  titleId: SpecialTitleId;
  caseNumber: number;
  roundIndex: number;
  wordLabel: string;
  initialPopularity: number;
  settledPopularity: number;
  createdAt: string;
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

export interface CommunityAnswerHighlight {
  label: string;
  count: number;
  prompt: string;
}

export interface CommunityInsights {
  totalSoulsJudged: number;
  totalAnswersSubmitted: number;
  seraphRatePct: number;
  burnedRatePct: number;
  maxStreakRecord: number;
  mostPopularTrap: CommunityAnswerHighlight | null;
  rarestGem: CommunityAnswerHighlight | null;
}

export interface GlobalDailyStats {
  completedCount: number;
  avgGrace: number;
  avgSin: number;
  topGrace: number;
  community?: CommunityInsights;
}

export type FunnelEventName = 'share_copied' | 'duel_copied' | 'duel_opened';

export interface GeneratedCanonicalAnswerInput {
  canonicalEn: string;
  canonicalRu: string;
  synonymsEn: string[];
  synonymsRu: string[];
  priorEn: number;
  priorRu: number;
}

export interface GeneratedQuestionInput {
  roundIndex: number;
  promptEn: string;
  promptRu: string;
  hintEn: string;
  hintRu: string;
  categoryType: string;
  answers: GeneratedCanonicalAnswerInput[];
}

export interface GeneratedDailySetInput {
  caseNumber: number;
  dateUtc: string;
  themeEn: string;
  themeRu: string;
  questions: GeneratedQuestionInput[];
}

export interface UnmatchedInputRecord {
  id: number;
  questionId: number;
  lang: Locale;
  normalizedInput: string;
  rawSample: string;
  hitCount: number;
  promptEn: string;
  promptRu: string;
  existingCanonicals: Array<{
    id: number;
    canonicalEn: string;
    canonicalRu: string;
  }>;
}

export type CurationAction =
  | {
      type: 'add_synonym';
      unmatchedId: number;
      questionId: number;
      lang: Locale;
      canonicalAnswerId: number;
      synonym: string;
    }
  | {
      type: 'create_answer';
      unmatchedId: number;
      questionId: number;
      canonicalEn: string;
      canonicalRu: string;
      synonymsEn: string[];
      synonymsRu: string[];
      priorEn: number;
      priorRu: number;
    }
  | {
      type: 'reject';
      unmatchedId: number;
    };
