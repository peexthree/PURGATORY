import { SqliteGameRepository } from './sqlite-repository';
import type { GameRepository } from './types';

let repositoryInstance: GameRepository | null = null;

/**
 * Returns the active database repository.
 * Defaults to zero-config local SQLite (node:sqlite) and is cleanly decoupled
 * via GameRepository so PostgreSQL + Redis can be plugged in via DATABASE_URL.
 */
export function getGameRepository(): GameRepository {
  if (!repositoryInstance) {
    repositoryInstance = new SqliteGameRepository();
  }
  return repositoryInstance;
}
