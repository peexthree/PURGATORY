import { NextRequest, NextResponse } from 'next/server';
import { getGameRepository } from '@/db';
import type { FunnelEventName, Locale } from '@/db/types';
import { checkRateLimitDistributed } from '@/lib/rate-limit';

const ALLOWED_EVENTS = new Set<FunnelEventName>([
  'share_copied',
  'duel_copied',
  'duel_opened',
]);

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const rl = await checkRateLimitDistributed(`telemetry:${ip}`, 40, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
  }

  try {
    const body = (await req.json()) as {
      eventName?: string;
      caseNumber?: number;
      locale?: string;
      anonId?: string;
    };

    if (!body.eventName || !ALLOWED_EVENTS.has(body.eventName as FunnelEventName)) {
      return NextResponse.json({ error: 'Invalid eventName' }, { status: 400 });
    }

    const locale: Locale = body.locale === 'ru' ? 'ru' : 'en';
    const caseNumber =
      typeof body.caseNumber === 'number' && Number.isInteger(body.caseNumber) && body.caseNumber > 0
        ? body.caseNumber
        : 1;

    const repo = getGameRepository();
    await repo.recordFunnelEvent(
      body.eventName as FunnelEventName,
      caseNumber,
      locale,
      typeof body.anonId === 'string' ? body.anonId.slice(0, 64) : undefined,
    );

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  }
}
