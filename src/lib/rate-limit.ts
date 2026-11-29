interface Bucket {
  timestamps: number[];
}

const buckets = new Map<string, Bucket>();

/**
 * Extracts the leading client IP from x-forwarded-for (or 'local' fallback).
 */
export function getClientIp(request: Request): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
}

/**
 * Simple in-memory sliding-window rate limiter to protect answer dictionaries
 * from automated scraping or rapid spam submissions.
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  let bucket = buckets.get(key);
  if (!bucket) {
    bucket = { timestamps: [] };
    buckets.set(key, bucket);
  }

  bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);
  if (bucket.timestamps.length >= limit) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    return { allowed: false, retryAfterSec };
  }

  bucket.timestamps.push(now);

  // Periodic cleanup to prevent unbounded growth in long-lived processes
  if (buckets.size > 5000) {
    for (const [k, b] of buckets) {
      if (b.timestamps.length === 0 || b.timestamps[b.timestamps.length - 1] < cutoff) {
        buckets.delete(k);
      }
    }
  }

  return { allowed: true, retryAfterSec: 0 };
}

/**
 * Distributed sliding/fixed-window rate limiter backed by Upstash Redis REST API
 * when UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN are configured,
 * with automatic fallback to in-memory rate limiting for local dev/tests.
 */
export async function checkRateLimitDistributed(
  key: string,
  limit: number,
  windowMs: number,
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const restUrl = process.env.UPSTASH_REDIS_REST_URL;
  const restToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!restUrl || !restToken) {
    return checkRateLimit(key, limit, windowMs);
  }

  try {
    const windowBucket = Math.floor(Date.now() / windowMs);
    const redisKey = `rl:${key}:${windowBucket}`;
    const res = await fetch(`${restUrl.replace(/\/$/, '')}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${restToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        ['INCR', redisKey],
        ['PEXPIRE', redisKey, windowMs, 'NX'],
      ]),
    });

    if (!res.ok) {
      return checkRateLimit(key, limit, windowMs);
    }

    const data = (await res.json()) as Array<{ result?: number }>;
    const count = Number(data[0]?.result ?? 1);
    if (count > limit) {
      return {
        allowed: false,
        retryAfterSec: Math.max(1, Math.ceil(windowMs / 1000)),
      };
    }
    return { allowed: true, retryAfterSec: 0 };
  } catch {
    return checkRateLimit(key, limit, windowMs);
  }
}
