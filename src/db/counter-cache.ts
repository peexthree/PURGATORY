import type { CounterCacheAdapter, Locale } from './types';

/**
 * Default in-memory hot counter cache for local single-node execution.
 * Replace with a Redis-backed implementation (e.g. UPSTASH_REDIS_REST_URL or ioredis)
 * when scaling across multiple fluid instances at 00:00 UTC spikes.
 */
export class InMemoryCounterCache implements CounterCacheAdapter {
  private readonly totals = new Map<string, number>();
  private readonly answers = new Map<string, Map<number, number>>();

  private key(questionId: number, locale: Locale): string {
    return `${questionId}:${locale}`;
  }

  async incrementQuestionAttempt(
    questionId: number,
    locale: Locale,
    answerId: number | null,
  ): Promise<void> {
    const k = this.key(questionId, locale);
    this.totals.set(k, (this.totals.get(k) ?? 0) + 1);
    if (answerId !== null) {
      let map = this.answers.get(k);
      if (!map) {
        map = new Map<number, number>();
        this.answers.set(k, map);
      }
      map.set(answerId, (map.get(answerId) ?? 0) + 1);
    }
  }

  async getWarmCounts(
    questionId: number,
    locale: Locale,
  ): Promise<{ totalAttempts: number; answerCounts: Map<number, number> } | null> {
    const k = this.key(questionId, locale);
    const total = this.totals.get(k);
    if (total === undefined) return null;
    return {
      totalAttempts: total,
      answerCounts: new Map(this.answers.get(k) ?? []),
    };
  }
}

export const counterCache: CounterCacheAdapter = new InMemoryCounterCache();
