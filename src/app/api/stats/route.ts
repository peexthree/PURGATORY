import { NextRequest, NextResponse } from 'next/server';
import { getGameRepository } from '@/db';
import type { Locale } from '@/db/types';

export async function GET(req: NextRequest) {
  try {
    const setIdParam = Number(req.nextUrl.searchParams.get('setId'));
    const locale: Locale = req.nextUrl.searchParams.get('locale') === 'ru' ? 'ru' : 'en';

    const repo = getGameRepository();
    if (!Number.isInteger(setIdParam) || setIdParam <= 0) {
      return NextResponse.json({ error: 'Invalid setId' }, { status: 400 });
    }

    const stats = await repo.getGlobalDailyStats(setIdParam, locale);
    return NextResponse.json(stats);
  } catch {
    return NextResponse.json({ error: 'Failed to load stats' }, { status: 500 });
  }
}
