import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Pool } from 'pg';

function resolveDbPath(): string {
  return process.env.SQLITE_DB_PATH ?? path.join(process.cwd(), 'data', 'redacted.db');
}

interface UnmatchedRow {
  id: number;
  question_id: number;
  case_number: number;
  round_index: number;
  lang: 'en' | 'ru';
  normalized_input: string;
  raw_sample: string;
  hit_count: number;
  last_seen_at: string;
  prompt_en: string;
  prompt_ru: string;
}

function printUsage(): void {
  console.log(`
PURGATORY // Unmatched Input Curation CLI (SQLite + Supabase PostgreSQL)
Usage:
  npm run curate
  npm run curate -- --min-hits 2 --limit 50
  npm run curate -- --add-synonym <questionId> <en|ru> "<canonicalLabel>" "<synonym>"
`);
}

function printRows(rows: UnmatchedRow[], minHits: number, sourceLabel: string): void {
  if (rows.length === 0) {
    console.log(`[CURATE:${sourceLabel}] No unmatched inputs found with hit_count >= ${minHits}.`);
    return;
  }

  console.log(`[CURATE:${sourceLabel}] Top ${rows.length} unmatched inputs (min_hits=${minHits}):\n`);
  for (const r of rows) {
    const prompt = r.lang === 'ru' ? r.prompt_ru : r.prompt_en;
    console.log(
      `  [${r.hit_count}x] Q#${r.question_id} (Case #${String(r.case_number).padStart(3, '0')} R${r.round_index}, ${r.lang.toUpperCase()}) "${r.raw_sample}" (norm: "${r.normalized_input}") -> ${prompt}`,
    );
  }
}

async function runPostgres(pgUrl: string, args: string[]): Promise<void> {
  const isLocal = pgUrl.includes('localhost') || pgUrl.includes('127.0.0.1');
  const pool = new Pool({
    connectionString: pgUrl,
    max: 2,
    ssl: isLocal ? undefined : { rejectUnauthorized: false },
  });

  try {
    const addIdx = args.indexOf('--add-synonym');
    if (addIdx !== -1) {
      const qId = Number(args[addIdx + 1]);
      const lang = args[addIdx + 2] as 'en' | 'ru';
      const canonical = args[addIdx + 3];
      const synonym = args[addIdx + 4];
      if (!Number.isInteger(qId) || (lang !== 'en' && lang !== 'ru') || !canonical || !synonym) {
        printUsage();
        process.exitCode = 1;
        return;
      }

      const colCanonical = lang === 'ru' ? 'canonical_ru' : 'canonical_en';
      const colSynonyms = lang === 'ru' ? 'synonyms_ru' : 'synonyms_en';
      const found = await pool.query<{ id: number; synonyms: string[] }>(
        `SELECT id, ${colSynonyms} AS synonyms
         FROM canonical_answers
         WHERE question_id = $1 AND LOWER(${colCanonical}) = LOWER($2)`,
        [qId, canonical],
      );

      const row = found.rows[0];
      if (!row) {
        console.error(
          `[CURATE ERROR] Canonical answer "${canonical}" not found for Q#${qId} (${lang}).`,
        );
        process.exitCode = 1;
        return;
      }

      const list = Array.isArray(row.synonyms) ? [...row.synonyms] : [];
      const trimmed = synonym.trim();
      if (!list.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
        list.push(trimmed);
        await pool.query(
          `UPDATE canonical_answers SET ${colSynonyms} = $1::jsonb WHERE id = $2`,
          [JSON.stringify(list), row.id],
        );
      }

      const deleted = await pool.query(
        `DELETE FROM unmatched_inputs
         WHERE question_id = $1 AND lang = $2 AND LOWER(raw_sample) = LOWER($3)`,
        [qId, lang, trimmed],
      );

      console.log(
        `[CURATE:POSTGRES OK] Added synonym "${trimmed}" -> "${canonical}" (Q#${qId}, ${lang}). Removed ${deleted.rowCount ?? 0} unmatched row(s).`,
      );
      return;
    }

    const minIdx = args.indexOf('--min-hits');
    const minHits = minIdx !== -1 ? Math.max(1, Number(args[minIdx + 1]) || 1) : 1;
    const limitIdx = args.indexOf('--limit');
    const limit = limitIdx !== -1 ? Math.max(1, Number(args[limitIdx + 1]) || 30) : 30;

    const res = await pool.query<UnmatchedRow>(
      `SELECT
        u.id,
        u.question_id,
        d.case_number,
        q.round_index,
        u.lang,
        u.normalized_input,
        u.raw_sample,
        u.hit_count,
        u.last_seen_at::text,
        q.prompt_en,
        q.prompt_ru
      FROM unmatched_inputs u
      JOIN questions q ON q.id = u.question_id
      JOIN daily_sets d ON d.id = q.set_id
      WHERE u.hit_count >= $1
      ORDER BY u.hit_count DESC, u.last_seen_at DESC
      LIMIT $2`,
      [minHits, limit],
    );

    printRows(res.rows, minHits, 'POSTGRES');
  } finally {
    await pool.end();
  }
}

function runSqlite(args: string[]): void {
  const db = new DatabaseSync(resolveDbPath());
  db.exec('PRAGMA busy_timeout = 5000;');

  try {
    const addIdx = args.indexOf('--add-synonym');
    if (addIdx !== -1) {
      const qId = Number(args[addIdx + 1]);
      const lang = args[addIdx + 2] as 'en' | 'ru';
      const canonical = args[addIdx + 3];
      const synonym = args[addIdx + 4];
      if (!Number.isInteger(qId) || (lang !== 'en' && lang !== 'ru') || !canonical || !synonym) {
        printUsage();
        process.exitCode = 1;
        return;
      }

      const colCanonical = lang === 'ru' ? 'canonical_ru' : 'canonical_en';
      const colSynonyms = lang === 'ru' ? 'synonyms_ru' : 'synonyms_en';
      const row = db
        .prepare(
          `SELECT id, ${colSynonyms} AS synonyms_json
           FROM canonical_answers
           WHERE question_id = ? AND LOWER(${colCanonical}) = LOWER(?)`,
        )
        .get(qId, canonical) as { id: number; synonyms_json: string } | undefined;

      if (!row) {
        console.error(
          `[CURATE ERROR] Canonical answer "${canonical}" not found for Q#${qId} (${lang}).`,
        );
        process.exitCode = 1;
        return;
      }

      const list = JSON.parse(row.synonyms_json) as string[];
      const trimmed = synonym.trim();
      if (!list.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
        list.push(trimmed);
        db.prepare(`UPDATE canonical_answers SET ${colSynonyms} = ? WHERE id = ?`).run(
          JSON.stringify(list),
          row.id,
        );
      }

      const deleted = db
        .prepare(
          `DELETE FROM unmatched_inputs
           WHERE question_id = ? AND lang = ? AND LOWER(raw_sample) = LOWER(?)`,
        )
        .run(qId, lang, trimmed);

      console.log(
        `[CURATE:SQLITE OK] Added synonym "${trimmed}" -> "${canonical}" (Q#${qId}, ${lang}). Removed ${deleted.changes} unmatched row(s).`,
      );
      return;
    }

    const minIdx = args.indexOf('--min-hits');
    const minHits = minIdx !== -1 ? Math.max(1, Number(args[minIdx + 1]) || 1) : 1;
    const limitIdx = args.indexOf('--limit');
    const limit = limitIdx !== -1 ? Math.max(1, Number(args[limitIdx + 1]) || 30) : 30;

    const rows = db
      .prepare(
        `SELECT
          u.id,
          u.question_id,
          d.case_number,
          q.round_index,
          u.lang,
          u.normalized_input,
          u.raw_sample,
          u.hit_count,
          u.last_seen_at,
          q.prompt_en,
          q.prompt_ru
        FROM unmatched_inputs u
        JOIN questions q ON q.id = u.question_id
        JOIN daily_sets d ON d.id = q.set_id
        WHERE u.hit_count >= ?
        ORDER BY u.hit_count DESC, u.last_seen_at DESC
        LIMIT ?`,
      )
      .all(minHits, limit) as unknown as UnmatchedRow[];

    printRows(rows, minHits, 'SQLITE');
  } finally {
    db.close();
  }
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    printUsage();
    return;
  }

  const pgUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (pgUrl) {
    await runPostgres(pgUrl, args);
    return;
  }

  runSqlite(args);
}

main().catch((err) => {
  console.error('[CURATE FAILED]', err);
  process.exit(1);
});
