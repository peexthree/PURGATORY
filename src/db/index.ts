import { PostgresGameRepository } from './postgres-repository';
import { SqliteGameRepository } from './sqlite-repository';
import type { GameRepository } from './types';

let repositoryInstance: GameRepository | null = null;

/**
 * Returns the active database repository.
 * Uses PostgreSQL (Supabase / Neon / Vercel Postgres) when DATABASE_URL or POSTGRES_URL
 * is configured, and falls back to zero-config local SQLite (node:sqlite) otherwise.
 */
export function getGameRepository(): GameRepository {
  if (repositoryInstance) {
    return repositoryInstance;
  }
  const pgUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  const repo: GameRepository = pgUrl
    ? new PostgresGameRepository(pgUrl)
    : new SqliteGameRepository();
  repositoryInstance = repo;
  return repo;
}
