import { PostgresGameRepository } from './postgres-repository';
import { SqliteGameRepository } from './sqlite-repository';
import { BASE_RELEASE_DATE_UTC, SEED_DAILY_CASES, addUtcDays } from './seed-data';
import { normalizeText } from '../lib/matching';

async function main() {
  // Validate dataset integrity before writing to SQLite
  for (const dailyCase of SEED_DAILY_CASES) {
    if (dailyCase.questions.length !== 7) {
      throw new Error(`Case #${dailyCase.caseNumber} must have exactly 7 rounds`);
    }
    for (const q of dailyCase.questions) {
      const seenEn = new Set<string>();
      const seenRu = new Set<string>();
      for (const [en, ru] of q.answers) {
        const nEn = normalizeText(en);
        const nRu = normalizeText(ru);
        if (seenEn.has(nEn)) {
          throw new Error(
            `Duplicate EN canonical "${en}" in Case #${dailyCase.caseNumber} Round ${q.roundIndex}`,
          );
        }
        if (seenRu.has(nRu)) {
          throw new Error(
            `Duplicate RU canonical "${ru}" in Case #${dailyCase.caseNumber} Round ${q.roundIndex}`,
          );
        }
        seenEn.add(nEn);
        seenRu.add(nRu);
      }
    }
  }

  const pgUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (pgUrl) {
    const repo = new PostgresGameRepository(pgUrl);
    await repo.ensureInitialized();
    const res = await repo.seedDatabase(
      SEED_DAILY_CASES,
      BASE_RELEASE_DATE_UTC,
      addUtcDays,
    );
    const sets = await repo.getAllPublishedSets();
    await repo.close();
    console.log(
      `[SEED OK - POSTGRES] ${sets.length} daily cases ready (${res.insertedCases} newly inserted cases, ${res.insertedAnswers} newly inserted answers).`,
    );
    return;
  }

  const repo = new SqliteGameRepository();
  await repo.ensureInitialized();
  const res = repo.reseedMissingCases(
    SEED_DAILY_CASES,
    BASE_RELEASE_DATE_UTC,
    addUtcDays,
  );
  const sets = await repo.getAllPublishedSets();
  console.log(
    `[SEED OK] ${sets.length} daily cases ready (${res.insertedCases} newly inserted cases, ${res.insertedAnswers} newly inserted answers).`,
  );
}

main().catch((err) => {
  console.error('[SEED FAILED]', err);
  process.exit(1);
});
