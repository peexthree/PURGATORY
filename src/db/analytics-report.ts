import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Pool } from 'pg';

function resolveDbPath(): string {
  return process.env.SQLITE_DB_PATH ?? path.join(process.cwd(), 'data', 'redacted.db');
}

function renderReport(params: {
  source: string;
  started: number;
  completed: number;
  avgGrace: number;
  avgSin: number;
  rounds: { round_index: number; cnt: number; burned_cnt: number }[];
  events: { event_name: string; cnt: number }[];
  unmatchedUnique: number;
  unmatchedHits: number;
}): void {
  const completionRate =
    params.started > 0 ? ((params.completed / params.started) * 100).toFixed(1) : '0.0';

  console.log(`\nPURGATORY // FUNNEL & TELEMETRY REPORT (${params.source})`);
  console.log(`==================================================`);
  console.log(`Sessions Started   : ${params.started}`);
  console.log(`Sessions Completed : ${params.completed} (${completionRate}%)`);
  console.log(`Avg Final Grace    : ${params.avgGrace}`);
  console.log(`Avg Final Sin      : ${params.avgSin}%`);

  if (params.rounds.length > 0) {
    console.log(`\nSubmissions by Round:`);
    for (const r of params.rounds) {
      const burnPct = r.cnt > 0 ? ((r.burned_cnt / r.cnt) * 100).toFixed(1) : '0.0';
      console.log(`  Round 0${r.round_index}: ${r.cnt} submissions (${burnPct}% BURNED)`);
    }
  }

  console.log(`\nViral & Duel Funnel Events:`);
  if (params.events.length === 0) {
    console.log(`  (no funnel events recorded yet)`);
  } else {
    for (const e of params.events) {
      console.log(`  ${e.event_name}: ${e.cnt}`);
    }
  }

  console.log(
    `\nUnmatched Inputs   : ${params.unmatchedUnique} unique (${params.unmatchedHits} total misses)\n`,
  );
}

async function runPostgres(pgUrl: string): Promise<void> {
  const isLocal = pgUrl.includes('localhost') || pgUrl.includes('127.0.0.1');
  const pool = new Pool({
    connectionString: pgUrl,
    max: 2,
    ssl: isLocal ? undefined : { rejectUnauthorized: false },
  });

  try {
    const totalsRes = await pool.query<{
      sessions_started: string;
      sessions_completed: string;
      avg_grace: string;
      avg_sin: string;
    }>(`
      SELECT
        COUNT(*)::text AS sessions_started,
        COALESCE(SUM(CASE WHEN completed_at IS NOT NULL THEN 1 ELSE 0 END), 0)::text AS sessions_completed,
        COALESCE(ROUND(AVG(CASE WHEN completed_at IS NOT NULL THEN total_stealth END), 0), 0)::text AS avg_grace,
        COALESCE(ROUND(AVG(CASE WHEN completed_at IS NOT NULL THEN threat_level END), 1), 0)::text AS avg_sin
      FROM player_sessions
    `);
    const totals = totalsRes.rows[0];

    const roundsRes = await pool.query<{
      round_index: number;
      cnt: string;
      burned_cnt: string;
    }>(`
      SELECT round_index, COUNT(*)::text AS cnt,
        COALESCE(SUM(CASE WHEN tier = 'BURNED' THEN 1 ELSE 0 END), 0)::text AS burned_cnt
      FROM round_submissions
      GROUP BY round_index
      ORDER BY round_index ASC
    `);

    const eventsRes = await pool.query<{ event_name: string; cnt: string }>(`
      SELECT event_name, COUNT(*)::text AS cnt
      FROM funnel_events
      GROUP BY event_name
      ORDER BY COUNT(*) DESC
    `);

    const unmatchedRes = await pool.query<{ cnt: string; hits: string }>(`
      SELECT COUNT(*)::text AS cnt, COALESCE(SUM(hit_count), 0)::text AS hits
      FROM unmatched_inputs
    `);
    const unmatched = unmatchedRes.rows[0];

    renderReport({
      source: 'POSTGRES',
      started: Number(totals?.sessions_started ?? 0),
      completed: Number(totals?.sessions_completed ?? 0),
      avgGrace: Number(totals?.avg_grace ?? 0),
      avgSin: Number(totals?.avg_sin ?? 0),
      rounds: roundsRes.rows.map((r) => ({
        round_index: Number(r.round_index),
        cnt: Number(r.cnt),
        burned_cnt: Number(r.burned_cnt),
      })),
      events: eventsRes.rows.map((e) => ({
        event_name: e.event_name,
        cnt: Number(e.cnt),
      })),
      unmatchedUnique: Number(unmatched?.cnt ?? 0),
      unmatchedHits: Number(unmatched?.hits ?? 0),
    });
  } finally {
    await pool.end();
  }
}

function runSqlite(): void {
  const db = new DatabaseSync(resolveDbPath());
  db.exec('PRAGMA busy_timeout = 5000;');

  try {
    const totals = db
      .prepare(
        `SELECT
          COUNT(*) AS sessions_started,
          SUM(CASE WHEN completed_at IS NOT NULL THEN 1 ELSE 0 END) AS sessions_completed,
          ROUND(AVG(CASE WHEN completed_at IS NOT NULL THEN total_stealth END), 0) AS avg_grace,
          ROUND(AVG(CASE WHEN completed_at IS NOT NULL THEN threat_level END), 1) AS avg_sin
        FROM player_sessions`,
      )
      .get() as {
      sessions_started: number;
      sessions_completed: number | null;
      avg_grace: number | null;
      avg_sin: number | null;
    };

    const roundCounts = db
      .prepare(
        `SELECT round_index, COUNT(*) AS cnt,
          SUM(CASE WHEN tier = 'BURNED' THEN 1 ELSE 0 END) AS burned_cnt
         FROM round_submissions
         GROUP BY round_index
         ORDER BY round_index ASC`,
      )
      .all() as { round_index: number; cnt: number; burned_cnt: number }[];

    const hasFunnel = db
      .prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name='funnel_events'`)
      .get();

    const events = hasFunnel
      ? (db
          .prepare(
            `SELECT event_name, COUNT(*) AS cnt
             FROM funnel_events
             GROUP BY event_name
             ORDER BY cnt DESC`,
          )
          .all() as { event_name: string; cnt: number }[])
      : [];

    const unmatchedCount = db
      .prepare(`SELECT COUNT(*) AS cnt, COALESCE(SUM(hit_count), 0) AS hits FROM unmatched_inputs`)
      .get() as { cnt: number; hits: number };

    renderReport({
      source: 'SQLITE',
      started: Number(totals.sessions_started ?? 0),
      completed: Number(totals.sessions_completed ?? 0),
      avgGrace: Number(totals.avg_grace ?? 0),
      avgSin: Number(totals.avg_sin ?? 0),
      rounds: roundCounts,
      events,
      unmatchedUnique: Number(unmatchedCount.cnt ?? 0),
      unmatchedHits: Number(unmatchedCount.hits ?? 0),
    });
  } finally {
    db.close();
  }
}

async function main(): Promise<void> {
  const pgUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (pgUrl) {
    await runPostgres(pgUrl);
    return;
  }
  runSqlite();
}

main().catch((err) => {
  console.error('[STATS FAILED]', err);
  process.exit(1);
});
