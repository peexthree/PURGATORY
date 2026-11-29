import { Pool } from 'pg';
import { counterCache } from './counter-cache';
import { BASE_RELEASE_DATE_UTC, SEED_DAILY_CASES, addUtcDays } from './seed-data';
import type {
  CanonicalAnswer,
  ClearanceTier,
  DailySet,
  FunnelEventName,
  GameRepository,
  GlobalDailyStats,
  Locale,
  PlayerSession,
  Question,
  RoundSubmission,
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

  async markInterceptUsed(sessionId: number, roundIndex: number): Promise<PlayerSession> {
    await this.ensureInitialized();
    const res = await this.pool.query(
      `UPDATE player_sessions
       SET intercept_used_round = $1
       WHERE id = $2 AND intercept_used_round IS NULL
       RETURNING *`,
      [roundIndex, sessionId],
    );
    if (res.rows[0]) return this.mapSession(res.rows[0]);
    const current = await this.getSessionById(sessionId);
    if (!current) throw new Error(`Session ${sessionId} not found`);
    return current;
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

    await counterCache.incrementQuestionAttempt(
      params.questionId,
      params.locale,
      params.canonicalAnswerId,
    );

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

    const row = res.rows[0];
    return {
      completedCount: Number(row?.completed_count ?? 0),
      avgGrace: Number(row?.avg_grace ?? 0),
      avgSin: Number(row?.avg_sin ?? 0),
      topGrace: Number(row?.top_grace ?? 0),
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
}
