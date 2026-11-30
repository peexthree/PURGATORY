import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { SeedDailyCase } from './datasets/types';
import {
  BAYESIAN_ALPHA,
  computeEffectivePopularity,
  computeSoulPosPct,
  getAgentRank,
} from '../lib/engine';
import type {
  CanonicalAnswer,
  ClearanceTier,
  DailySet,
  EarnedTitleRecord,
  GameRepository,
  GhostDuelRecord,
  GhostRoundSnapshot,
  Locale,
  PlayerSession,
  Question,
  RoomState,
  RoundSubmission,
  StreamerRoundPhase,
} from './types';

function resolveDbPath(): string {
  const configured = process.env.SQLITE_DB_PATH;
  if (configured) return configured;
  return path.join(process.cwd(), 'data', 'redacted.db');
}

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

export class SqliteGameRepository implements GameRepository {
  private db: DatabaseSync | null = null;
  private initPromise: Promise<void> | null = null;

  private getDb(): DatabaseSync {
    if (this.db) return this.db;
    const dbPath = resolveDbPath();
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    const db = new DatabaseSync(dbPath);
    db.exec('PRAGMA journal_mode = WAL;');
    db.exec('PRAGMA foreign_keys = ON;');
    db.exec('PRAGMA busy_timeout = 5000;');
    this.db = db;
    return db;
  }

  public close(): void {
    if (this.db) {
      this.db.close();
      this.db = null;
      this.initPromise = null;
    }
  }

  async ensureInitialized(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = (async () => {
      const db = this.getDb();
      this.createSchema(db);
    })();
    return this.initPromise;
  }

  private createSchema(db: DatabaseSync): void {
    db.exec(`
      CREATE TABLE IF NOT EXISTS daily_sets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        case_number INTEGER NOT NULL UNIQUE,
        date_utc TEXT NOT NULL UNIQUE,
        theme_en TEXT NOT NULL,
        theme_ru TEXT NOT NULL,
        published INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS questions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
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
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
        canonical_en TEXT NOT NULL,
        canonical_ru TEXT NOT NULL,
        synonyms_en TEXT NOT NULL DEFAULT '[]',
        synonyms_ru TEXT NOT NULL DEFAULT '[]',
        prior_en REAL NOT NULL,
        prior_ru REAL NOT NULL,
        count_en INTEGER NOT NULL DEFAULT 0,
        count_ru INTEGER NOT NULL DEFAULT 0,
        UNIQUE (question_id, canonical_en)
      );

      CREATE INDEX IF NOT EXISTS idx_canonical_question
        ON canonical_answers(question_id);

      CREATE TABLE IF NOT EXISTS player_sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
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
        completed_at TEXT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        UNIQUE (anon_id, set_id, locale)
      );

      CREATE INDEX IF NOT EXISTS idx_sessions_leaderboard
        ON player_sessions(set_id, locale, total_stealth);

      CREATE TABLE IF NOT EXISTS round_submissions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id INTEGER NOT NULL REFERENCES player_sessions(id) ON DELETE CASCADE,
        question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
        round_index INTEGER NOT NULL,
        canonical_answer_id INTEGER NULL REFERENCES canonical_answers(id),
        canonical_label TEXT NULL,
        raw_input TEXT NOT NULL,
        effective_popularity REAL NULL,
        base_stealth INTEGER NOT NULL,
        final_stealth INTEGER NOT NULL,
        threat_delta INTEGER NOT NULL,
        overdrive_used INTEGER NOT NULL DEFAULT 0,
        tier TEXT NOT NULL,
        streak_after INTEGER NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        UNIQUE (session_id, round_index)
      );

      CREATE TABLE IF NOT EXISTS unmatched_inputs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
        lang TEXT NOT NULL CHECK (lang IN ('en', 'ru')),
        normalized_input TEXT NOT NULL,
        raw_sample TEXT NOT NULL,
        hit_count INTEGER NOT NULL DEFAULT 1,
        last_seen_at TEXT NOT NULL DEFAULT (datetime('now')),
        UNIQUE (question_id, lang, normalized_input)
      );

      CREATE TABLE IF NOT EXISTS round_fuzzy_attempts (
        session_id INTEGER NOT NULL REFERENCES player_sessions(id) ON DELETE CASCADE,
        round_index INTEGER NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (session_id, round_index)
      );

      CREATE TABLE IF NOT EXISTS funnel_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        event_name TEXT NOT NULL,
        case_number INTEGER NOT NULL,
        locale TEXT NOT NULL CHECK (locale IN ('en', 'ru')),
        anon_id TEXT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE INDEX IF NOT EXISTS idx_funnel_events_name
        ON funnel_events(event_name, case_number);

      CREATE TABLE IF NOT EXISTS user_profiles (
        user_id TEXT PRIMARY KEY,
        display_name TEXT NOT NULL,
        avatar_url TEXT NULL,
        bio TEXT NOT NULL DEFAULT '',
        linked_anon_id TEXT NOT NULL,
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS rooms (
        code TEXT PRIMARY KEY,
        set_id INTEGER NOT NULL REFERENCES daily_sets(id) ON DELETE CASCADE,
        case_number INTEGER NOT NULL,
        locale TEXT NOT NULL CHECK (locale IN ('en', 'ru')),
        host_anon_id TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'started')),
        mode TEXT NOT NULL DEFAULT 'standard',
        current_round INTEGER NOT NULL DEFAULT 0,
        round_phase TEXT NOT NULL DEFAULT 'waiting',
        round_deadline_at TEXT NULL,
        streamer_verdict_json TEXT NULL,
        started_at TEXT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS room_members (
        room_code TEXT NOT NULL REFERENCES rooms(code) ON DELETE CASCADE,
        anon_id TEXT NOT NULL,
        display_name TEXT NOT NULL DEFAULT '',
        avatar_url TEXT NULL,
        is_ready INTEGER NOT NULL DEFAULT 0,
        joined_at TEXT NOT NULL DEFAULT (datetime('now')),
        PRIMARY KEY (room_code, anon_id)
      );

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
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS streamer_chat_answers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        room_code TEXT NOT NULL REFERENCES rooms(code) ON DELETE CASCADE,
        round_index INTEGER NOT NULL,
        anon_id TEXT NOT NULL,
        display_name TEXT NOT NULL DEFAULT '',
        raw_input TEXT NOT NULL,
        canonical_answer_id INTEGER NULL,
        canonical_label TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        UNIQUE (room_code, round_index, anon_id)
      );

      CREATE TABLE IF NOT EXISTS earned_titles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        anon_id TEXT NOT NULL,
        title_id TEXT NOT NULL CHECK (title_id IN ('prophet', 'secret_keeper')),
        case_number INTEGER NOT NULL,
        round_index INTEGER NOT NULL,
        word_label TEXT NOT NULL,
        initial_popularity REAL NOT NULL,
        settled_popularity REAL NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        UNIQUE (anon_id, title_id, case_number, round_index)
      );
    `);

    // Safe migration for existing SQLite DBs missing `bio`
    const cols = db.prepare(`PRAGMA table_info(user_profiles)`).all() as { name: string }[];
    if (!cols.some((c) => c.name === 'bio')) {
      db.exec(`ALTER TABLE user_profiles ADD COLUMN bio TEXT NOT NULL DEFAULT ''`);
    }
    const sessionCols = db
      .prepare(`PRAGMA table_info(player_sessions)`)
      .all() as { name: string }[];
    if (!sessionCols.some((c) => c.name === 'bargain_used_round')) {
      db.exec(`ALTER TABLE player_sessions ADD COLUMN bargain_used_round INTEGER NULL`);
    }
    if (!sessionCols.some((c) => c.name === 'appeal_used_round')) {
      db.exec(`ALTER TABLE player_sessions ADD COLUMN appeal_used_round INTEGER NULL`);
    }
    const roomCols = db.prepare(`PRAGMA table_info(rooms)`).all() as { name: string }[];
    if (!roomCols.some((c) => c.name === 'mode')) {
      db.exec(`ALTER TABLE rooms ADD COLUMN mode TEXT NOT NULL DEFAULT 'standard'`);
    }
    if (!roomCols.some((c) => c.name === 'current_round')) {
      db.exec(`ALTER TABLE rooms ADD COLUMN current_round INTEGER NOT NULL DEFAULT 0`);
    }
    if (!roomCols.some((c) => c.name === 'round_phase')) {
      db.exec(`ALTER TABLE rooms ADD COLUMN round_phase TEXT NOT NULL DEFAULT 'waiting'`);
    }
    if (!roomCols.some((c) => c.name === 'round_deadline_at')) {
      db.exec(`ALTER TABLE rooms ADD COLUMN round_deadline_at TEXT NULL`);
    }
    if (!roomCols.some((c) => c.name === 'streamer_verdict_json')) {
      db.exec(`ALTER TABLE rooms ADD COLUMN streamer_verdict_json TEXT NULL`);
    }
  }

  public reseedMissingCases(
    cases: SeedDailyCase[],
    baseReleaseDateUtc: string,
    addDaysFn: (base: string, offset: number) => string,
  ): { insertedCases: number; insertedAnswers: number } {
    const db = this.getDb();
    this.createSchema(db);
    return this.reseedAll(db, cases, baseReleaseDateUtc, addDaysFn);
  }

  private reseedAll(
    db: DatabaseSync,
    cases: SeedDailyCase[],
    baseReleaseDateUtc: string,
    addDaysFn: (base: string, offset: number) => string,
  ): {
    insertedCases: number;
    insertedAnswers: number;
  } {
    let insertedCases = 0;
    let insertedAnswers = 0;

    const insertSet = db.prepare(`
      INSERT OR IGNORE INTO daily_sets (case_number, date_utc, theme_en, theme_ru, published)
      VALUES (?, ?, ?, ?, 1)
    `);
    const findSet = db.prepare('SELECT id FROM daily_sets WHERE case_number = ?');
    const insertQuestion = db.prepare(`
      INSERT OR IGNORE INTO questions (set_id, round_index, prompt_en, prompt_ru, hint_en, hint_ru, category_type)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const findQuestion = db.prepare(
      'SELECT id FROM questions WHERE set_id = ? AND round_index = ?',
    );
    const getExistingCanonicalEns = db.prepare(
      'SELECT canonical_en FROM canonical_answers WHERE question_id = ?',
    );
    const insertAnswer = db.prepare(`
      INSERT INTO canonical_answers (
        question_id, canonical_en, canonical_ru, synonyms_en, synonyms_ru, prior_en, prior_ru
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    db.exec('BEGIN IMMEDIATE;');
    try {
      for (const dailyCase of cases) {
        const dateUtc = addDaysFn(baseReleaseDateUtc, dailyCase.dayOffset);
        const setRes = insertSet.run(
          dailyCase.caseNumber,
          dateUtc,
          dailyCase.themeEn,
          dailyCase.themeRu,
        );
        if (Number(setRes.changes) > 0) insertedCases += 1;

        const setRow = findSet.get(dailyCase.caseNumber) as { id: number };
        for (const q of dailyCase.questions) {
          insertQuestion.run(
            setRow.id,
            q.roundIndex,
            q.promptEn,
            q.promptRu,
            q.hintEn,
            q.hintRu,
            q.categoryType,
          );
          const qRow = findQuestion.get(setRow.id, q.roundIndex) as { id: number };
          const existingRows = getExistingCanonicalEns.all(qRow.id) as {
            canonical_en: string;
          }[];
          const existingSet = new Set(existingRows.map((r) => r.canonical_en));

          for (const tuple of q.answers) {
            const [cEn, cRu, sEn, sRu, pEn, pRu] = tuple;
            if (existingSet.has(cEn)) continue;
            insertAnswer.run(
              qRow.id,
              cEn,
              cRu,
              JSON.stringify(sEn),
              JSON.stringify(sRu),
              pEn,
              pRu,
            );
            existingSet.add(cEn);
            insertedAnswers += 1;
          }
        }
      }
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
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
      locale: row.locale === 'ru' ? 'ru' : 'en',
      totalStealth: Number(row.total_stealth),
      threatLevel: Number(row.threat_level),
      streakCount: Number(row.streak_count),
      maxStreak: Number(row.max_streak),
      overdriveUsedRound:
        row.overdrive_used_round === null || row.overdrive_used_round === undefined
          ? null
          : Number(row.overdrive_used_round),
      interceptUsedRound:
        row.intercept_used_round === null || row.intercept_used_round === undefined
          ? null
          : Number(row.intercept_used_round),
      bargainUsedRound:
        row.bargain_used_round === null || row.bargain_used_round === undefined
          ? null
          : Number(row.bargain_used_round),
      appealUsedRound:
        row.appeal_used_round === null || row.appeal_used_round === undefined
          ? null
          : Number(row.appeal_used_round),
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
        row.canonical_answer_id === null || row.canonical_answer_id === undefined
          ? null
          : Number(row.canonical_answer_id),
      canonicalLabel: row.canonical_label ? String(row.canonical_label) : null,
      rawInput: String(row.raw_input),
      effectivePopularity:
        row.effective_popularity === null || row.effective_popularity === undefined
          ? null
          : Number(row.effective_popularity),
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
    const db = this.getDb();
    const exact = db
      .prepare('SELECT * FROM daily_sets WHERE date_utc = ? AND published = 1')
      .get(dateUtc) as Record<string, unknown> | undefined;
    if (exact) return this.mapDailySet(exact);

    const all = db
      .prepare('SELECT * FROM daily_sets WHERE published = 1 ORDER BY case_number ASC')
      .all() as Record<string, unknown>[];
    if (all.length === 0) return null;
    const baseMs = Date.parse(String(all[0]?.date_utc ?? '2026-11-29'));
    const targetMs = Date.parse(dateUtc);
    const dayDiff = Math.round((targetMs - baseMs) / 86_400_000);
    const idx = ((dayDiff % all.length) + all.length) % all.length;
    return this.mapDailySet(all[idx]);
  }

  async getAllPublishedSets(): Promise<DailySet[]> {
    await this.ensureInitialized();
    const db = this.getDb();
    const rows = db
      .prepare('SELECT * FROM daily_sets WHERE published = 1 ORDER BY case_number ASC')
      .all() as Record<string, unknown>[];
    return rows.map((r) => this.mapDailySet(r));
  }

  async getQuestionsBySetId(setId: number): Promise<Question[]> {
    await this.ensureInitialized();
    const db = this.getDb();
    const rows = db
      .prepare('SELECT * FROM questions WHERE set_id = ? ORDER BY round_index ASC')
      .all(setId) as Record<string, unknown>[];
    return rows.map((r) => this.mapQuestion(r));
  }

  async getQuestionByRound(setId: number, roundIndex: number): Promise<Question | null> {
    await this.ensureInitialized();
    const db = this.getDb();
    const row = db
      .prepare('SELECT * FROM questions WHERE set_id = ? AND round_index = ?')
      .get(setId, roundIndex) as Record<string, unknown> | undefined;
    return row ? this.mapQuestion(row) : null;
  }

  async getCanonicalAnswers(questionId: number): Promise<CanonicalAnswer[]> {
    await this.ensureInitialized();
    const db = this.getDb();
    const rows = db
      .prepare('SELECT * FROM canonical_answers WHERE question_id = ? ORDER BY id ASC')
      .all(questionId) as Record<string, unknown>[];
    return rows.map((row) => ({
      id: Number(row.id),
      questionId: Number(row.question_id),
      canonicalEn: String(row.canonical_en),
      canonicalRu: String(row.canonical_ru),
      synonymsEn: JSON.parse(String(row.synonyms_en || '[]')) as string[],
      synonymsRu: JSON.parse(String(row.synonyms_ru || '[]')) as string[],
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
    const db = this.getDb();
    const existing = db
      .prepare(
        'SELECT * FROM player_sessions WHERE anon_id = ? AND set_id = ? AND locale = ?',
      )
      .get(anonId, setId, locale) as Record<string, unknown> | undefined;
    if (existing) return this.mapSession(existing);

    const res = db
      .prepare(
        'INSERT INTO player_sessions (anon_id, set_id, locale) VALUES (?, ?, ?)',
      )
      .run(anonId, setId, locale);
    const created = db
      .prepare('SELECT * FROM player_sessions WHERE id = ?')
      .get(Number(res.lastInsertRowid)) as Record<string, unknown>;
    return this.mapSession(created);
  }

  async getSessionById(sessionId: number): Promise<PlayerSession | null> {
    await this.ensureInitialized();
    const db = this.getDb();
    const row = db
      .prepare('SELECT * FROM player_sessions WHERE id = ?')
      .get(sessionId) as Record<string, unknown> | undefined;
    return row ? this.mapSession(row) : null;
  }

  async getSessionSubmissions(sessionId: number): Promise<RoundSubmission[]> {
    await this.ensureInitialized();
    const db = this.getDb();
    const rows = db
      .prepare(
        'SELECT * FROM round_submissions WHERE session_id = ? ORDER BY round_index ASC',
      )
      .all(sessionId) as Record<string, unknown>[];
    return rows.map((r) => this.mapSubmission(r));
  }

  async markInterceptUsed(
    sessionId: number,
    roundIndex: number,
  ): Promise<PlayerSession | null> {
    await this.ensureInitialized();
    const db = this.getDb();
    const res = db
      .prepare(
        'UPDATE player_sessions SET intercept_used_round = ? WHERE id = ? AND intercept_used_round IS NULL',
      )
      .run(roundIndex, sessionId);
    if (Number(res.changes) === 0) return null;
    const updated = db
      .prepare('SELECT * FROM player_sessions WHERE id = ?')
      .get(sessionId) as Record<string, unknown>;
    return this.mapSession(updated);
  }

  async applyDevilsBargain(params: {
    sessionId: number;
    roundIndex: number;
    kind: 'replay' | 'sight5';
  }): Promise<PlayerSession | null> {
    await this.ensureInitialized();
    const db = this.getDb();
    db.exec('BEGIN IMMEDIATE;');
    try {
      const sessionRow = db
        .prepare('SELECT * FROM player_sessions WHERE id = ?')
        .get(params.sessionId) as Record<string, unknown> | undefined;
      if (!sessionRow || sessionRow.bargain_used_round !== null) {
        db.exec('ROLLBACK;');
        return null;
      }

      if (params.kind === 'sight5') {
        const nextThreat = Math.min(100, Number(sessionRow.threat_level) + 15);
        db.prepare(
          'UPDATE player_sessions SET bargain_used_round = ?, threat_level = ? WHERE id = ?',
        ).run(params.roundIndex, nextThreat, params.sessionId);
      } else {
        const subRow = db
          .prepare(
            'SELECT * FROM round_submissions WHERE session_id = ? AND round_index = ?',
          )
          .get(params.sessionId, params.roundIndex) as
          | Record<string, unknown>
          | undefined;
        if (!subRow) {
          db.exec('ROLLBACK;');
          return null;
        }

        const prevSubRow =
          params.roundIndex > 1
            ? (db
                .prepare(
                  'SELECT streak_after FROM round_submissions WHERE session_id = ? AND round_index = ?',
                )
                .get(params.sessionId, params.roundIndex - 1) as
                | { streak_after: number }
                | undefined)
            : undefined;
        const restoredStreak = prevSubRow ? Number(prevSubRow.streak_after) : 0;

        db.prepare(
          'DELETE FROM round_submissions WHERE session_id = ? AND round_index = ?',
        ).run(params.sessionId, params.roundIndex);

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

        db.prepare(
          `UPDATE player_sessions
           SET bargain_used_round = ?,
               total_stealth = ?,
               threat_level = ?,
               streak_count = ?,
               completed_at = NULL
           WHERE id = ?`,
        ).run(
          params.roundIndex,
          nextStealth,
          nextThreat,
          restoredStreak,
          params.sessionId,
        );
      }

      db.exec('COMMIT;');
      const updated = db
        .prepare('SELECT * FROM player_sessions WHERE id = ?')
        .get(params.sessionId) as Record<string, unknown>;
      return this.mapSession(updated);
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
  }

  async getFuzzyPromptCount(sessionId: number, roundIndex: number): Promise<number> {
    await this.ensureInitialized();
    const db = this.getDb();
    const row = db
      .prepare(
        'SELECT attempts FROM round_fuzzy_attempts WHERE session_id = ? AND round_index = ?',
      )
      .get(sessionId, roundIndex) as { attempts: number } | undefined;
    return row ? Number(row.attempts) : 0;
  }

  async incrementFuzzyPromptCount(
    sessionId: number,
    roundIndex: number,
  ): Promise<number> {
    await this.ensureInitialized();
    const db = this.getDb();
    db.prepare(`
      INSERT INTO round_fuzzy_attempts (session_id, round_index, attempts)
      VALUES (?, ?, 1)
      ON CONFLICT(session_id, round_index) DO UPDATE SET attempts = attempts + 1
    `).run(sessionId, roundIndex);
    return this.getFuzzyPromptCount(sessionId, roundIndex);
  }

  async recordUnmatchedInput(
    questionId: number,
    lang: Locale,
    normalizedInput: string,
    rawSample: string,
  ): Promise<void> {
    await this.ensureInitialized();
    if (!normalizedInput) return;
    const db = this.getDb();
    db.prepare(`
      INSERT INTO unmatched_inputs (question_id, lang, normalized_input, raw_sample, hit_count, last_seen_at)
      VALUES (?, ?, ?, ?, 1, datetime('now'))
      ON CONFLICT(question_id, lang, normalized_input)
      DO UPDATE SET
        hit_count = hit_count + 1,
        raw_sample = excluded.raw_sample,
        last_seen_at = datetime('now')
    `).run(questionId, lang, normalizedInput, rawSample.slice(0, 120));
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
    const db = this.getDb();

    let subId = 0;

    db.exec('BEGIN IMMEDIATE;');
    try {
      const subRes = db
        .prepare(`
          INSERT INTO round_submissions (
            session_id, question_id, round_index, canonical_answer_id, canonical_label,
            raw_input, effective_popularity, base_stealth, final_stealth, threat_delta,
            overdrive_used, tier, streak_after
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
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
          params.overdriveUsed ? 1 : 0,
          params.tier,
          params.newStreak,
        );
      subId = Number(subRes.lastInsertRowid);

      const attemptCol =
        params.locale === 'ru' ? 'total_attempts_ru' : 'total_attempts_en';
      db.prepare(
        `UPDATE questions SET ${attemptCol} = ${attemptCol} + 1 WHERE id = ?`,
      ).run(params.questionId);

      if (params.canonicalAnswerId !== null) {
        const countCol = params.locale === 'ru' ? 'count_ru' : 'count_en';
        db.prepare(
          `UPDATE canonical_answers SET ${countCol} = ${countCol} + 1 WHERE id = ?`,
        ).run(params.canonicalAnswerId);
      }

      const currentSession = db
        .prepare('SELECT * FROM player_sessions WHERE id = ?')
        .get(params.sessionId) as Record<string, unknown>;
      const nextThreat = Math.max(
        0,
        Math.min(100, Number(currentSession.threat_level) + params.threatDelta),
      );
      const nextTotalStealth =
        Number(currentSession.total_stealth) + params.finalStealth;
      const overdriveRound = params.overdriveUsed
        ? params.roundIndex
        : currentSession.overdrive_used_round;

      db.prepare(`
        UPDATE player_sessions
        SET total_stealth = ?,
            threat_level = ?,
            streak_count = ?,
            max_streak = ?,
            overdrive_used_round = ?,
            completed_at = CASE WHEN ? = 1 THEN datetime('now') ELSE completed_at END
        WHERE id = ?
      `).run(
        nextTotalStealth,
        nextThreat,
        params.newStreak,
        params.newMaxStreak,
        overdriveRound === null || overdriveRound === undefined
          ? null
          : Number(overdriveRound),
        params.isFinalRound ? 1 : 0,
        params.sessionId,
      );

      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }

    const sessionRow = db
      .prepare('SELECT * FROM player_sessions WHERE id = ?')
      .get(params.sessionId) as Record<string, unknown>;
    const subRow = db
      .prepare('SELECT * FROM round_submissions WHERE id = ?')
      .get(subId) as Record<string, unknown>;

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
    const db = this.getDb();

    const stats = db
      .prepare(`
        SELECT
          COUNT(*) as total_completed,
          SUM(CASE WHEN total_stealth <= ? THEN 1 ELSE 0 END) as beaten_or_equal
        FROM player_sessions
        WHERE set_id = ? AND locale = ? AND completed_at IS NOT NULL
      `)
      .get(totalStealth, setId, locale) as {
      total_completed: number;
      beaten_or_equal: number | null;
    };

    const realTotal = Number(stats.total_completed ?? 0);
    const realBeaten = Number(stats.beaten_or_equal ?? 0);

    const VIRTUAL_RUNS = 40;
    const virtualShareBelow = normalCdf(totalStealth, 6400, 1450);
    const smoothedBeatenShare =
      (realBeaten + VIRTUAL_RUNS * virtualShareBelow) / (realTotal + VIRTUAL_RUNS);

    const topPercent = Math.round((1 - smoothedBeatenShare) * 100);
    return Math.max(1, Math.min(99, topPercent));
  }

  async recordFunnelEvent(
    eventName: 'share_copied' | 'duel_copied' | 'duel_opened',
    caseNumber: number,
    locale: Locale,
    anonId?: string,
  ): Promise<void> {
    await this.ensureInitialized();
    const db = this.getDb();
    db.prepare(
      `INSERT INTO funnel_events (event_name, case_number, locale, anon_id)
       VALUES (?, ?, ?, ?)`,
    ).run(eventName, caseNumber, locale, anonId ?? null);
  }

  async getGlobalDailyStats(
    setId: number,
    locale: Locale,
  ): Promise<import('./types').GlobalDailyStats> {
    await this.ensureInitialized();
    const db = this.getDb();
    const row = db
      .prepare(
        `SELECT
          COUNT(*) AS completed_count,
          COALESCE(ROUND(AVG(total_stealth), 0), 0) AS avg_grace,
          COALESCE(ROUND(AVG(threat_level), 0), 0) AS avg_sin,
          COALESCE(MAX(total_stealth), 0) AS top_grace
         FROM player_sessions
         WHERE set_id = ? AND locale = ? AND completed_at IS NOT NULL`,
      )
      .get(setId, locale) as {
      completed_count: number;
      avg_grace: number;
      avg_sin: number;
      top_grace: number;
    };

    const sessionAgg = db
      .prepare(
        `SELECT
          COUNT(*) AS total_souls,
          COALESCE(MAX(max_streak), 0) AS max_streak_record
         FROM player_sessions
         WHERE locale = ? AND completed_at IS NOT NULL`,
      )
      .get(locale) as { total_souls: number; max_streak_record: number };

    const subAgg = db
      .prepare(
        `SELECT
          COUNT(*) AS total_answers,
          SUM(CASE WHEN rs.tier = 'GHOST' THEN 1 ELSE 0 END) AS ghost_count,
          SUM(CASE WHEN rs.tier = 'BURNED' THEN 1 ELSE 0 END) AS burned_count
         FROM round_submissions rs
         JOIN player_sessions ps ON ps.id = rs.session_id
         WHERE ps.locale = ?`,
      )
      .get(locale) as {
      total_answers: number;
      ghost_count: number | null;
      burned_count: number | null;
    };

    const countCol = locale === 'ru' ? 'ca.count_ru' : 'ca.count_en';
    const labelCol = locale === 'ru' ? 'ca.canonical_ru' : 'ca.canonical_en';
    const promptCol = locale === 'ru' ? 'q.prompt_ru' : 'q.prompt_en';

    const trapRow = db
      .prepare(
        `SELECT ${labelCol} AS label, ${countCol} AS cnt, ${promptCol} AS prompt
         FROM canonical_answers ca
         JOIN questions q ON q.id = ca.question_id
         WHERE ${countCol} > 0
         ORDER BY ${countCol} DESC
         LIMIT 1`,
      )
      .get() as { label: string; cnt: number; prompt: string } | undefined;

    const gemRow = db
      .prepare(
        `SELECT ${labelCol} AS label, ${countCol} AS cnt, ${promptCol} AS prompt
         FROM canonical_answers ca
         JOIN questions q ON q.id = ca.question_id
         WHERE ${countCol} > 0
         ORDER BY ${countCol} ASC, ca.id DESC
         LIMIT 1`,
      )
      .get() as { label: string; cnt: number; prompt: string } | undefined;

    const totalAnswers = Number(subAgg.total_answers ?? 0);
    const seraphRatePct =
      totalAnswers > 0
        ? Math.round((Number(subAgg.ghost_count ?? 0) / totalAnswers) * 100)
        : 0;
    const burnedRatePct =
      totalAnswers > 0
        ? Math.round((Number(subAgg.burned_count ?? 0) / totalAnswers) * 100)
        : 0;

    return {
      completedCount: Number(row.completed_count ?? 0),
      avgGrace: Number(row.avg_grace ?? 0),
      avgSin: Number(row.avg_sin ?? 0),
      topGrace: Number(row.top_grace ?? 0),
      community: {
        totalSoulsJudged: Number(sessionAgg.total_souls ?? 0),
        totalAnswersSubmitted: totalAnswers,
        seraphRatePct,
        burnedRatePct,
        maxStreakRecord: Number(sessionAgg.max_streak_record ?? 0),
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
    const db = this.getDb();
    db.prepare(
      `INSERT INTO user_profiles (user_id, display_name, avatar_url, linked_anon_id, updated_at)
       VALUES (?, ?, ?, ?, datetime('now'))
       ON CONFLICT(user_id) DO UPDATE SET
         display_name = excluded.display_name,
         avatar_url = excluded.avatar_url,
         updated_at = datetime('now')`,
    ).run(params.userId, params.displayName, params.avatarUrl, params.anonId);

    const row = db
      .prepare('SELECT linked_anon_id FROM user_profiles WHERE user_id = ?')
      .get(params.userId) as { linked_anon_id: string } | undefined;

    return {
      linkedAnonId: row?.linked_anon_id ?? params.anonId,
    };
  }

  async getAccountProfile(params: {
    anonId: string;
    userId?: string | null;
  }) {
    await this.ensureInitialized();
    const db = this.getDb();
    const profileKey = params.userId || `anon:${params.anonId}`;
    const prof = db
      .prepare(
        `SELECT display_name, bio, avatar_url, linked_anon_id
         FROM user_profiles
         WHERE user_id = ?`,
      )
      .get(profileKey) as
      | {
          display_name: string;
          bio: string;
          avatar_url: string | null;
          linked_anon_id: string;
        }
      | undefined;

    const targetAnonId = prof?.linked_anon_id ?? params.anonId;
    const st = db
      .prepare(
        `SELECT
          COUNT(*) AS started,
          COALESCE(SUM(CASE WHEN completed_at IS NOT NULL THEN 1 ELSE 0 END), 0) AS completed,
          COALESCE(SUM(total_stealth), 0) AS total_grace,
          COALESCE(MAX(total_stealth), 0) AS best_grace,
          COALESCE(ROUND(AVG(CASE WHEN completed_at IS NOT NULL THEN threat_level END), 0), 0) AS avg_sin
         FROM player_sessions
         WHERE anon_id = ?`,
      )
      .get(targetAnonId) as {
      started: number;
      completed: number;
      total_grace: number;
      best_grace: number;
      avg_sin: number;
    };

    return {
      displayName: prof?.display_name ?? '',
      bio: prof?.bio ?? '',
      avatarUrl: prof?.avatar_url ?? null,
      gamesStarted: Number(st.started ?? 0),
      gamesCompleted: Number(st.completed ?? 0),
      totalGrace: Number(st.total_grace ?? 0),
      bestGrace: Number(st.best_grace ?? 0),
      avgSin: Number(st.avg_sin ?? 0),
    };
  }

  async updateAccountProfile(params: {
    anonId: string;
    userId?: string | null;
    displayName: string;
    bio: string;
  }) {
    await this.ensureInitialized();
    const db = this.getDb();
    const profileKey = params.userId || `anon:${params.anonId}`;
    const cleanName = params.displayName.trim().slice(0, 40);
    const cleanBio = params.bio.trim().slice(0, 160);

    db.prepare(
      `INSERT INTO user_profiles (user_id, display_name, bio, linked_anon_id, updated_at)
       VALUES (?, ?, ?, ?, datetime('now'))
       ON CONFLICT(user_id) DO UPDATE SET
         display_name = excluded.display_name,
         bio = excluded.bio,
         updated_at = datetime('now')`,
    ).run(profileKey, cleanName, cleanBio, params.anonId);

    return { displayName: cleanName, bio: cleanBio };
  }

  async getLeaderboard(params: {
    setId: number;
    locale: Locale;
    anonId?: string | null;
    limit?: number;
  }) {
    await this.ensureInitialized();
    const db = this.getDb();
    const limit = Math.min(Math.max(params.limit ?? 20, 1), 50);

    const dailyRows = db
      .prepare(
        `SELECT
          ps.anon_id,
          ps.total_stealth,
          ps.threat_level,
          ps.max_streak,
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
         WHERE ps.set_id = ? AND ps.locale = ? AND ps.completed_at IS NOT NULL
         ORDER BY ps.total_stealth DESC, ps.threat_level ASC, ps.completed_at ASC
         LIMIT ?`,
      )
      .all(params.setId, params.locale, limit) as Array<{
      anon_id: string;
      total_stealth: number;
      threat_level: number;
      max_streak: number;
      display_name: string | null;
      avatar_url: string | null;
    }>;

    const allTimeRows = db
      .prepare(
        `SELECT
          ps.anon_id,
          SUM(ps.total_stealth) AS total_grace,
          ROUND(AVG(ps.threat_level), 0) AS avg_sin,
          MAX(ps.max_streak) AS best_streak,
          COUNT(*) AS games_completed,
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
         WHERE ps.locale = ? AND ps.completed_at IS NOT NULL
         GROUP BY ps.anon_id
         ORDER BY total_grace DESC, avg_sin ASC
         LIMIT ?`,
      )
      .all(params.locale, limit) as Array<{
      anon_id: string;
      total_grace: number;
      avg_sin: number;
      best_streak: number;
      games_completed: number;
      display_name: string | null;
      avatar_url: string | null;
    }>;

    const fallbackName = (anonId: string) =>
      `${params.locale === 'ru' ? 'Душа' : 'Soul'} #${anonId.slice(-4).toUpperCase()}`;

    const daily = dailyRows.map((r, idx) => ({
      rank: idx + 1,
      anonId: r.anon_id,
      displayName: r.display_name?.trim() || fallbackName(r.anon_id),
      avatarUrl: r.avatar_url ?? null,
      totalGrace: Number(r.total_stealth),
      threatLevel: Number(r.threat_level),
      maxStreak: Number(r.max_streak),
      isCurrentUser: Boolean(params.anonId && r.anon_id === params.anonId),
    }));

    const allTime = allTimeRows.map((r, idx) => ({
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
      const myDaily = db
        .prepare(
          `SELECT total_stealth FROM player_sessions
           WHERE set_id = ? AND locale = ? AND anon_id = ? AND completed_at IS NOT NULL`,
        )
        .get(params.setId, params.locale, params.anonId) as { total_stealth: number } | undefined;
      if (myDaily) {
        const higher = db
          .prepare(
            `SELECT COUNT(*) AS cnt FROM player_sessions
             WHERE set_id = ? AND locale = ? AND completed_at IS NOT NULL AND total_stealth > ?`,
          )
          .get(params.setId, params.locale, myDaily.total_stealth) as { cnt: number };
        myDailyRank = Number(higher.cnt) + 1;
      }

      const myTotal = db
        .prepare(
          `SELECT SUM(total_stealth) AS total_grace FROM player_sessions
           WHERE locale = ? AND anon_id = ? AND completed_at IS NOT NULL`,
        )
        .get(params.locale, params.anonId) as { total_grace: number | null } | undefined;
      if (myTotal?.total_grace !== null && myTotal?.total_grace !== undefined) {
        const higherAll = db
          .prepare(
            `SELECT COUNT(*) AS cnt FROM (
               SELECT anon_id, SUM(total_stealth) AS total_grace
               FROM player_sessions
               WHERE locale = ? AND completed_at IS NOT NULL
               GROUP BY anon_id
               HAVING total_grace > ?
             )`,
          )
          .get(params.locale, myTotal.total_grace) as { cnt: number };
        myAllTimeRank = Number(higherAll.cnt) + 1;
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
    const db = this.getDb();
    let code = this.generateRoomCode();
    for (let i = 0; i < 5; i += 1) {
      const exists = db.prepare('SELECT 1 FROM rooms WHERE code = ?').get(code);
      if (!exists) break;
      code = this.generateRoomCode();
    }

    db.prepare(
      `INSERT INTO rooms (code, set_id, case_number, locale, host_anon_id, status)
       VALUES (?, ?, ?, ?, ?, 'waiting')`,
    ).run(code, params.setId, params.caseNumber, params.locale, params.hostAnonId);

    db.prepare(
      `INSERT INTO room_members (room_code, anon_id, display_name, avatar_url, is_ready)
       VALUES (?, ?, ?, ?, 1)
       ON CONFLICT(room_code, anon_id) DO UPDATE SET
         display_name = excluded.display_name,
         avatar_url = excluded.avatar_url,
         is_ready = 1`,
    ).run(
      code,
      params.hostAnonId,
      (params.displayName ?? '').trim().slice(0, 40),
      params.avatarUrl ?? null,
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
    const db = this.getDb();
    const cleanCode = params.code.trim().toUpperCase().slice(0, 12);
    const room = db
      .prepare('SELECT code, host_anon_id FROM rooms WHERE code = ?')
      .get(cleanCode) as { code: string; host_anon_id: string } | undefined;
    if (!room) return null;

    const isHost = room.host_anon_id === params.anonId ? 1 : 0;
    db.prepare(
      `INSERT INTO room_members (room_code, anon_id, display_name, avatar_url, is_ready)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(room_code, anon_id) DO UPDATE SET
         display_name = CASE WHEN excluded.display_name <> '' THEN excluded.display_name ELSE room_members.display_name END,
         avatar_url = COALESCE(excluded.avatar_url, room_members.avatar_url)`,
    ).run(
      cleanCode,
      params.anonId,
      (params.displayName ?? '').trim().slice(0, 40),
      params.avatarUrl ?? null,
      isHost,
    );

    return this.getRoomState(cleanCode);
  }

  async setRoomReady(params: { code: string; anonId: string; isReady: boolean }) {
    await this.ensureInitialized();
    const db = this.getDb();
    const cleanCode = params.code.trim().toUpperCase().slice(0, 12);
    db.prepare(
      `UPDATE room_members SET is_ready = ? WHERE room_code = ? AND anon_id = ?`,
    ).run(params.isReady ? 1 : 0, cleanCode, params.anonId);
    return this.getRoomState(cleanCode);
  }

  async startRoom(params: { code: string; hostAnonId: string }) {
    await this.ensureInitialized();
    const db = this.getDb();
    const cleanCode = params.code.trim().toUpperCase().slice(0, 12);
    const res = db
      .prepare(
        `UPDATE rooms
         SET status = 'started', started_at = COALESCE(started_at, datetime('now'))
         WHERE code = ? AND host_anon_id = ?`,
      )
      .run(cleanCode, params.hostAnonId);
    if (res.changes === 0) {
      const existing = await this.getRoomState(cleanCode);
      return existing;
    }
    return this.getRoomState(cleanCode);
  }

  async getRoomState(code: string) {
    await this.ensureInitialized();
    const db = this.getDb();
    const cleanCode = code.trim().toUpperCase().slice(0, 12);
    const room = db
      .prepare(
        `SELECT code, set_id, case_number, locale, host_anon_id, status, mode, current_round, round_phase, round_deadline_at, streamer_verdict_json, started_at, created_at
         FROM rooms WHERE code = ?`,
      )
      .get(cleanCode) as
      | {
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
        }
      | undefined;
    if (!room) return null;

    const rows = db
      .prepare(
        `SELECT
          rm.anon_id,
          rm.display_name,
          rm.avatar_url,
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
          COALESCE(ps.total_stealth, 0) AS total_grace,
          COALESCE(ps.threat_level, 0) AS threat_level,
          CASE WHEN ps.completed_at IS NOT NULL THEN 1 ELSE 0 END AS completed,
          COALESCE((SELECT COUNT(*) FROM round_submissions rs WHERE rs.session_id = ps.id), 0) AS rounds_completed
         FROM room_members rm
         LEFT JOIN player_sessions ps
           ON ps.anon_id = rm.anon_id AND ps.set_id = ? AND ps.locale = ?
         WHERE rm.room_code = ?
         ORDER BY
           CASE WHEN rm.anon_id = ? THEN 0 ELSE 1 END,
           COALESCE(ps.total_stealth, 0) DESC,
           rm.joined_at ASC`,
      )
      .all(room.set_id, room.locale, room.code, room.host_anon_id) as Array<{
      anon_id: string;
      resolved_name: string;
      resolved_avatar: string | null;
      is_ready: number;
      total_grace: number;
      threat_level: number;
      completed: number;
      rounds_completed: number;
    }>;

    const fallbackName = (anonId: string) =>
      `${room.locale === 'ru' ? 'Душа' : 'Soul'} #${anonId.slice(-4).toUpperCase()}`;

    let streamerChatTraps: RoomState['streamerChatTraps'];
    let streamerTotalChatVotes: number | undefined;
    if (room.mode === 'streamer' && room.current_round > 0) {
      const chatVotes = db
        .prepare(
          `SELECT canonical_answer_id, canonical_label, COUNT(*) as cnt
           FROM streamer_chat_answers
           WHERE room_code = ? AND round_index = ?
           GROUP BY canonical_answer_id, canonical_label
           ORDER BY cnt DESC`,
        )
        .all(room.code, room.current_round) as Array<{
        canonical_answer_id: number | null;
        canonical_label: string;
        cnt: number;
      }>;
      const totalVotes = chatVotes.reduce((sum, v) => sum + Number(v.cnt), 0);
      streamerTotalChatVotes = totalVotes;
      streamerChatTraps = chatVotes.slice(0, 3).map((v) => ({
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
      members: rows.map((r) => ({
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
    const db = this.getDb();
    const futureRow = db
      .prepare(`SELECT COUNT(*) AS cnt FROM daily_sets WHERE date_utc >= ?`)
      .get(todayUtc) as { cnt: number };
    const maxRow = db
      .prepare(
        `SELECT COALESCE(MAX(case_number), 0) AS max_case, MAX(date_utc) AS max_date FROM daily_sets`,
      )
      .get() as { max_case: number; max_date: string | null };
    const recentRows = db
      .prepare(`SELECT theme_en FROM daily_sets ORDER BY case_number DESC LIMIT 12`)
      .all() as Array<{ theme_en: string }>;

    const baseDate =
      maxRow.max_date && maxRow.max_date > todayUtc ? maxRow.max_date : todayUtc;
    const d = new Date(`${baseDate}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 1);
    const nextDateUtc = d.toISOString().slice(0, 10);

    return {
      futureSetsCount: Number(futureRow.cnt ?? 0),
      nextCaseNumber: Number(maxRow.max_case ?? 0) + 1,
      nextDateUtc,
      recentThemes: recentRows.map((r) => r.theme_en),
    };
  }

  async createGeneratedDailySet(input: import('./types').GeneratedDailySetInput) {
    await this.ensureInitialized();
    const db = this.getDb();
    db.exec('BEGIN');
    try {
      const insertSet = db
        .prepare(
          `INSERT INTO daily_sets (case_number, date_utc, theme_en, theme_ru, published)
           VALUES (?, ?, ?, ?, 1)`,
        )
        .run(input.caseNumber, input.dateUtc, input.themeEn, input.themeRu);
      const setId = Number(insertSet.lastInsertRowid);

      const insertQ = db.prepare(
        `INSERT INTO questions (set_id, round_index, prompt_en, prompt_ru, hint_en, hint_ru, category_type)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      );
      const insertAns = db.prepare(
        `INSERT INTO canonical_answers
          (question_id, canonical_en, canonical_ru, synonyms_en, synonyms_ru, prior_en, prior_ru)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      );

      for (const q of input.questions) {
        const qRes = insertQ.run(
          setId,
          q.roundIndex,
          q.promptEn,
          q.promptRu,
          q.hintEn,
          q.hintRu,
          q.categoryType,
        );
        const questionId = Number(qRes.lastInsertRowid);
        for (const a of q.answers) {
          insertAns.run(
            questionId,
            a.canonicalEn,
            a.canonicalRu,
            JSON.stringify(a.synonymsEn),
            JSON.stringify(a.synonymsRu),
            a.priorEn,
            a.priorRu,
          );
        }
      }

      db.exec('COMMIT');
      return {
        id: setId,
        caseNumber: input.caseNumber,
        dateUtc: input.dateUtc,
        themeEn: input.themeEn,
        themeRu: input.themeRu,
        published: true,
      };
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  async getTopUnmatchedInputs(limit = 50, minHits = 2) {
    await this.ensureInitialized();
    const db = this.getDb();
    const rows = db
      .prepare(
        `SELECT u.id, u.question_id, u.lang, u.normalized_input, u.raw_sample, u.hit_count,
                q.prompt_en, q.prompt_ru
         FROM unmatched_inputs u
         JOIN questions q ON q.id = u.question_id
         WHERE u.hit_count >= ?
         ORDER BY u.hit_count DESC, u.last_seen_at DESC
         LIMIT ?`,
      )
      .all(minHits, limit) as Array<{
      id: number;
      question_id: number;
      lang: Locale;
      normalized_input: string;
      raw_sample: string;
      hit_count: number;
      prompt_en: string;
      prompt_ru: string;
    }>;

    const getCanonicals = db.prepare(
      `SELECT id, canonical_en, canonical_ru FROM canonical_answers WHERE question_id = ?`,
    );

    return rows.map((r) => {
      const canonicals = getCanonicals.all(r.question_id) as Array<{
        id: number;
        canonical_en: string;
        canonical_ru: string;
      }>;
      return {
        id: r.id,
        questionId: r.question_id,
        lang: r.lang,
        normalizedInput: r.normalized_input,
        rawSample: r.raw_sample,
        hitCount: r.hit_count,
        promptEn: r.prompt_en,
        promptRu: r.prompt_ru,
        existingCanonicals: canonicals.map((c) => ({
          id: c.id,
          canonicalEn: c.canonical_en,
          canonicalRu: c.canonical_ru,
        })),
      };
    });
  }

  async applyCurationActions(actions: import('./types').CurationAction[]) {
    await this.ensureInitialized();
    const db = this.getDb();
    let synonymsAdded = 0;
    let answersCreated = 0;
    let rejected = 0;

    db.exec('BEGIN');
    try {
      for (const act of actions) {
        if (act.type === 'add_synonym') {
          const col = act.lang === 'ru' ? 'synonyms_ru' : 'synonyms_en';
          const row = db
            .prepare(`SELECT ${col} AS syns FROM canonical_answers WHERE id = ?`)
            .get(act.canonicalAnswerId) as { syns: string } | undefined;
          if (row) {
            const list = JSON.parse(row.syns || '[]') as string[];
            if (!list.some((s) => s.toLowerCase() === act.synonym.toLowerCase())) {
              list.push(act.synonym);
              db.prepare(`UPDATE canonical_answers SET ${col} = ? WHERE id = ?`).run(
                JSON.stringify(list),
                act.canonicalAnswerId,
              );
              synonymsAdded += 1;
            }
          }
          db.prepare(`DELETE FROM unmatched_inputs WHERE id = ?`).run(act.unmatchedId);
        } else if (act.type === 'create_answer') {
          db.prepare(
            `INSERT OR IGNORE INTO canonical_answers
              (question_id, canonical_en, canonical_ru, synonyms_en, synonyms_ru, prior_en, prior_ru)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
          ).run(
            act.questionId,
            act.canonicalEn,
            act.canonicalRu,
            JSON.stringify(act.synonymsEn),
            JSON.stringify(act.synonymsRu),
            act.priorEn,
            act.priorRu,
          );
          answersCreated += 1;
          db.prepare(`DELETE FROM unmatched_inputs WHERE id = ?`).run(act.unmatchedId);
        } else if (act.type === 'reject') {
          db.prepare(`DELETE FROM unmatched_inputs WHERE id = ?`).run(act.unmatchedId);
          rejected += 1;
        }
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    return { synonymsAdded, answersCreated, rejected };
  }

  async getAppSetting(key: string): Promise<string | null> {
    await this.ensureInitialized();
    const db = this.getDb();
    db.exec(`
      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `);
    const row = db
      .prepare(`SELECT value FROM app_settings WHERE key = ?`)
      .get(key) as { value: string } | undefined;
    return row?.value ?? null;
  }

  async setAppSetting(key: string, value: string): Promise<void> {
    await this.ensureInitialized();
    const db = this.getDb();
    db.exec(`
      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `);
    db.prepare(
      `INSERT INTO app_settings (key, value, updated_at)
       VALUES (?, ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
    ).run(key, value);
  }

  async createGhostDuel(params: {
    sessionId: number;
    creatorName: string;
  }): Promise<GhostDuelRecord | null> {
    await this.ensureInitialized();
    const db = this.getDb();
    const sessionRow = db
      .prepare(`SELECT * FROM player_sessions WHERE id = ?`)
      .get(params.sessionId) as Record<string, unknown> | undefined;
    if (!sessionRow) return null;

    const session = this.mapSession(sessionRow);
    const setRow = db
      .prepare(`SELECT case_number FROM daily_sets WHERE id = ?`)
      .get(session.setId) as { case_number: number } | undefined;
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

    db.prepare(
      `INSERT INTO ghost_duels (id, set_id, case_number, locale, creator_name, total_grace, threat_level, agent_rank, rounds_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      session.setId,
      setRow.case_number,
      session.locale,
      creatorName,
      session.totalStealth,
      session.threatLevel,
      agentRank,
      JSON.stringify(rounds),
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
    const db = this.getDb();
    const cleanId = id.trim().toUpperCase().slice(0, 16);
    const row = db
      .prepare(`SELECT * FROM ghost_duels WHERE id = ?`)
      .get(cleanId) as Record<string, unknown> | undefined;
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
    const db = this.getDb();
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let attempt = 0; attempt < 10; attempt++) {
      let candidate = 'LIVE-';
      for (let i = 0; i < 4; i++) {
        candidate += alphabet[Math.floor(Math.random() * alphabet.length)];
      }
      const exists = db.prepare(`SELECT 1 FROM rooms WHERE code = ?`).get(candidate);
      if (!exists) {
        code = candidate;
        break;
      }
    }
    if (!code) code = `LIVE-${Date.now().toString(36).slice(-4).toUpperCase()}`;

    db.prepare(
      `INSERT INTO rooms (code, set_id, case_number, locale, host_anon_id, status, mode, current_round, round_phase, started_at)
       VALUES (?, ?, ?, ?, ?, 'started', 'streamer', 1, 'waiting', datetime('now'))`,
    ).run(code, params.setId, params.caseNumber, params.locale, params.hostAnonId);

    db.prepare(
      `INSERT OR IGNORE INTO room_members (room_code, anon_id, display_name, avatar_url, is_ready)
       VALUES (?, ?, ?, ?, 1)`,
    ).run(code, params.hostAnonId, params.displayName?.trim() ?? '', params.avatarUrl ?? null);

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
    const db = this.getDb();
    const cleanCode = params.code.trim().toUpperCase().slice(0, 12);
    const room = db
      .prepare(`SELECT host_anon_id FROM rooms WHERE code = ?`)
      .get(cleanCode) as { host_anon_id: string } | undefined;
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

    db.prepare(
      `UPDATE rooms
       SET current_round = ?, round_phase = ?, round_deadline_at = ?, streamer_verdict_json = ?
       WHERE code = ?`,
    ).run(
      params.roundIndex,
      params.phase,
      params.deadlineAt ?? null,
      verdictJson,
      cleanCode,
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
    const db = this.getDb();
    const cleanCode = params.code.trim().toUpperCase().slice(0, 12);
    const room = db
      .prepare(`SELECT code, round_phase, current_round FROM rooms WHERE code = ?`)
      .get(cleanCode) as { code: string; round_phase: string; current_round: number } | undefined;
    if (!room) return null;

    db.prepare(
      `INSERT INTO streamer_chat_answers (room_code, round_index, anon_id, display_name, raw_input, canonical_answer_id, canonical_label)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(room_code, round_index, anon_id) DO UPDATE SET
         raw_input = excluded.raw_input,
         canonical_answer_id = excluded.canonical_answer_id,
         canonical_label = excluded.canonical_label`,
    ).run(
      cleanCode,
      params.roundIndex,
      params.anonId,
      params.displayName?.trim() ?? '',
      params.rawInput.slice(0, 80),
      params.canonicalAnswerId,
      params.canonicalLabel,
    );

    return this.getRoomState(cleanCode);
  }

  async evaluateAndAwardTitles(anonId: string): Promise<{
    newlyAwarded: EarnedTitleRecord[];
    allTitles: EarnedTitleRecord[];
  }> {
    await this.ensureInitialized();
    const db = this.getDb();
    const newlyAwarded: EarnedTitleRecord[] = [];

    const rows = db
      .prepare(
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
         WHERE ps.anon_id = ?
           AND ps.completed_at IS NOT NULL
           AND rs.canonical_answer_id IS NOT NULL
           AND rs.effective_popularity IS NOT NULL`,
      )
      .all(anonId) as Array<{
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
    }>;

    const insertTitle = db.prepare(
      `INSERT OR IGNORE INTO earned_titles
        (anon_id, title_id, case_number, round_index, word_label, initial_popularity, settled_popularity)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );

    for (const r of rows) {
      const total = r.locale === 'ru' ? r.total_attempts_ru : r.total_attempts_en;
      const cnt = r.locale === 'ru' ? r.count_ru : r.count_en;
      const prior = r.locale === 'ru' ? r.prior_ru : r.prior_en;
      const settledPop = computeEffectivePopularity(cnt, total, prior);
      const initialPop = Number(r.effective_popularity);

      // Хранитель Тайны: < 0.5% (0.005)
      if (settledPop < 0.005) {
        const res = insertTitle.run(
          anonId,
          'secret_keeper',
          r.case_number,
          r.round_index,
          r.canonical_label,
          initialPop,
          settledPop,
        );
        if (res.changes > 0) {
          newlyAwarded.push({
            id: Number(res.lastInsertRowid),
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

      // Пророк: <= 2% initially, grew to >= 15% later
      if (initialPop <= 0.02 && settledPop >= 0.15) {
        const res = insertTitle.run(
          anonId,
          'prophet',
          r.case_number,
          r.round_index,
          r.canonical_label,
          initialPop,
          settledPop,
        );
        if (res.changes > 0) {
          newlyAwarded.push({
            id: Number(res.lastInsertRowid),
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
    const db = this.getDb();
    const rows = db
      .prepare(
        `SELECT id, anon_id, title_id, case_number, round_index, word_label, initial_popularity, settled_popularity, created_at
         FROM earned_titles
         WHERE anon_id = ?
         ORDER BY created_at DESC`,
      )
      .all(anonId) as Array<Record<string, unknown>>;

    return rows.map((r) => ({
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
    const db = this.getDb();

    const sessionRow = db
      .prepare(`SELECT * FROM player_sessions WHERE id = ?`)
      .get(params.sessionId) as Record<string, unknown> | undefined;
    if (!sessionRow) return null;
    if (sessionRow.appeal_used_round !== null && sessionRow.appeal_used_round !== undefined) {
      return null;
    }

    const subRow = db
      .prepare(`SELECT * FROM round_submissions WHERE session_id = ? AND round_index = ?`)
      .get(params.sessionId, params.roundIndex) as Record<string, unknown> | undefined;
    if (!subRow) return null;

    const questionId = Number(subRow.question_id);
    const oldStealth = Number(subRow.final_stealth);
    const oldThreatDelta = Number(subRow.threat_delta);

    db.exec('BEGIN IMMEDIATE');
    try {
      let resolvedCanonicalId = params.matchedCanonicalId;
      let resolvedLabel: string | null = params.rawInput.trim();

      if (params.granted) {
        const synCol = params.locale === 'ru' ? 'synonyms_ru' : 'synonyms_en';
        const labelCol = params.locale === 'ru' ? 'canonical_ru' : 'canonical_en';
        const countCol = params.locale === 'ru' ? 'count_ru' : 'count_en';

        if (resolvedCanonicalId) {
          const ca = db
            .prepare(`SELECT ${labelCol} AS lbl, ${synCol} AS syns FROM canonical_answers WHERE id = ?`)
            .get(resolvedCanonicalId) as { lbl: string; syns: string } | undefined;
          if (ca) {
            resolvedLabel = ca.lbl;
            const list = JSON.parse(ca.syns || '[]') as string[];
            if (!list.some((s) => s.toLowerCase() === params.rawInput.trim().toLowerCase())) {
              list.push(params.rawInput.trim());
              db.prepare(`UPDATE canonical_answers SET ${synCol} = ?, ${countCol} = ${countCol} + 1 WHERE id = ?`).run(
                JSON.stringify(list),
                resolvedCanonicalId,
              );
            } else {
              db.prepare(`UPDATE canonical_answers SET ${countCol} = ${countCol} + 1 WHERE id = ?`).run(
                resolvedCanonicalId,
              );
            }
          }
        } else {
          const enLabel = (params.newCanonicalEn || params.rawInput).trim();
          const ruLabel = (params.newCanonicalRu || params.rawInput).trim();
          resolvedLabel = params.locale === 'ru' ? ruLabel : enLabel;
          const ins = db
            .prepare(
              `INSERT OR IGNORE INTO canonical_answers
                (question_id, canonical_en, canonical_ru, synonyms_en, synonyms_ru, prior_en, prior_ru, count_en, count_ru)
               VALUES (?, ?, ?, ?, ?, 0.008, 0.008, ?, ?)`,
            )
            .run(
              questionId,
              enLabel,
              ruLabel,
              JSON.stringify([params.rawInput.trim()]),
              JSON.stringify([params.rawInput.trim()]),
              params.locale === 'en' ? 1 : 0,
              params.locale === 'ru' ? 1 : 0,
            );
          if (ins.changes > 0) {
            resolvedCanonicalId = Number(ins.lastInsertRowid);
          }
        }

        const newTotalGrace = Math.max(0, Number(sessionRow.total_stealth) - oldStealth + params.bonusGrace);
        const newThreat = Math.max(0, Number(sessionRow.threat_level) - Math.max(0, oldThreatDelta));

        db.prepare(
          `UPDATE round_submissions
           SET canonical_answer_id = ?, canonical_label = ?, effective_popularity = 0.008,
               base_stealth = ?, final_stealth = ?, threat_delta = 0, tier = 'GHOST'
           WHERE id = ?`,
        ).run(
          resolvedCanonicalId,
          resolvedLabel,
          params.bonusGrace,
          params.bonusGrace,
          Number(subRow.id),
        );

        db.prepare(
          `UPDATE player_sessions
           SET total_stealth = ?, threat_level = ?, appeal_used_round = ?
           WHERE id = ?`,
        ).run(newTotalGrace, newThreat, params.roundIndex, params.sessionId);
      } else {
        const newThreat = Math.min(100, Number(sessionRow.threat_level) + params.extraSin);
        db.prepare(
          `UPDATE round_submissions
           SET threat_delta = threat_delta + ?
           WHERE id = ?`,
        ).run(params.extraSin, Number(subRow.id));

        db.prepare(
          `UPDATE player_sessions
           SET threat_level = ?, appeal_used_round = ?
           WHERE id = ?`,
        ).run(newThreat, params.roundIndex, params.sessionId);
      }

      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    const updatedSession = db
      .prepare(`SELECT * FROM player_sessions WHERE id = ?`)
      .get(params.sessionId) as Record<string, unknown>;
    const updatedSub = db
      .prepare(`SELECT * FROM round_submissions WHERE id = ?`)
      .get(Number(subRow.id)) as Record<string, unknown>;

    return {
      session: this.mapSession(updatedSession),
      submission: this.mapSubmission(updatedSub),
    };
  }
}
