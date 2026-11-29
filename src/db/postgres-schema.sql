-- Production PostgreSQL DDL for REDACTED // ГРИФ: НОЛЬ
-- Mirrors the local SQLite schema with locale-isolated crowd pools (EN + RU),
-- unmatched input telemetry, and fuzzy confirmation rate-capping.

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
  ON player_sessions(set_id, locale, total_stealth)
  WHERE completed_at IS NOT NULL;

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
