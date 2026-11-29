import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

function resolveDbPath(): string {
  return process.env.SQLITE_DB_PATH ?? path.join(process.cwd(), 'data', 'redacted.db');
}

function main(): void {
  const db = new DatabaseSync(resolveDbPath());
  db.exec('PRAGMA busy_timeout = 5000;');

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

  const started = Number(totals.sessions_started ?? 0);
  const completed = Number(totals.sessions_completed ?? 0);
  const completionRate = started > 0 ? ((completed / started) * 100).toFixed(1) : '0.0';

  console.log(`\nPURGATORY // FUNNEL & TELEMETRY REPORT`);
  console.log(`======================================`);
  console.log(`Sessions Started   : ${started}`);
  console.log(`Sessions Completed : ${completed} (${completionRate}%)`);
  console.log(`Avg Final Grace    : ${totals.avg_grace ?? 0}`);
  console.log(`Avg Final Sin      : ${totals.avg_sin ?? 0}%`);

  const roundCounts = db
    .prepare(
      `SELECT round_index, COUNT(*) AS cnt,
        SUM(CASE WHEN tier = 'BURNED' THEN 1 ELSE 0 END) AS burned_cnt
       FROM round_submissions
       GROUP BY round_index
       ORDER BY round_index ASC`,
    )
    .all() as { round_index: number; cnt: number; burned_cnt: number }[];

  if (roundCounts.length > 0) {
    console.log(`\nSubmissions by Round:`);
    for (const r of roundCounts) {
      const burnPct = r.cnt > 0 ? ((r.burned_cnt / r.cnt) * 100).toFixed(1) : '0.0';
      console.log(`  Round 0${r.round_index}: ${r.cnt} submissions (${burnPct}% BURNED)`);
    }
  }

  const hasFunnel = db
    .prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name='funnel_events'`)
    .get();

  if (hasFunnel) {
    const events = db
      .prepare(
        `SELECT event_name, COUNT(*) AS cnt
         FROM funnel_events
         GROUP BY event_name
         ORDER BY cnt DESC`,
      )
      .all() as { event_name: string; cnt: number }[];

    console.log(`\nViral & Duel Funnel Events:`);
    if (events.length === 0) {
      console.log(`  (no funnel events recorded yet)`);
    } else {
      for (const e of events) {
        console.log(`  ${e.event_name}: ${e.cnt}`);
      }
    }
  }

  const unmatchedCount = db
    .prepare(`SELECT COUNT(*) AS cnt, COALESCE(SUM(hit_count), 0) AS hits FROM unmatched_inputs`)
    .get() as { cnt: number; hits: number };
  console.log(
    `\nUnmatched Inputs   : ${unmatchedCount.cnt} unique (${unmatchedCount.hits} total misses)\n`,
  );

  db.close();
}

main();
