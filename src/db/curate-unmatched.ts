import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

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
PURGATORY // Unmatched Input Curation CLI
Usage:
  npm run curate
  npm run curate -- --min-hits 2 --limit 50
  npm run curate -- --add-synonym <questionId> <en|ru> "<canonicalLabel>" "<synonym>"
`);
}

function listUnmatched(db: DatabaseSync, minHits: number, limit: number): void {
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

  if (rows.length === 0) {
    console.log(`[CURATE] No unmatched inputs found with hit_count >= ${minHits}.`);
    return;
  }

  console.log(`[CURATE] Top ${rows.length} unmatched inputs (min_hits=${minHits}):\n`);
  for (const r of rows) {
    const prompt = r.lang === 'ru' ? r.prompt_ru : r.prompt_en;
    console.log(
      `  [${r.hit_count}x] Q#${r.question_id} (Case #${String(r.case_number).padStart(3, '0')} R${r.round_index}, ${r.lang.toUpperCase()}) "${r.raw_sample}" (norm: "${r.normalized_input}") -> ${prompt}`,
    );
  }
}

function addSynonym(
  db: DatabaseSync,
  questionId: number,
  lang: 'en' | 'ru',
  canonicalLabel: string,
  synonym: string,
): void {
  const colCanonical = lang === 'ru' ? 'canonical_ru' : 'canonical_en';
  const colSynonyms = lang === 'ru' ? 'synonyms_ru' : 'synonyms_en';

  const row = db
    .prepare(
      `SELECT id, ${colSynonyms} AS synonyms_json
       FROM canonical_answers
       WHERE question_id = ? AND LOWER(${colCanonical}) = LOWER(?)`,
    )
    .get(questionId, canonicalLabel) as { id: number; synonyms_json: string } | undefined;

  if (!row) {
    console.error(
      `[CURATE ERROR] Canonical answer "${canonicalLabel}" not found for Q#${questionId} (${lang}).`,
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
    .run(questionId, lang, trimmed);

  console.log(
    `[CURATE OK] Added synonym "${trimmed}" -> "${canonicalLabel}" (Q#${questionId}, ${lang}). Removed ${deleted.changes} unmatched row(s).`,
  );
}

function main(): void {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    printUsage();
    return;
  }

  const db = new DatabaseSync(resolveDbPath());
  db.exec('PRAGMA busy_timeout = 5000;');

  const addIdx = args.indexOf('--add-synonym');
  if (addIdx !== -1) {
    const qId = Number(args[addIdx + 1]);
    const lang = args[addIdx + 2] as 'en' | 'ru';
    const canonical = args[addIdx + 3];
    const synonym = args[addIdx + 4];
    if (!Number.isInteger(qId) || (lang !== 'en' && lang !== 'ru') || !canonical || !synonym) {
      printUsage();
      process.exitCode = 1;
      db.close();
      return;
    }
    addSynonym(db, qId, lang, canonical, synonym);
    db.close();
    return;
  }

  const minIdx = args.indexOf('--min-hits');
  const minHits = minIdx !== -1 ? Math.max(1, Number(args[minIdx + 1]) || 1) : 1;
  const limitIdx = args.indexOf('--limit');
  const limit = limitIdx !== -1 ? Math.max(1, Number(args[limitIdx + 1]) || 30) : 30;

  listUnmatched(db, minHits, limit);
  db.close();
}

main();
