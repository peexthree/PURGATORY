import { Pool } from 'pg';
import { BASE_RELEASE_DATE_UTC, SEED_DAILY_CASES, addUtcDays } from './seed-data';
import {
  computeEffectivePopularity,
  computeSoulPosPct,
  getAgentRank,
} from '../lib/engine';
import type {
  CanonicalAnswer,
  ClearanceTier,
  DailySet,
  EarnedTitleRecord,
  FunnelEventName,
  GameRepository,
  GhostDuelRecord,
  GhostRoundSnapshot,
  GlobalDailyStats,
  Locale,
  PlayerSession,
  Question,
  RoomState,
  RoundSubmission,
  StreamerRoundPhase,
} from './types';

function normalCdf(x: number, mean: number, stdDev: number): number {
  const z = (x - mean) / (stdDev * Math.SQRT2);
  const sign = z < 0 ? -1 : 1;
  const az = Math.abs(z);
  const t = 1 / (1 + 0.3275911 * az);
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) *
      t +
      0.254829592) *
      t *
      Math.exp(-az * az);
  return 0.5 * (1 + sign * y);
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS daily_sets (
  id SERIAL PRIMARY KEY,
  case_number INTEGER NOT NULL UNIQUE,
  date_utc TEXT NOT NULL UNIQUE,
  theme_en TEXT NOT NULL,
  theme_ru TEXT NOT NULL,
  published BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS questions (
  id SERIAL PRIMARY KEY,
  set_id INTEGER NOT NULL REFERENCES daily_sets(id) ON DELETE CASCADE,
  round_index INTEGER NOT NULL CHECK (round_index BETWEEN 1 AND 7),
  prompt_en TEXT NOT NULL,
  prompt_ru TEXT NOT NULL,
  hint_en TEXT NOT NULL DEFAULT '',
  hint_ru TEXT NOT NULL DEFAULT '',
  category_type TEXT NOT NULL,
  total_attempts_en INTEGER NOT NULL DEFAULT 0,
  total_attempts_ru INTEGER NOT NULL DEFAULT 0,
  UNIQUE (set_id, round_index)
);

CREATE TABLE IF NOT EXISTS canonical_answers (
  id SERIAL PRIMARY KEY,
  question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  canonical_en TEXT NOT NULL,
  canonical_ru TEXT NOT NULL,
  synonyms_en JSONB NOT NULL DEFAULT '[]'::jsonb,
  synonyms_ru JSONB NOT NULL DEFAULT '[]'::jsonb,
  prior_en DOUBLE PRECISION NOT NULL,
  prior_ru DOUBLE PRECISION NOT NULL,
  count_en INTEGER NOT NULL DEFAULT 0,
  count_ru INTEGER NOT NULL DEFAULT 0,
  UNIQUE (question_id, canonical_en)
);

CREATE INDEX IF NOT EXISTS idx_canonical_answers_question ON canonical_answers(question_id);

CREATE TABLE IF NOT EXISTS player_sessions (
  id SERIAL PRIMARY KEY,
  anon_id TEXT NOT NULL,
  set_id INTEGER NOT NULL REFERENCES daily_sets(id) ON DELETE CASCADE,
  locale TEXT NOT NULL CHECK (locale IN ('en', 'ru')),
  total_stealth INTEGER NOT NULL DEFAULT 0,
  threat_level INTEGER NOT NULL DEFAULT 0,
  streak_count INTEGER NOT NULL DEFAULT 0,
  max_streak INTEGER NOT NULL DEFAULT 0,
  overdrive_used_round INTEGER NULL,
  intercept_used_round INTEGER NULL,
  bargain_used_round INTEGER NULL,
  appeal_used_round INTEGER NULL,
  completed_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (anon_id, set_id, locale)
);

CREATE INDEX IF NOT EXISTS idx_sessions_leaderboard
  ON player_sessions(set_id, locale, total_stealth);

CREATE TABLE IF NOT EXISTS round_submissions (
  id SERIAL PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES player_sessions(id) ON DELETE CASCADE,
  question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  round_index INTEGER NOT NULL,
  canonical_answer_id INTEGER NULL REFERENCES canonical_answers(id),
  canonical_label TEXT NULL,
  raw_input TEXT NOT NULL,
  effective_popularity DOUBLE PRECISION NULL,
  base_stealth INTEGER NOT NULL,
  final_stealth INTEGER NOT NULL,
  threat_delta INTEGER NOT NULL,
  overdrive_used BOOLEAN NOT NULL DEFAULT FALSE,
  tier TEXT NOT NULL,
  streak_after INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (session_id, round_index)
);

CREATE TABLE IF NOT EXISTS unmatched_inputs (
  id SERIAL PRIMARY KEY,
  question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  lang TEXT NOT NULL CHECK (lang IN ('en', 'ru')),
  normalized_input TEXT NOT NULL,
  raw_sample TEXT NOT NULL,
  hit_count INTEGER NOT NULL DEFAULT 1,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (question_id, lang, normalized_input)
);

CREATE TABLE IF NOT EXISTS round_fuzzy_attempts (
  session_id INTEGER NOT NULL REFERENCES player_sessions(id) ON DELETE CASCADE,
  round_index INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (session_id, round_index)
);

CREATE TABLE IF NOT EXISTS funnel_events (
  id SERIAL PRIMARY KEY,
  event_name TEXT NOT NULL,
  case_number INTEGER NOT NULL,
  locale TEXT NOT NULL CHECK (locale IN ('en', 'ru')),
  anon_id TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_funnel_events_name
  ON funnel_events(event_name, case_number);

CREATE TABLE IF NOT EXISTS user_profiles (
  user_id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  avatar_url TEXT NULL,
  bio TEXT NOT NULL DEFAULT '',
  linked_anon_id TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS bio TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS rooms (
  code TEXT PRIMARY KEY,
  set_id INTEGER NOT NULL REFERENCES daily_sets(id) ON DELETE CASCADE,
  case_number INTEGER NOT NULL,
  locale TEXT NOT NULL CHECK (locale IN ('en', 'ru')),
  host_anon_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'started')),
  started_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS room_members (
  room_code TEXT NOT NULL REFERENCES rooms(code) ON DELETE CASCADE,
  anon_id TEXT NOT NULL,
  display_name TEXT NOT NULL DEFAULT '',
  avatar_url TEXT NULL,
  is_ready BOOLEAN NOT NULL DEFAULT FALSE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (room_code, anon_id)
);

ALTER TABLE player_sessions ADD COLUMN IF NOT EXISTS appeal_used_round INTEGER NULL;
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS mode TEXT NOT NULL DEFAULT 'standard';
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS current_round INTEGER NOT NULL DEFAULT 0;
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS round_phase TEXT NOT NULL DEFAULT 'waiting';
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS round_deadline_at TIMESTAMPTZ NULL;
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS streamer_verdict_json TEXT NULL;

CREATE TABLE IF NOT EXISTS ghost_duels (
  id TEXT PRIMARY KEY,
  set_id INTEGER NOT NULL REFERENCES daily_sets(id) ON DELETE CASCADE,
  case_number INTEGER NOT NULL,
  locale TEXT NOT NULL CHECK (locale IN ('en', 'ru')),
  creator_name TEXT NOT NULL,
  total_grace INTEGER NOT NULL,
  threat_level INTEGER NOT NULL,
  agent_rank TEXT NOT NULL,
  rounds_json TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS streamer_chat_answers (
  id SERIAL PRIMARY KEY,
  room_code TEXT NOT NULL REFERENCES rooms(code) ON DELETE CASCADE,
  round_index INTEGER NOT NULL,
  anon_id TEXT NOT NULL,
  display_name TEXT NOT NULL DEFAULT '',
  raw_input TEXT NOT NULL,
  canonical_answer_id INTEGER NULL,
  canonical_label TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (room_code, round_index, anon_id)
);

CREATE TABLE IF NOT EXISTS earned_titles (
  id SERIAL PRIMARY KEY,
  anon_id TEXT NOT NULL,
  title_id TEXT NOT NULL CHECK (title_id IN ('prophet', 'secret_keeper')),
  case_number INTEGER NOT NULL,
  round_index INTEGER NOT NULL,
  word_label TEXT NOT NULL,
  initial_popularity DOUBLE PRECISION NOT NULL,
  settled_popularity DOUBLE PRECISION NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (anon_id, title_id, case_number, round_index)
);
`;

export class PostgresGameRepository implements GameRepository {
  private pool: Pool;
  private initPromise: Promise<void> | null = null;

  constructor(connectionString: string) {
    const isLocal =
      connectionString.includes('localhost') || connectionString.includes('127.0.0.1');
    this.pool = new Pool({
      connectionString,
      max: 5,
      ssl: isLocal ? undefined : { rejectUnauthorized: false },
    });
  }

  async close(): Promise<void> {
    await this.pool.end();
  }

  async ensureInitialized(): Promise<void> {
    if (!this.initPromise) {
      this.initPromise = this.initializeAndSeed().catch((err) => {
        this.initPromise = null;
        throw err;
      });
    }
    return this.initPromise;
  }

  private async initializeAndSeed(): Promise<void> {
    await this.pool.query(SCHEMA_SQL);
    const { rows } = await this.pool.query<{ cnt: string }>(
      'SELECT COUNT(*)::text AS cnt FROM daily_sets',
    );
    const count = Number(rows[0]?.cnt ?? 0);
    if (count < SEED_DAILY_CASES.length) {
      await this.seedDatabase();
    }
  }

  async seedDatabase(): Promise<{ insertedCases: number; insertedAnswers: number }> {
    const client = await this.pool.connect();
    let insertedCases = 0;
    let insertedAnswers = 0;

    try {
      await client.query('BEGIN');

      for (const dailyCase of SEED_DAILY_CASES) {
        const dateUtc = addUtcDays(BASE_RELEASE_DATE_UTC, dailyCase.dayOffset);
        const setInsert = await client.query<{ id: number }>(
          `INSERT INTO daily_sets (case_number, date_utc, theme_en, theme_ru, published)
           VALUES ($1, $2, $3, $4, TRUE)
           ON CONFLICT (case_number) DO NOTHING
           RETURNING id`,
          [dailyCase.caseNumber, dateUtc, dailyCase.themeEn, dailyCase.themeRu],
        );

        let setId: number;
        if (setInsert.rows[0]) {
          insertedCases += 1;
          setId = setInsert.rows[0].id;
        } else {
          const existingSet = await client.query<{ id: number }>(
            'SELECT id FROM daily_sets WHERE case_number = $1',
            [dailyCase.caseNumber],
          );
          setId = existingSet.rows[0].id;
        }

        for (const q of dailyCase.questions) {
          const qInsert = await client.query<{ id: number }>(
            `INSERT INTO questions (set_id, round_index, prompt_en, prompt_ru, hint_en, hint_ru, category_type)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             ON CONFLICT (set_id, round_index) DO NOTHING
             RETURNING id`,
            [setId, q.roundIndex, q.promptEn, q.promptRu, q.hintEn, q.hintRu, q.categoryType],
          );

          let questionId: number;
          if (qInsert.rows[0]) {
            questionId = qInsert.rows[0].id;
          } else {
            const existingQ = await client.query<{ id: number }>(
              'SELECT id FROM questions WHERE set_id = $1 AND round_index = $2',
              [setId, q.roundIndex],
            );
            questionId = existingQ.rows[0].id;
          }

          if (q.answers.length > 0) {
            const cEns: string[] = [];
            const cRus: string[] = [];
            const sEns: string[] = [];
            const sRus: string[] = [];
            const pEns: number[] = [];
            const pRus: number[] = [];

            for (const [cEn, cRu, sEn, sRu, pEn, pRu] of q.answers) {
              cEns.push(cEn);
              cRus.push(cRu);
              sEns.push(JSON.stringify(sEn));
              sRus.push(JSON.stringify(sRu));
              pEns.push(pEn);
              pRus.push(pRu);
            }

            const ansRes = await client.query(
              `INSERT INTO canonical_answers (
                question_id, canonical_en, canonical_ru, synonyms_en, synonyms_ru, prior_en, prior_ru
               )
               SELECT $1, u.c_en, u.c_ru, u.s_en::jsonb, u.s_ru::jsonb, u.p_en, u.p_ru
               FROM UNNEST($2::text[], $3::text[], $4::text[], $5::text[], $6::float8[], $7::float8[])
                 AS u(c_en, c_ru, s_en, s_ru, p_en, p_ru)
               ON CONFLICT (question_id, canonical_en) DO NOTHING`,
              [questionId, cEns, cRus, sEns, sRus, pEns, pRus],
            );
            insertedAnswers += ansRes.rowCount ?? 0;
          }
        }
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    return { insertedCases, insertedAnswers };
  }

  private mapDailySet(row: Record<string, unknown>): DailySet {
    return {
      id: Number(row.id),
      caseNumber: Number(row.case_number),
      dateUtc: String(row.date_utc),
      themeEn: String(row.theme_en),
      themeRu: String(row.theme_ru),
      published: Boolean(row.published),
    };
  }

  private mapQuestion(row: Record<string, unknown>): Question {
    return {
      id: Number(row.id),
      setId: Number(row.set_id),
      roundIndex: Number(row.round_index),
      promptEn: String(row.prompt_en),
      promptRu: String(row.prompt_ru),
      hintEn: String(row.hint_en ?? ''),
      hintRu: String(row.hint_ru ?? ''),
      categoryType: String(row.category_type),
      totalAttemptsEn: Number(row.total_attempts_en),
      totalAttemptsRu: Number(row.total_attempts_ru),
    };
  }

  private mapSession(row: Record<string, unknown>): PlayerSession {
    return {
      id: Number(row.id),
      anonId: String(row.anon_id),
      setId: Number(row.set_id),
      locale: String(row.locale) as Locale,
      totalStealth: Number(row.total_stealth),
      threatLevel: Number(row.threat_level),
      streakCount: Number(row.streak_count),
      maxStreak: Number(row.max_streak),
      overdriveUsedRound:
        row.overdrive_used_round !== null && row.overdrive_used_round !== undefined
          ? Number(row.overdrive_used_round)
          : null,
      interceptUsedRound:
        row.intercept_used_round !== null && row.intercept_used_round !== undefined
          ? Number(row.intercept_used_round)
          : null,
      bargainUsedRound:
        row.bargain_used_round !== null && row.bargain_used_round !== undefined
          ? Number(row.bargain_used_round)
          : null,
      appealUsedRound:
        row.appeal_used_round !== null && row.appeal_used_round !== undefined
          ? Number(row.appeal_used_round)
          : null,
      completedAt: row.completed_at ? String(row.completed_at) : null,
      createdAt: String(row.created_at),
    };
  }

  private mapSubmission(row: Record<string, unknown>): RoundSubmission {
    return {
      id: Number(row.id),
      sessionId: Number(row.session_id),
      questionId: Number(row.question_id),
      roundIndex: Number(row.round_index),
      canonicalAnswerId:
        row.canonical_answer_id !== null && row.canonical_answer_id !== undefined
          ? Number(row.canonical_answer_id)
          : null,
      canonicalLabel: row.canonical_label ? String(row.canonical_label) : null,
      rawInput: String(row.raw_input),
      effectivePopularity:
        row.effective_popularity !== null && row.effective_popularity !== undefined
          ? Number(row.effective_popularity)
          : null,
      baseStealth: Number(row.base_stealth),
      finalStealth: Number(row.final_stealth),
      threatDelta: Number(row.threat_delta),
      overdriveUsed: Boolean(row.overdrive_used),
      tier: String(row.tier) as ClearanceTier,
      streakAfter: Number(row.streak_after),
      createdAt: String(row.created_at),
    };
  }

  async getDailySetForDate(dateUtc: string): Promise<DailySet | null> {
    await this.ensureInitialized();
    const exact = await this.pool.query(
      'SELECT * FROM daily_sets WHERE date_utc = $1 AND published = TRUE',
      [dateUtc],
    );
    if (exact.rows[0]) return this.mapDailySet(exact.rows[0]);

    const all = await this.pool.query(
      'SELECT * FROM daily_sets WHERE published = TRUE ORDER BY case_number ASC',
    );
    if (all.rows.length === 0) return null;
    const baseMs = Date.parse(BASE_RELEASE_DATE_UTC);
    const targetMs = Date.parse(dateUtc);
    const dayDiff = Math.round((targetMs - baseMs) / 86_400_000);
    const idx = ((dayDiff % all.rows.length) + all.rows.length) % all.rows.length;
    return this.mapDailySet(all.rows[idx]);
  }

  async getAllPublishedSets(): Promise<DailySet[]> {
    await this.ensureInitialized();
    const res = await this.pool.query(
      'SELECT * FROM daily_sets WHERE published = TRUE ORDER BY case_number ASC',
    );
    return res.rows.map((r) => this.mapDailySet(r));
  }

  async getQuestionsBySetId(setId: number): Promise<Question[]> {
    await this.ensureInitialized();
    const res = await this.pool.query(
      'SELECT * FROM questions WHERE set_id = $1 ORDER BY round_index ASC',
      [setId],
    );
    return res.rows.map((r) => this.mapQuestion(r));
  }

  async getQuestionByRound(setId: number, roundIndex: number): Promise<Question | null> {
    await this.ensureInitialized();
    const res = await this.pool.query(
      'SELECT * FROM questions WHERE set_id = $1 AND round_index = $2',
      [setId, roundIndex],
    );
    return res.rows[0] ? this.mapQuestion(res.rows[0]) : null;
  }

  async getCanonicalAnswers(questionId: number): Promise<CanonicalAnswer[]> {
    await this.ensureInitialized();
    const res = await this.pool.query(
      'SELECT * FROM canonical_answers WHERE question_id = $1 ORDER BY id ASC',
      [questionId],
    );
    return res.rows.map((row) => ({
      id: Number(row.id),
      questionId: Number(row.question_id),
      canonicalEn: String(row.canonical_en),
      canonicalRu: String(row.canonical_ru),
      synonymsEn: Array.isArray(row.synonyms_en) ? (row.synonyms_en as string[]) : [],
      synonymsRu: Array.isArray(row.synonyms_ru) ? (row.synonyms_ru as string[]) : [],
      priorEn: Number(row.prior_en),
      priorRu: Number(row.prior_ru),
      countEn: Number(row.count_en),
      countRu: Number(row.count_ru),
    }));
  }

  async getOrCreateSession(
    anonId: string,
    setId: number,
    locale: Locale,
  ): Promise<PlayerSession> {
    await this.ensureInitialized();
    const existing = await this.pool.query(
      'SELECT * FROM player_sessions WHERE anon_id = $1 AND set_id = $2 AND locale = $3',
      [anonId, setId, locale],
    );
    if (existing.rows[0]) return this.mapSession(existing.rows[0]);

    const inserted = await this.pool.query(
      `INSERT INTO player_sessions (anon_id, set_id, locale)
       VALUES ($1, $2, $3)
       ON CONFLICT (anon_id, set_id, locale) DO UPDATE SET anon_id = EXCLUDED.anon_id
       RETURNING *`,
      [anonId, setId, locale],
    );
    return this.mapSession(inserted.rows[0]);
  }

  async getSessionById(sessionId: number): Promise<PlayerSession | null> {
    await this.ensureInitialized();
    const res = await this.pool.query('SELECT * FROM player_sessions WHERE id = $1', [
      sessionId,
    ]);
    return res.rows[0] ? this.mapSession(res.rows[0]) : null;
  }

  async getSessionSubmissions(sessionId: number): Promise<RoundSubmission[]> {
    await this.ensureInitialized();
    const res = await this.pool.query(
      'SELECT * FROM round_submissions WHERE session_id = $1 ORDER BY round_index ASC',
      [sessionId],
    );
    return res.rows.map((r) => this.mapSubmission(r));
  }

  async markInterceptUsed(sessionId: number, roundIndex: number): Promise<PlayerSession | null> {
    await this.ensureInitialized();
    const res = await this.pool.query(
      `UPDATE player_sessions
       SET intercept_used_round = $1
       WHERE id = $2 AND intercept_used_round IS NULL
       RETURNING *`,
      [roundIndex, sessionId],
    );
    return res.rows[0] ? this.mapSession(res.rows[0]) : null;
  }

  async applyDevilsBargain(params: {
    sessionId: number;
    roundIndex: number;
    kind: 'replay' | 'sight5';
  }): Promise<PlayerSession | null> {
    await this.ensureInitialized();
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const sRes = await client.query(
        'SELECT * FROM player_sessions WHERE id = $1 FOR UPDATE',
        [params.sessionId],
      );
      const sessionRow = sRes.rows[0] as Record<string, unknown> | undefined;
      if (!sessionRow || sessionRow.bargain_used_round !== null) {
        await client.query('ROLLBACK');
        return null;
      }

      if (params.kind === 'sight5') {
        const nextThreat = Math.min(100, Number(sessionRow.threat_level) + 15);
        const upd = await client.query(
          'UPDATE player_sessions SET bargain_used_round = $1, threat_level = $2 WHERE id = $3 RETURNING *',
          [params.roundIndex, nextThreat, params.sessionId],
        );
        await client.query('COMMIT');
        return this.mapSession(upd.rows[0]);
      }

      const subRes = await client.query(
        'SELECT * FROM round_submissions WHERE session_id = $1 AND round_index = $2',
        [params.sessionId, params.roundIndex],
      );
      const subRow = subRes.rows[0] as Record<string, unknown> | undefined;
      if (!subRow) {
        await client.query('ROLLBACK');
        return null;
      }

      let restoredStreak = 0;
      if (params.roundIndex > 1) {
        const prevRes = await client.query(
          'SELECT streak_after FROM round_submissions WHERE session_id = $1 AND round_index = $2',
          [params.sessionId, params.roundIndex - 1],
        );
        if (prevRes.rows[0]) {
          restoredStreak = Number(prevRes.rows[0].streak_after);
        }
      }

      await client.query(
        'DELETE FROM round_submissions WHERE session_id = $1 AND round_index = $2',
        [params.sessionId, params.roundIndex],
      );

      const nextStealth = Math.max(
        0,
        Number(sessionRow.total_stealth) - Number(subRow.final_stealth),
      );
      const nextThreat = Math.max(
        0,
        Math.min(
          100,
          Number(sessionRow.threat_level) - Number(subRow.threat_delta) + 18,
        ),
      );

      const upd = await client.query(
        `UPDATE player_sessions
         SET bargain_used_round = $1,
             total_stealth = $2,
             threat_level = $3,
             streak_count = $4,
             completed_at = NULL
         WHERE id = $5
         RETURNING *`,
        [
          params.roundIndex,
          nextStealth,
          nextThreat,
          restoredStreak,
          params.sessionId,
        ],
      );
      await client.query('COMMIT');
      return this.mapSession(upd.rows[0]);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async getFuzzyPromptCount(sessionId: number, roundIndex: number): Promise<number> {
    await this.ensureInitialized();
    const res = await this.pool.query<{ attempts: number }>(
      'SELECT attempts FROM round_fuzzy_attempts WHERE session_id = $1 AND round_index = $2',
      [sessionId, roundIndex],
    );
    return res.rows[0] ? Number(res.rows[0].attempts) : 0;
  }

  async incrementFuzzyPromptCount(
    sessionId: number,
    roundIndex: number,
  ): Promise<number> {
    await this.ensureInitialized();
    const res = await this.pool.query<{ attempts: number }>(
      `INSERT INTO round_fuzzy_attempts (session_id, round_index, attempts)
       VALUES ($1, $2, 1)
       ON CONFLICT (session_id, round_index) DO UPDATE
         SET attempts = round_fuzzy_attempts.attempts + 1
       RETURNING attempts`,
      [sessionId, roundIndex],
    );
    return Number(res.rows[0]?.attempts ?? 1);
  }

  async recordUnmatchedInput(
    questionId: number,
    locale: Locale,
    normalizedInput: string,
    rawSample: string,
  ): Promise<void> {
    await this.ensureInitialized();
    const norm = normalizedInput.trim().slice(0, 120);
    if (!norm) return;
    const sample = rawSample.trim().slice(0, 120);

    await this.pool.query(
      `INSERT INTO unmatched_inputs (question_id, lang, normalized_input, raw_sample, hit_count, last_seen_at)
       VALUES ($1, $2, $3, $4, 1, NOW())
       ON CONFLICT (question_id, lang, normalized_input) DO UPDATE SET
         hit_count = unmatched_inputs.hit_count + 1,
         raw_sample = EXCLUDED.raw_sample,
         last_seen_at = NOW()`,
      [questionId, locale, norm, sample],
    );
  }

  async recordRoundSubmission(params: {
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
  }): Promise<{ session: PlayerSession; submission: RoundSubmission }> {
    await this.ensureInitialized();
    const client = await this.pool.connect();

    let sessionRow: Record<string, unknown>;
    let subRow: Record<string, unknown>;

    try {
      await client.query('BEGIN');

      const curRes = await client.query(
        'SELECT * FROM player_sessions WHERE id = $1 FOR UPDATE',
        [params.sessionId],
      );
      if (!curRes.rows[0]) {
        throw new Error(`Session ${params.sessionId} not found`);
      }
      const curSession = this.mapSession(curRes.rows[0]);

      const nextStealth = curSession.totalStealth + params.finalStealth;
      const nextThreat = Math.max(0, Math.min(100, curSession.threatLevel + params.threatDelta));
      const nextOverdriveRound = params.overdriveUsed
        ? params.roundIndex
        : curSession.overdriveUsedRound;

      const subRes = await client.query(
        `INSERT INTO round_submissions (
          session_id, question_id, round_index, canonical_answer_id, canonical_label,
          raw_input, effective_popularity, base_stealth, final_stealth, threat_delta,
          overdrive_used, tier, streak_after
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
        RETURNING *`,
        [
          params.sessionId,
          params.questionId,
          params.roundIndex,
          params.canonicalAnswerId,
          params.canonicalLabel,
          params.rawInput,
          params.effectivePopularity,
          params.baseStealth,
          params.finalStealth,
          params.threatDelta,
          params.overdriveUsed,
          params.tier,
          params.newStreak,
        ],
      );
      subRow = subRes.rows[0];

      const sessUpd = await client.query(
        `UPDATE player_sessions
         SET total_stealth = $1,
             threat_level = $2,
             streak_count = $3,
             max_streak = $4,
             overdrive_used_round = $5,
             completed_at = CASE WHEN $6 THEN NOW() ELSE completed_at END
         WHERE id = $7
         RETURNING *`,
        [
          nextStealth,
          nextThreat,
          params.newStreak,
          params.newMaxStreak,
          nextOverdriveRound,
          params.isFinalRound,
          params.sessionId,
        ],
      );
      sessionRow = sessUpd.rows[0];

      if (params.locale === 'ru') {
        await client.query(
          'UPDATE questions SET total_attempts_ru = total_attempts_ru + 1 WHERE id = $1',
          [params.questionId],
        );
        if (params.canonicalAnswerId !== null) {
          await client.query(
            'UPDATE canonical_answers SET count_ru = count_ru + 1 WHERE id = $1',
            [params.canonicalAnswerId],
          );
        }
      } else {
        await client.query(
          'UPDATE questions SET total_attempts_en = total_attempts_en + 1 WHERE id = $1',
          [params.questionId],
        );
        if (params.canonicalAnswerId !== null) {
          await client.query(
            'UPDATE canonical_answers SET count_en = count_en + 1 WHERE id = $1',
            [params.canonicalAnswerId],
          );
        }
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    return {
      session: this.mapSession(sessionRow),
      submission: this.mapSubmission(subRow),
    };
  }

  async getSessionPercentile(
    setId: number,
    locale: Locale,
    totalStealth: number,
  ): Promise<number> {
    await this.ensureInitialized();
    const res = await this.pool.query<{
      total_completed: string;
      beaten_or_equal: string | null;
    }>(
      `SELECT
        COUNT(*)::text AS total_completed,
        SUM(CASE WHEN total_stealth <= $1 THEN 1 ELSE 0 END)::text AS beaten_or_equal
       FROM player_sessions
       WHERE set_id = $2 AND locale = $3 AND completed_at IS NOT NULL`,
      [totalStealth, setId, locale],
    );

    const row = res.rows[0];
    const realTotal = Number(row?.total_completed ?? 0);
    const realBeaten = Number(row?.beaten_or_equal ?? 0);

    const VIRTUAL_RUNS = 40;
    const virtualShareBelow = normalCdf(totalStealth, 6400, 1450);
    const smoothedBeatenShare =
      (realBeaten + VIRTUAL_RUNS * virtualShareBelow) / (realTotal + VIRTUAL_RUNS);

    const topPercent = Math.round((1 - smoothedBeatenShare) * 100);
    return Math.max(1, Math.min(99, topPercent));
  }

  async recordFunnelEvent(
    eventName: FunnelEventName,
    caseNumber: number,
    locale: Locale,
    anonId?: string,
  ): Promise<void> {
    await this.ensureInitialized();
    await this.pool.query(
      `INSERT INTO funnel_events (event_name, case_number, locale, anon_id)
       VALUES ($1, $2, $3, $4)`,
      [eventName, caseNumber, locale, anonId ?? null],
    );
  }

  async getGlobalDailyStats(setId: number, locale: Locale): Promise<GlobalDailyStats> {
    await this.ensureInitialized();
    const res = await this.pool.query<{
      completed_count: string;
      avg_grace: string;
      avg_sin: string;
      top_grace: string;
    }>(
      `SELECT
        COUNT(*)::text AS completed_count,
        COALESCE(ROUND(AVG(total_stealth), 0), 0)::text AS avg_grace,
        COALESCE(ROUND(AVG(threat_level), 0), 0)::text AS avg_sin,
        COALESCE(MAX(total_stealth), 0)::text AS top_grace
       FROM player_sessions
       WHERE set_id = $1 AND locale = $2 AND completed_at IS NOT NULL`,
      [setId, locale],
    );

    const sessionAggRes = await this.pool.query<{
      total_souls: string;
      max_streak_record: string;
    }>(
      `SELECT
        COUNT(*)::text AS total_souls,
        COALESCE(MAX(max_streak), 0)::text AS max_streak_record
       FROM player_sessions
       WHERE locale = $1 AND completed_at IS NOT NULL`,
      [locale],
    );

    const subAggRes = await this.pool.query<{
      total_answers: string;
      ghost_count: string;
      burned_count: string;
    }>(
      `SELECT
        COUNT(*)::text AS total_answers,
        COALESCE(SUM(CASE WHEN rs.tier = 'GHOST' THEN 1 ELSE 0 END), 0)::text AS ghost_count,
        COALESCE(SUM(CASE WHEN rs.tier = 'BURNED' THEN 1 ELSE 0 END), 0)::text AS burned_count
       FROM round_submissions rs
       JOIN player_sessions ps ON ps.id = rs.session_id
       WHERE ps.locale = $1`,
      [locale],
    );

    const countCol = locale === 'ru' ? 'ca.count_ru' : 'ca.count_en';
    const labelCol = locale === 'ru' ? 'ca.canonical_ru' : 'ca.canonical_en';
    const promptCol = locale === 'ru' ? 'q.prompt_ru' : 'q.prompt_en';

    const trapRes = await this.pool.query<{ label: string; cnt: number; prompt: string }>(
      `SELECT ${labelCol} AS label, ${countCol} AS cnt, ${promptCol} AS prompt
       FROM canonical_answers ca
       JOIN questions q ON q.id = ca.question_id
       WHERE ${countCol} > 0
       ORDER BY ${countCol} DESC
       LIMIT 1`,
    );

    const gemRes = await this.pool.query<{ label: string; cnt: number; prompt: string }>(
      `SELECT ${labelCol} AS label, ${countCol} AS cnt, ${promptCol} AS prompt
       FROM canonical_answers ca
       JOIN questions q ON q.id = ca.question_id
       WHERE ${countCol} > 0
       ORDER BY ${countCol} ASC, ca.id DESC
       LIMIT 1`,
    );

    const row = res.rows[0];
    const sAgg = sessionAggRes.rows[0];
    const subAgg = subAggRes.rows[0];
    const totalAnswers = Number(subAgg?.total_answers ?? 0);
    const seraphRatePct =
      totalAnswers > 0
        ? Math.round((Number(subAgg?.ghost_count ?? 0) / totalAnswers) * 100)
        : 0;
    const burnedRatePct =
      totalAnswers > 0
        ? Math.round((Number(subAgg?.burned_count ?? 0) / totalAnswers) * 100)
        : 0;
    const trapRow = trapRes.rows[0];
    const gemRow = gemRes.rows[0];

    return {
      completedCount: Number(row?.completed_count ?? 0),
      avgGrace: Number(row?.avg_grace ?? 0),
      avgSin: Number(row?.avg_sin ?? 0),
      topGrace: Number(row?.top_grace ?? 0),
      community: {
        totalSoulsJudged: Number(sAgg?.total_souls ?? 0),
        totalAnswersSubmitted: totalAnswers,
        seraphRatePct,
        burnedRatePct,
        maxStreakRecord: Number(sAgg?.max_streak_record ?? 0),
        mostPopularTrap: trapRow
          ? { label: trapRow.label, count: Number(trapRow.cnt), prompt: trapRow.prompt }
          : null,
        rarestGem: gemRow
          ? { label: gemRow.label, count: Number(gemRow.cnt), prompt: gemRow.prompt }
          : null,
      },
    };
  }

  async syncUserProfile(params: {
    userId: string;
    displayName: string;
    avatarUrl: string | null;
    anonId: string;
  }): Promise<{ linkedAnonId: string }> {
    await this.ensureInitialized();
    const res = await this.pool.query<{ linked_anon_id: string }>(
      `INSERT INTO user_profiles (user_id, display_name, avatar_url, linked_anon_id, updated_at)
       VALUES ($1, $2, $3, $4, NOW())
       ON CONFLICT (user_id) DO UPDATE SET
         display_name = EXCLUDED.display_name,
         avatar_url = EXCLUDED.avatar_url,
         updated_at = NOW()
       RETURNING linked_anon_id`,
      [params.userId, params.displayName, params.avatarUrl, params.anonId],
    );
    return {
      linkedAnonId: res.rows[0]?.linked_anon_id ?? params.anonId,
    };
  }

  async getAccountProfile(params: {
    anonId: string;
    userId?: string | null;
  }) {
    await this.ensureInitialized();
    const profileKey = params.userId || `anon:${params.anonId}`;
    const profRes = await this.pool.query<{
      display_name: string;
      bio: string;
      avatar_url: string | null;
      linked_anon_id: string;
    }>(
      `SELECT display_name, bio, avatar_url, linked_anon_id
       FROM user_profiles
       WHERE user_id = $1`,
      [profileKey],
    );
    const prof = profRes.rows[0];
    const targetAnonId = prof?.linked_anon_id ?? params.anonId;

    const statsRes = await this.pool.query<{
      started: string;
      completed: string;
      total_grace: string;
      best_grace: string;
      avg_sin: string;
    }>(
      `SELECT
        COUNT(*)::text AS started,
        COALESCE(SUM(CASE WHEN completed_at IS NOT NULL THEN 1 ELSE 0 END), 0)::text AS completed,
        COALESCE(SUM(total_stealth), 0)::text AS total_grace,
        COALESCE(MAX(total_stealth), 0)::text AS best_grace,
        COALESCE(ROUND(AVG(CASE WHEN completed_at IS NOT NULL THEN threat_level END), 0), 0)::text AS avg_sin
       FROM player_sessions
       WHERE anon_id = $1`,
      [targetAnonId],
    );
    const st = statsRes.rows[0];

    return {
      displayName: prof?.display_name ?? '',
      bio: prof?.bio ?? '',
      avatarUrl: prof?.avatar_url ?? null,
      gamesStarted: Number(st?.started ?? 0),
      gamesCompleted: Number(st?.completed ?? 0),
      totalGrace: Number(st?.total_grace ?? 0),
      bestGrace: Number(st?.best_grace ?? 0),
      avgSin: Number(st?.avg_sin ?? 0),
    };
  }

  async updateAccountProfile(params: {
    anonId: string;
    userId?: string | null;
    displayName: string;
    bio: string;
  }) {
    await this.ensureInitialized();
    const profileKey = params.userId || `anon:${params.anonId}`;
    const cleanName = params.displayName.trim().slice(0, 40);
    const cleanBio = params.bio.trim().slice(0, 160);

    await this.pool.query(
      `INSERT INTO user_profiles (user_id, display_name, bio, linked_anon_id, updated_at)
       VALUES ($1, $2, $3, $4, NOW())
       ON CONFLICT (user_id) DO UPDATE SET
         display_name = EXCLUDED.display_name,
         bio = EXCLUDED.bio,
         updated_at = NOW()`,
      [profileKey, cleanName, cleanBio, params.anonId],
    );

    return { displayName: cleanName, bio: cleanBio };
  }

  async getLeaderboard(params: {
    setId: number;
    locale: Locale;
    anonId?: string | null;
    limit?: number;
  }) {
    await this.ensureInitialized();
    const limit = Math.min(Math.max(params.limit ?? 20, 1), 50);

    const dailyRes = await this.pool.query<{
      anon_id: string;
      total_stealth: string;
      threat_level: string;
      max_streak: string;
      display_name: string | null;
      avatar_url: string | null;
    }>(
      `SELECT
        ps.anon_id,
        ps.total_stealth::text,
        ps.threat_level::text,
        ps.max_streak::text,
        (
          SELECT up.display_name
          FROM user_profiles up
          WHERE up.linked_anon_id = ps.anon_id AND up.display_name <> ''
          ORDER BY up.updated_at DESC
          LIMIT 1
        ) AS display_name,
        (
          SELECT up.avatar_url
          FROM user_profiles up
          WHERE up.linked_anon_id = ps.anon_id AND up.avatar_url IS NOT NULL
          ORDER BY up.updated_at DESC
          LIMIT 1
        ) AS avatar_url
       FROM player_sessions ps
       WHERE ps.set_id = $1 AND ps.locale = $2 AND ps.completed_at IS NOT NULL
       ORDER BY ps.total_stealth DESC, ps.threat_level ASC, ps.completed_at ASC
       LIMIT $3`,
      [params.setId, params.locale, limit],
    );

    const allTimeRes = await this.pool.query<{
      anon_id: string;
      total_grace: string;
      avg_sin: string;
      best_streak: string;
      games_completed: string;
      display_name: string | null;
      avatar_url: string | null;
    }>(
      `SELECT
        ps.anon_id,
        SUM(ps.total_stealth)::text AS total_grace,
        ROUND(AVG(ps.threat_level), 0)::text AS avg_sin,
        MAX(ps.max_streak)::text AS best_streak,
        COUNT(*)::text AS games_completed,
        (
          SELECT up.display_name
          FROM user_profiles up
          WHERE up.linked_anon_id = ps.anon_id AND up.display_name <> ''
          ORDER BY up.updated_at DESC
          LIMIT 1
        ) AS display_name,
        (
          SELECT up.avatar_url
          FROM user_profiles up
          WHERE up.linked_anon_id = ps.anon_id AND up.avatar_url IS NOT NULL
          ORDER BY up.updated_at DESC
          LIMIT 1
        ) AS avatar_url
       FROM player_sessions ps
       WHERE ps.locale = $1 AND ps.completed_at IS NOT NULL
       GROUP BY ps.anon_id
       ORDER BY SUM(ps.total_stealth) DESC, ROUND(AVG(ps.threat_level), 0) ASC
       LIMIT $2`,
      [params.locale, limit],
    );

    const fallbackName = (anonId: string) =>
      `${params.locale === 'ru' ? 'Душа' : 'Soul'} #${anonId.slice(-4).toUpperCase()}`;

    const daily = dailyRes.rows.map((r, idx) => ({
      rank: idx + 1,
      anonId: r.anon_id,
      displayName: r.display_name?.trim() || fallbackName(r.anon_id),
      avatarUrl: r.avatar_url ?? null,
      totalGrace: Number(r.total_stealth),
      threatLevel: Number(r.threat_level),
      maxStreak: Number(r.max_streak),
      isCurrentUser: Boolean(params.anonId && r.anon_id === params.anonId),
    }));

    const allTime = allTimeRes.rows.map((r, idx) => ({
      rank: idx + 1,
      anonId: r.anon_id,
      displayName: r.display_name?.trim() || fallbackName(r.anon_id),
      avatarUrl: r.avatar_url ?? null,
      totalGrace: Number(r.total_grace),
      threatLevel: Number(r.avg_sin),
      maxStreak: Number(r.best_streak),
      gamesCompleted: Number(r.games_completed),
      isCurrentUser: Boolean(params.anonId && r.anon_id === params.anonId),
    }));

    let myDailyRank: number | null = null;
    let myAllTimeRank: number | null = null;
    if (params.anonId) {
      const myDaily = await this.pool.query<{ total_stealth: number }>(
        `SELECT total_stealth FROM player_sessions
         WHERE set_id = $1 AND locale = $2 AND anon_id = $3 AND completed_at IS NOT NULL`,
        [params.setId, params.locale, params.anonId],
      );
      if (myDaily.rows[0]) {
        const higher = await this.pool.query<{ cnt: string }>(
          `SELECT COUNT(*)::text AS cnt FROM player_sessions
           WHERE set_id = $1 AND locale = $2 AND completed_at IS NOT NULL AND total_stealth > $3`,
          [params.setId, params.locale, myDaily.rows[0].total_stealth],
        );
        myDailyRank = Number(higher.rows[0]?.cnt ?? 0) + 1;
      }

      const myTotal = await this.pool.query<{ total_grace: string | null }>(
        `SELECT SUM(total_stealth)::text AS total_grace FROM player_sessions
         WHERE locale = $1 AND anon_id = $2 AND completed_at IS NOT NULL`,
        [params.locale, params.anonId],
      );
      const myTotalGrace = myTotal.rows[0]?.total_grace;
      if (myTotalGrace !== null && myTotalGrace !== undefined) {
        const higherAll = await this.pool.query<{ cnt: string }>(
          `SELECT COUNT(*)::text AS cnt FROM (
             SELECT anon_id, SUM(total_stealth) AS total_grace
             FROM player_sessions
             WHERE locale = $1 AND completed_at IS NOT NULL
             GROUP BY anon_id
             HAVING SUM(total_stealth) > $2
           ) t`,
          [params.locale, Number(myTotalGrace)],
        );
        myAllTimeRank = Number(higherAll.rows[0]?.cnt ?? 0) + 1;
      }
    }

    return { daily, allTime, myDailyRank, myAllTimeRank };
  }

  private generateRoomCode(): string {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i += 1) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    return code;
  }

  async createRoom(params: {
    setId: number;
    caseNumber: number;
    locale: Locale;
    hostAnonId: string;
    displayName?: string;
    avatarUrl?: string | null;
  }) {
    await this.ensureInitialized();
    let code = this.generateRoomCode();
    for (let i = 0; i < 5; i += 1) {
      const exists = await this.pool.query('SELECT 1 FROM rooms WHERE code = $1', [code]);
      if (exists.rowCount === 0) break;
      code = this.generateRoomCode();
    }

    await this.pool.query(
      `INSERT INTO rooms (code, set_id, case_number, locale, host_anon_id, status)
       VALUES ($1, $2, $3, $4, $5, 'waiting')`,
      [code, params.setId, params.caseNumber, params.locale, params.hostAnonId],
    );

    await this.pool.query(
      `INSERT INTO room_members (room_code, anon_id, display_name, avatar_url, is_ready)
       VALUES ($1, $2, $3, $4, TRUE)
       ON CONFLICT (room_code, anon_id) DO UPDATE SET
         display_name = EXCLUDED.display_name,
         avatar_url = EXCLUDED.avatar_url,
         is_ready = TRUE`,
      [
        code,
        params.hostAnonId,
        (params.displayName ?? '').trim().slice(0, 40),
        params.avatarUrl ?? null,
      ],
    );

    const state = await this.getRoomState(code);
    if (!state) {
      throw new Error('Failed to create room');
    }
    return state;
  }

  async joinRoom(params: {
    code: string;
    anonId: string;
    displayName?: string;
    avatarUrl?: string | null;
  }) {
    await this.ensureInitialized();
    const cleanCode = params.code.trim().toUpperCase().slice(0, 12);
    const roomRes = await this.pool.query<{ code: string; host_anon_id: string }>(
      'SELECT code, host_anon_id FROM rooms WHERE code = $1',
      [cleanCode],
    );
    const room = roomRes.rows[0];
    if (!room) return null;

    const isHost = room.host_anon_id === params.anonId;
    await this.pool.query(
      `INSERT INTO room_members (room_code, anon_id, display_name, avatar_url, is_ready)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (room_code, anon_id) DO UPDATE SET
         display_name = CASE WHEN EXCLUDED.display_name <> '' THEN EXCLUDED.display_name ELSE room_members.display_name END,
         avatar_url = COALESCE(EXCLUDED.avatar_url, room_members.avatar_url)`,
      [
        cleanCode,
        params.anonId,
        (params.displayName ?? '').trim().slice(0, 40),
        params.avatarUrl ?? null,
        isHost,
      ],
    );

    return this.getRoomState(cleanCode);
  }

  async setRoomReady(params: { code: string; anonId: string; isReady: boolean }) {
    await this.ensureInitialized();
    const cleanCode = params.code.trim().toUpperCase().slice(0, 12);
    await this.pool.query(
      `UPDATE room_members SET is_ready = $1 WHERE room_code = $2 AND anon_id = $3`,
      [params.isReady, cleanCode, params.anonId],
    );
    return this.getRoomState(cleanCode);
  }

  async startRoom(params: { code: string; hostAnonId: string }) {
    await this.ensureInitialized();
    const cleanCode = params.code.trim().toUpperCase().slice(0, 12);
    await this.pool.query(
      `UPDATE rooms
       SET status = 'started', started_at = COALESCE(started_at, NOW())
       WHERE code = $1 AND host_anon_id = $2`,
      [cleanCode, params.hostAnonId],
    );
    return this.getRoomState(cleanCode);
  }

  async getRoomState(code: string) {
    await this.ensureInitialized();
    const cleanCode = code.trim().toUpperCase().slice(0, 12);
    const roomRes = await this.pool.query<{
      code: string;
      set_id: number;
      case_number: number;
      locale: Locale;
      host_anon_id: string;
      status: 'waiting' | 'started';
      mode: 'standard' | 'streamer';
      current_round: number;
      round_phase: StreamerRoundPhase;
      round_deadline_at: string | null;
      streamer_verdict_json: string | null;
      started_at: string | null;
      created_at: string;
    }>(
      `SELECT code, set_id, case_number, locale, host_anon_id, status, mode, current_round, round_phase, round_deadline_at::text, streamer_verdict_json, started_at::text, created_at::text
       FROM rooms WHERE code = $1`,
      [cleanCode],
    );
    const room = roomRes.rows[0];
    if (!room) return null;

    const membersRes = await this.pool.query<{
      anon_id: string;
      resolved_name: string;
      resolved_avatar: string | null;
      is_ready: boolean;
      total_grace: string;
      threat_level: string;
      completed: boolean;
      rounds_completed: string;
    }>(
      `SELECT
        rm.anon_id,
        rm.is_ready,
        COALESCE(
          NULLIF(rm.display_name, ''),
          (SELECT up.display_name FROM user_profiles up WHERE up.linked_anon_id = rm.anon_id AND up.display_name <> '' ORDER BY up.updated_at DESC LIMIT 1),
          ''
        ) AS resolved_name,
        COALESCE(
          rm.avatar_url,
          (SELECT up.avatar_url FROM user_profiles up WHERE up.linked_anon_id = rm.anon_id AND up.avatar_url IS NOT NULL ORDER BY up.updated_at DESC LIMIT 1)
        ) AS resolved_avatar,
        COALESCE(ps.total_stealth, 0)::text AS total_grace,
        COALESCE(ps.threat_level, 0)::text AS threat_level,
        (ps.completed_at IS NOT NULL) AS completed,
        COALESCE((SELECT COUNT(*) FROM round_submissions rs WHERE rs.session_id = ps.id), 0)::text AS rounds_completed
       FROM room_members rm
       LEFT JOIN player_sessions ps
         ON ps.anon_id = rm.anon_id AND ps.set_id = $1 AND ps.locale = $2
       WHERE rm.room_code = $3
       ORDER BY
         CASE WHEN rm.anon_id = $4 THEN 0 ELSE 1 END,
         COALESCE(ps.total_stealth, 0) DESC,
         rm.joined_at ASC`,
      [room.set_id, room.locale, room.code, room.host_anon_id],
    );

    const fallbackName = (anonId: string) =>
      `${room.locale === 'ru' ? 'Душа' : 'Soul'} #${anonId.slice(-4).toUpperCase()}`;

    let streamerChatTraps: RoomState['streamerChatTraps'];
    let streamerTotalChatVotes: number | undefined;
    if (room.mode === 'streamer' && room.current_round > 0) {
      const chatRes = await this.pool.query<{
        canonical_answer_id: number | null;
        canonical_label: string;
        cnt: string;
      }>(
        `SELECT canonical_answer_id, canonical_label, COUNT(*)::text AS cnt
         FROM streamer_chat_answers
         WHERE room_code = $1 AND round_index = $2
         GROUP BY canonical_answer_id, canonical_label
         ORDER BY COUNT(*) DESC`,
        [room.code, room.current_round],
      );
      const totalVotes = chatRes.rows.reduce((sum, v) => sum + Number(v.cnt), 0);
      streamerTotalChatVotes = totalVotes;
      streamerChatTraps = chatRes.rows.slice(0, 3).map((v) => ({
        canonicalAnswerId: v.canonical_answer_id,
        label: v.canonical_label,
        count: Number(v.cnt),
        share: totalVotes > 0 ? Number(v.cnt) / totalVotes : 0,
      }));
    }

    let streamerVerdict: RoomState['streamerVerdict'] = null;
    if (room.streamer_verdict_json) {
      try {
        streamerVerdict = JSON.parse(room.streamer_verdict_json);
      } catch {
        streamerVerdict = null;
      }
    }

    return {
      code: room.code,
      setId: Number(room.set_id),
      caseNumber: Number(room.case_number),
      locale: room.locale,
      hostAnonId: room.host_anon_id,
      status: room.status,
      mode: room.mode ?? 'standard',
      currentRound: Number(room.current_round ?? 0),
      roundPhase: room.round_phase ?? 'waiting',
      roundDeadlineAt: room.round_deadline_at ?? null,
      streamerChatTraps,
      streamerTotalChatVotes,
      streamerVerdict,
      startedAt: room.started_at,
      createdAt: room.created_at,
      members: membersRes.rows.map((r) => ({
        anonId: r.anon_id,
        displayName: r.resolved_name?.trim() || fallbackName(r.anon_id),
        avatarUrl: r.resolved_avatar ?? null,
        isHost: r.anon_id === room.host_anon_id,
        isReady: Boolean(r.is_ready),
        roundsCompleted: Number(r.rounds_completed ?? 0),
        totalGrace: Number(r.total_grace ?? 0),
        threatLevel: Number(r.threat_level ?? 0),
        completed: Boolean(r.completed),
      })),
    };
  }

  async getScheduleBufferMeta(todayUtc: string) {
    await this.ensureInitialized();
    const futureRes = await this.pool.query<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt FROM daily_sets WHERE date_utc >= $1`,
      [todayUtc],
    );
    const maxRes = await this.pool.query<{ max_case: number; max_date: string | null }>(
      `SELECT COALESCE(MAX(case_number), 0) AS max_case, MAX(date_utc) AS max_date FROM daily_sets`,
    );
    const recentRes = await this.pool.query<{ theme_en: string }>(
      `SELECT theme_en FROM daily_sets ORDER BY case_number DESC LIMIT 12`,
    );

    const maxRow = maxRes.rows[0];
    const baseDate =
      maxRow?.max_date && maxRow.max_date > todayUtc ? maxRow.max_date : todayUtc;
    const d = new Date(`${baseDate}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 1);
    const nextDateUtc = d.toISOString().slice(0, 10);

    return {
      futureSetsCount: Number(futureRes.rows[0]?.cnt ?? 0),
      nextCaseNumber: Number(maxRow?.max_case ?? 0) + 1,
      nextDateUtc,
      recentThemes: recentRes.rows.map((r) => r.theme_en),
    };
  }

  async createGeneratedDailySet(input: import('./types').GeneratedDailySetInput) {
    await this.ensureInitialized();
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const setRes = await client.query<{ id: number }>(
        `INSERT INTO daily_sets (case_number, date_utc, theme_en, theme_ru, published)
         VALUES ($1, $2, $3, $4, TRUE)
         RETURNING id`,
        [input.caseNumber, input.dateUtc, input.themeEn, input.themeRu],
      );
      const setId = Number(setRes.rows[0].id);

      for (const q of input.questions) {
        const qRes = await client.query<{ id: number }>(
          `INSERT INTO questions (set_id, round_index, prompt_en, prompt_ru, hint_en, hint_ru, category_type)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING id`,
          [setId, q.roundIndex, q.promptEn, q.promptRu, q.hintEn, q.hintRu, q.categoryType],
        );
        const questionId = Number(qRes.rows[0].id);
        for (const a of q.answers) {
          await client.query(
            `INSERT INTO canonical_answers
              (question_id, canonical_en, canonical_ru, synonyms_en, synonyms_ru, prior_en, prior_ru)
             VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6, $7)
             ON CONFLICT (question_id, canonical_en) DO NOTHING`,
            [
              questionId,
              a.canonicalEn,
              a.canonicalRu,
              JSON.stringify(a.synonymsEn),
              JSON.stringify(a.synonymsRu),
              a.priorEn,
              a.priorRu,
            ],
          );
        }
      }

      await client.query('COMMIT');
      return {
        id: setId,
        caseNumber: input.caseNumber,
        dateUtc: input.dateUtc,
        themeEn: input.themeEn,
        themeRu: input.themeRu,
        published: true,
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async getTopUnmatchedInputs(limit = 50, minHits = 2) {
    await this.ensureInitialized();
    const res = await this.pool.query<{
      id: number;
      question_id: number;
      lang: Locale;
      normalized_input: string;
      raw_sample: string;
      hit_count: number;
      prompt_en: string;
      prompt_ru: string;
    }>(
      `SELECT u.id, u.question_id, u.lang, u.normalized_input, u.raw_sample, u.hit_count,
              q.prompt_en, q.prompt_ru
       FROM unmatched_inputs u
       JOIN questions q ON q.id = u.question_id
       WHERE u.hit_count >= $1
       ORDER BY u.hit_count DESC, u.last_seen_at DESC
       LIMIT $2`,
      [minHits, limit],
    );

    const results = [];
    for (const r of res.rows) {
      const cRes = await this.pool.query<{
        id: number;
        canonical_en: string;
        canonical_ru: string;
      }>(
        `SELECT id, canonical_en, canonical_ru FROM canonical_answers WHERE question_id = $1`,
        [r.question_id],
      );
      results.push({
        id: Number(r.id),
        questionId: Number(r.question_id),
        lang: r.lang,
        normalizedInput: r.normalized_input,
        rawSample: r.raw_sample,
        hitCount: Number(r.hit_count),
        promptEn: r.prompt_en,
        promptRu: r.prompt_ru,
        existingCanonicals: cRes.rows.map((c) => ({
          id: Number(c.id),
          canonicalEn: c.canonical_en,
          canonicalRu: c.canonical_ru,
        })),
      });
    }
    return results;
  }

  async applyCurationActions(actions: import('./types').CurationAction[]) {
    await this.ensureInitialized();
    let synonymsAdded = 0;
    let answersCreated = 0;
    let rejected = 0;

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      for (const act of actions) {
        if (act.type === 'add_synonym') {
          const col = act.lang === 'ru' ? 'synonyms_ru' : 'synonyms_en';
          const res = await client.query<{ syns: string[] }>(
            `SELECT ${col} AS syns FROM canonical_answers WHERE id = $1`,
            [act.canonicalAnswerId],
          );
          const list = res.rows[0]?.syns ?? [];
          if (!list.some((s) => s.toLowerCase() === act.synonym.toLowerCase())) {
            list.push(act.synonym);
            await client.query(
              `UPDATE canonical_answers SET ${col} = $1::jsonb WHERE id = $2`,
              [JSON.stringify(list), act.canonicalAnswerId],
            );
            synonymsAdded += 1;
          }
          await client.query(`DELETE FROM unmatched_inputs WHERE id = $1`, [act.unmatchedId]);
        } else if (act.type === 'create_answer') {
          await client.query(
            `INSERT INTO canonical_answers
              (question_id, canonical_en, canonical_ru, synonyms_en, synonyms_ru, prior_en, prior_ru)
             VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6, $7)
             ON CONFLICT (question_id, canonical_en) DO NOTHING`,
            [
              act.questionId,
              act.canonicalEn,
              act.canonicalRu,
              JSON.stringify(act.synonymsEn),
              JSON.stringify(act.synonymsRu),
              act.priorEn,
              act.priorRu,
            ],
          );
          answersCreated += 1;
          await client.query(`DELETE FROM unmatched_inputs WHERE id = $1`, [act.unmatchedId]);
        } else if (act.type === 'reject') {
          await client.query(`DELETE FROM unmatched_inputs WHERE id = $1`, [act.unmatchedId]);
          rejected += 1;
        }
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    return { synonymsAdded, answersCreated, rejected };
  }

  async getAppSetting(key: string): Promise<string | null> {
    await this.ensureInitialized();
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    const res = await this.pool.query<{ value: string }>(
      `SELECT value FROM app_settings WHERE key = $1`,
      [key],
    );
    return res.rows[0]?.value ?? null;
  }

  async setAppSetting(key: string, value: string): Promise<void> {
    await this.ensureInitialized();
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    await this.pool.query(
      `INSERT INTO app_settings (key, value, updated_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
      [key, value],
    );
  }

  async createGhostDuel(params: {
    sessionId: number;
    creatorName: string;
  }): Promise<GhostDuelRecord | null> {
    await this.ensureInitialized();
    const sessionRes = await this.pool.query(
      `SELECT * FROM player_sessions WHERE id = $1`,
      [params.sessionId],
    );
    const sessionRow = sessionRes.rows[0] as Record<string, unknown> | undefined;
    if (!sessionRow) return null;

    const session = this.mapSession(sessionRow);
    const setRes = await this.pool.query<{ case_number: number }>(
      `SELECT case_number FROM daily_sets WHERE id = $1`,
      [session.setId],
    );
    const setRow = setRes.rows[0];
    if (!setRow) return null;

    const subs = await this.getSessionSubmissions(session.id);
    let runningGrace = 0;
    let runningThreat = 0;
    const rounds: GhostRoundSnapshot[] = subs.map((s) => {
      runningGrace += s.finalStealth;
      runningThreat = Math.max(0, Math.min(100, runningThreat + s.threatDelta));
      return {
        roundIndex: s.roundIndex,
        soulPosPct: computeSoulPosPct(runningGrace, runningThreat),
        tier: s.tier,
        graceAfter: runningGrace,
        threatAfter: runningThreat,
        overdriveUsed: s.overdriveUsed,
        wordLabel: s.canonicalLabel ?? s.rawInput,
      };
    });

    const id = `G${Math.random().toString(36).slice(2, 9).toUpperCase()}`;
    const creatorName = params.creatorName.trim().slice(0, 32) || 'Wanderer';
    const agentRank = getAgentRank(session.totalStealth, session.threatLevel);

    await this.pool.query(
      `INSERT INTO ghost_duels (id, set_id, case_number, locale, creator_name, total_grace, threat_level, agent_rank, rounds_json)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        id,
        session.setId,
        setRow.case_number,
        session.locale,
        creatorName,
        session.totalStealth,
        session.threatLevel,
        agentRank,
        JSON.stringify(rounds),
      ],
    );

    return {
      id,
      setId: session.setId,
      caseNumber: setRow.case_number,
      locale: session.locale,
      creatorName,
      totalGrace: session.totalStealth,
      threatLevel: session.threatLevel,
      agentRank,
      rounds,
      createdAt: new Date().toISOString(),
    };
  }

  async getGhostDuel(id: string): Promise<GhostDuelRecord | null> {
    await this.ensureInitialized();
    const cleanId = id.trim().toUpperCase().slice(0, 16);
    const res = await this.pool.query(
      `SELECT * FROM ghost_duels WHERE id = $1`,
      [cleanId],
    );
    const row = res.rows[0] as Record<string, unknown> | undefined;
    if (!row) return null;
    let rounds: GhostRoundSnapshot[] = [];
    try {
      rounds = JSON.parse(String(row.rounds_json ?? '[]'));
    } catch {
      rounds = [];
    }
    return {
      id: String(row.id),
      setId: Number(row.set_id),
      caseNumber: Number(row.case_number),
      locale: row.locale === 'ru' ? 'ru' : 'en',
      creatorName: String(row.creator_name),
      totalGrace: Number(row.total_grace),
      threatLevel: Number(row.threat_level),
      agentRank: String(row.agent_rank) as GhostDuelRecord['agentRank'],
      rounds,
      createdAt: String(row.created_at),
    };
  }

  async createStreamerRoom(params: {
    setId: number;
    caseNumber: number;
    locale: Locale;
    hostAnonId: string;
    displayName?: string;
    avatarUrl?: string | null;
  }): Promise<RoomState> {
    await this.ensureInitialized();
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let attempt = 0; attempt < 10; attempt++) {
      let candidate = 'LIVE-';
      for (let i = 0; i < 4; i++) {
        candidate += alphabet[Math.floor(Math.random() * alphabet.length)];
      }
      const exists = await this.pool.query(`SELECT 1 FROM rooms WHERE code = $1`, [candidate]);
      if (exists.rows.length === 0) {
        code = candidate;
        break;
      }
    }
    if (!code) code = `LIVE-${Date.now().toString(36).slice(-4).toUpperCase()}`;

    await this.pool.query(
      `INSERT INTO rooms (code, set_id, case_number, locale, host_anon_id, status, mode, current_round, round_phase, started_at)
       VALUES ($1, $2, $3, $4, $5, 'started', 'streamer', 1, 'waiting', NOW())`,
      [code, params.setId, params.caseNumber, params.locale, params.hostAnonId],
    );

    await this.pool.query(
      `INSERT INTO room_members (room_code, anon_id, display_name, avatar_url, is_ready)
       VALUES ($1, $2, $3, $4, TRUE)
       ON CONFLICT (room_code, anon_id) DO NOTHING`,
      [code, params.hostAnonId, params.displayName?.trim() ?? '', params.avatarUrl ?? null],
    );

    const state = await this.getRoomState(code);
    if (!state) throw new Error('Failed to create streamer room');
    return state;
  }

  async setStreamerRoundPhase(params: {
    code: string;
    hostAnonId: string;
    roundIndex: number;
    phase: StreamerRoundPhase;
    deadlineAt?: string | null;
    streamerInput?: string | null;
    streamerCanonicalId?: number | null;
    streamerCanonicalLabel?: string | null;
    streamerWon?: boolean | null;
  }): Promise<RoomState | null> {
    await this.ensureInitialized();
    const cleanCode = params.code.trim().toUpperCase().slice(0, 12);
    const roomRes = await this.pool.query<{ host_anon_id: string }>(
      `SELECT host_anon_id FROM rooms WHERE code = $1`,
      [cleanCode],
    );
    const room = roomRes.rows[0];
    if (!room || room.host_anon_id !== params.hostAnonId) return null;

    let verdictJson: string | null = null;
    if (params.phase === 'revealed' && params.streamerInput) {
      const state = await this.getRoomState(cleanCode);
      const traps = state?.streamerChatTraps ?? [];
      const hitTrap =
        params.streamerCanonicalId !== null &&
        params.streamerCanonicalId !== undefined &&
        traps.some((t) => t.canonicalAnswerId === params.streamerCanonicalId);
      verdictJson = JSON.stringify({
        roundIndex: params.roundIndex,
        streamerInput: params.streamerInput,
        canonicalLabel: params.streamerCanonicalLabel ?? null,
        hitTrap,
        valid: Boolean(params.streamerCanonicalLabel),
        streamerWon: Boolean(params.streamerWon),
      });
    }

    await this.pool.query(
      `UPDATE rooms
       SET current_round = $1, round_phase = $2, round_deadline_at = $3, streamer_verdict_json = $4
       WHERE code = $5`,
      [
        params.roundIndex,
        params.phase,
        params.deadlineAt ?? null,
        verdictJson,
        cleanCode,
      ],
    );

    return this.getRoomState(cleanCode);
  }

  async submitStreamerChatVote(params: {
    code: string;
    roundIndex: number;
    anonId: string;
    displayName?: string;
    rawInput: string;
    canonicalAnswerId: number | null;
    canonicalLabel: string;
  }): Promise<RoomState | null> {
    await this.ensureInitialized();
    const cleanCode = params.code.trim().toUpperCase().slice(0, 12);
    const roomRes = await this.pool.query<{ code: string }>(
      `SELECT code FROM rooms WHERE code = $1`,
      [cleanCode],
    );
    if (!roomRes.rows[0]) return null;

    await this.pool.query(
      `INSERT INTO streamer_chat_answers (room_code, round_index, anon_id, display_name, raw_input, canonical_answer_id, canonical_label)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (room_code, round_index, anon_id) DO UPDATE SET
         raw_input = EXCLUDED.raw_input,
         canonical_answer_id = EXCLUDED.canonical_answer_id,
         canonical_label = EXCLUDED.canonical_label`,
      [
        cleanCode,
        params.roundIndex,
        params.anonId,
        params.displayName?.trim() ?? '',
        params.rawInput.slice(0, 80),
        params.canonicalAnswerId,
        params.canonicalLabel,
      ],
    );

    return this.getRoomState(cleanCode);
  }

  async evaluateAndAwardTitles(anonId: string): Promise<{
    newlyAwarded: EarnedTitleRecord[];
    allTitles: EarnedTitleRecord[];
  }> {
    await this.ensureInitialized();
    const newlyAwarded: EarnedTitleRecord[] = [];
    const res = await this.pool.query<{
      round_index: number;
      canonical_answer_id: number;
      canonical_label: string;
      effective_popularity: number;
      locale: Locale;
      case_number: number;
      total_attempts_en: number;
      total_attempts_ru: number;
      count_en: number;
      count_ru: number;
      prior_en: number;
      prior_ru: number;
    }>(
      `SELECT
        rs.round_index,
        rs.canonical_answer_id,
        rs.canonical_label,
        rs.effective_popularity,
        ps.locale,
        ds.case_number,
        q.total_attempts_en,
        q.total_attempts_ru,
        ca.count_en,
        ca.count_ru,
        ca.prior_en,
        ca.prior_ru
       FROM round_submissions rs
       JOIN player_sessions ps ON ps.id = rs.session_id
       JOIN daily_sets ds ON ds.id = ps.set_id
       JOIN questions q ON q.id = rs.question_id
       JOIN canonical_answers ca ON ca.id = rs.canonical_answer_id
       WHERE ps.anon_id = $1
         AND ps.completed_at IS NOT NULL
         AND rs.canonical_answer_id IS NOT NULL
         AND rs.effective_popularity IS NOT NULL`,
      [anonId],
    );

    for (const r of res.rows) {
      const total = r.locale === 'ru' ? r.total_attempts_ru : r.total_attempts_en;
      const cnt = r.locale === 'ru' ? r.count_ru : r.count_en;
      const prior = r.locale === 'ru' ? r.prior_ru : r.prior_en;
      const settledPop = computeEffectivePopularity(cnt, total, prior);
      const initialPop = Number(r.effective_popularity);

      if (settledPop < 0.005) {
        const ins = await this.pool.query<{ id: number }>(
          `INSERT INTO earned_titles
            (anon_id, title_id, case_number, round_index, word_label, initial_popularity, settled_popularity)
           VALUES ($1, 'secret_keeper', $2, $3, $4, $5, $6)
           ON CONFLICT (anon_id, title_id, case_number, round_index) DO NOTHING
           RETURNING id`,
          [anonId, r.case_number, r.round_index, r.canonical_label, initialPop, settledPop],
        );
        if (ins.rows[0]) {
          newlyAwarded.push({
            id: Number(ins.rows[0].id),
            anonId,
            titleId: 'secret_keeper',
            caseNumber: r.case_number,
            roundIndex: r.round_index,
            wordLabel: r.canonical_label,
            initialPopularity: initialPop,
            settledPopularity: settledPop,
            createdAt: new Date().toISOString(),
          });
        }
      }

      if (initialPop <= 0.02 && settledPop >= 0.15) {
        const ins = await this.pool.query<{ id: number }>(
          `INSERT INTO earned_titles
            (anon_id, title_id, case_number, round_index, word_label, initial_popularity, settled_popularity)
           VALUES ($1, 'prophet', $2, $3, $4, $5, $6)
           ON CONFLICT (anon_id, title_id, case_number, round_index) DO NOTHING
           RETURNING id`,
          [anonId, r.case_number, r.round_index, r.canonical_label, initialPop, settledPop],
        );
        if (ins.rows[0]) {
          newlyAwarded.push({
            id: Number(ins.rows[0].id),
            anonId,
            titleId: 'prophet',
            caseNumber: r.case_number,
            roundIndex: r.round_index,
            wordLabel: r.canonical_label,
            initialPopularity: initialPop,
            settledPopularity: settledPop,
            createdAt: new Date().toISOString(),
          });
        }
      }
    }

    const allTitles = await this.getEarnedTitles(anonId);
    return { newlyAwarded, allTitles };
  }

  async getEarnedTitles(anonId: string): Promise<EarnedTitleRecord[]> {
    await this.ensureInitialized();
    const res = await this.pool.query<Record<string, unknown>>(
      `SELECT id, anon_id, title_id, case_number, round_index, word_label, initial_popularity, settled_popularity, created_at::text
       FROM earned_titles
       WHERE anon_id = $1
       ORDER BY created_at DESC`,
      [anonId],
    );
    return res.rows.map((r) => ({
      id: Number(r.id),
      anonId: String(r.anon_id),
      titleId: r.title_id === 'prophet' ? 'prophet' : 'secret_keeper',
      caseNumber: Number(r.case_number),
      roundIndex: Number(r.round_index),
      wordLabel: String(r.word_label),
      initialPopularity: Number(r.initial_popularity),
      settledPopularity: Number(r.settled_popularity),
      createdAt: String(r.created_at),
    }));
  }

  async applyAppealVerdict(params: {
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
  }): Promise<{ session: PlayerSession; submission: RoundSubmission } | null> {
    await this.ensureInitialized();
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const sRes = await client.query(
        `SELECT * FROM player_sessions WHERE id = $1 FOR UPDATE`,
        [params.sessionId],
      );
      const sessionRow = sRes.rows[0] as Record<string, unknown> | undefined;
      if (!sessionRow || sessionRow.appeal_used_round !== null) {
        await client.query('ROLLBACK');
        return null;
      }

      const subRes = await client.query(
        `SELECT * FROM round_submissions WHERE session_id = $1 AND round_index = $2`,
        [params.sessionId, params.roundIndex],
      );
      const subRow = subRes.rows[0] as Record<string, unknown> | undefined;
      if (!subRow) {
        await client.query('ROLLBACK');
        return null;
      }

      const questionId = Number(subRow.question_id);
      const oldStealth = Number(subRow.final_stealth);
      const oldThreatDelta = Number(subRow.threat_delta);

      let resolvedCanonicalId = params.matchedCanonicalId;
      let resolvedLabel: string | null = params.rawInput.trim();

      if (params.granted) {
        const synCol = params.locale === 'ru' ? 'synonyms_ru' : 'synonyms_en';
        const labelCol = params.locale === 'ru' ? 'canonical_ru' : 'canonical_en';
        const countCol = params.locale === 'ru' ? 'count_ru' : 'count_en';

        if (resolvedCanonicalId) {
          const caRes = await client.query<{ lbl: string; syns: string[] }>(
            `SELECT ${labelCol} AS lbl, ${synCol} AS syns FROM canonical_answers WHERE id = $1`,
            [resolvedCanonicalId],
          );
          const ca = caRes.rows[0];
          if (ca) {
            resolvedLabel = ca.lbl;
            const list = Array.isArray(ca.syns) ? [...ca.syns] : [];
            if (!list.some((s) => s.toLowerCase() === params.rawInput.trim().toLowerCase())) {
              list.push(params.rawInput.trim());
              await client.query(
                `UPDATE canonical_answers SET ${synCol} = $1::jsonb, ${countCol} = ${countCol} + 1 WHERE id = $2`,
                [JSON.stringify(list), resolvedCanonicalId],
              );
            } else {
              await client.query(
                `UPDATE canonical_answers SET ${countCol} = ${countCol} + 1 WHERE id = $1`,
                [resolvedCanonicalId],
              );
            }
          }
        } else {
          const enLabel = (params.newCanonicalEn || params.rawInput).trim();
          const ruLabel = (params.newCanonicalRu || params.rawInput).trim();
          resolvedLabel = params.locale === 'ru' ? ruLabel : enLabel;
          const insRes = await client.query<{ id: number }>(
            `INSERT INTO canonical_answers
              (question_id, canonical_en, canonical_ru, synonyms_en, synonyms_ru, prior_en, prior_ru, count_en, count_ru)
             VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, 0.008, 0.008, $6, $7)
             ON CONFLICT (question_id, canonical_en) DO NOTHING
             RETURNING id`,
            [
              questionId,
              enLabel,
              ruLabel,
              JSON.stringify([params.rawInput.trim()]),
              JSON.stringify([params.rawInput.trim()]),
              params.locale === 'en' ? 1 : 0,
              params.locale === 'ru' ? 1 : 0,
            ],
          );
          if (insRes.rows[0]) {
            resolvedCanonicalId = Number(insRes.rows[0].id);
          }
        }

        const newTotalGrace = Math.max(0, Number(sessionRow.total_stealth) - oldStealth + params.bonusGrace);
        const newThreat = Math.max(0, Number(sessionRow.threat_level) - Math.max(0, oldThreatDelta));

        await client.query(
          `UPDATE round_submissions
           SET canonical_answer_id = $1, canonical_label = $2, effective_popularity = 0.008,
               base_stealth = $3, final_stealth = $4, threat_delta = 0, tier = 'GHOST'
           WHERE id = $5`,
          [resolvedCanonicalId, resolvedLabel, params.bonusGrace, params.bonusGrace, Number(subRow.id)],
        );
        await client.query(
          `UPDATE player_sessions
           SET total_stealth = $1, threat_level = $2, appeal_used_round = $3
           WHERE id = $4`,
          [newTotalGrace, newThreat, params.roundIndex, params.sessionId],
        );
      } else {
        const newThreat = Math.min(100, Number(sessionRow.threat_level) + params.extraSin);
        await client.query(
          `UPDATE round_submissions SET threat_delta = threat_delta + $1 WHERE id = $2`,
          [params.extraSin, Number(subRow.id)],
        );
        await client.query(
          `UPDATE player_sessions SET threat_level = $1, appeal_used_round = $2 WHERE id = $3`,
          [newThreat, params.roundIndex, params.sessionId],
        );
      }

      const updSession = await client.query(`SELECT * FROM player_sessions WHERE id = $1`, [params.sessionId]);
      const updSub = await client.query(`SELECT * FROM round_submissions WHERE id = $1`, [Number(subRow.id)]);
      await client.query('COMMIT');

      return {
        session: this.mapSession(updSession.rows[0] as Record<string, unknown>),
        submission: this.mapSubmission(updSub.rows[0] as Record<string, unknown>),
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
}
