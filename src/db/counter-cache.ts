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

export class UpstashRedisCounterCache implements CounterCacheAdapter {
  private readonly url: string;
  private readonly token: string;

  constructor(url: string, token: string) {
    this.url = url.replace(/\/$/, '');
    this.token = token;
  }

  private totalKey(questionId: number, locale: Locale): string {
    return `q:${questionId}:${locale}:total`;
  }

  private answersKey(questionId: number, locale: Locale): string {
    return `q:${questionId}:${locale}:ans`;
  }

  async incrementQuestionAttempt(
    questionId: number,
    locale: Locale,
    answerId: number | null,
  ): Promise<void> {
    try {
      const tKey = this.totalKey(questionId, locale);
      const commands: Array<Array<string | number>> = [
        ['INCR', tKey],
        ['EXPIRE', tKey, 172800, 'NX'],
      ];
      if (answerId !== null) {
        const aKey = this.answersKey(questionId, locale);
        commands.push(['HINCRBY', aKey, String(answerId), 1]);
        commands.push(['EXPIRE', aKey, 172800, 'NX']);
      }

      await fetch(`${this.url}/pipeline`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(commands),
      });
    } catch {
      // Non-fatal: PostgreSQL/SQLite remains the source of truth
    }
  }

  async getWarmCounts(
    questionId: number,
    locale: Locale,
  ): Promise<{ totalAttempts: number; answerCounts: Map<number, number> } | null> {
    try {
      const res = await fetch(`${this.url}/pipeline`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify([
          ['GET', this.totalKey(questionId, locale)],
          ['HGETALL', this.answersKey(questionId, locale)],
        ]),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as Array<{ result?: unknown }>;
      const rawTotal = data[0]?.result;
      if (rawTotal === null || rawTotal === undefined) return null;

      const answerCounts = new Map<number, number>();
      const rawHash = data[1]?.result;
      if (Array.isArray(rawHash)) {
        for (let i = 0; i + 1 < rawHash.length; i += 2) {
          answerCounts.set(Number(rawHash[i]), Number(rawHash[i + 1]));
        }
      }
      return {
        totalAttempts: Number(rawTotal),
        answerCounts,
      };
    } catch {
      return null;
    }
  }
}

export const counterCache: CounterCacheAdapter =
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
    ? new UpstashRedisCounterCache(
        process.env.UPSTASH_REDIS_REST_URL,
        process.env.UPSTASH_REDIS_REST_TOKEN,
      )
    : new InMemoryCounterCache();
