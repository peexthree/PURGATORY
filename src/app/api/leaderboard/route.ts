import { NextRequest, NextResponse } from 'next/server';
import { getGameRepository } from '@/db';
import type { Locale } from '@/db/types';

export async function GET(req: NextRequest) {
  try {
    const setIdParam = Number(req.nextUrl.searchParams.get('setId'));
    const locale: Locale = req.nextUrl.searchParams.get('locale') === 'ru' ? 'ru' : 'en';
    const anonId = req.nextUrl.searchParams.get('anonId');

    if (!Number.isInteger(setIdParam) || setIdParam <= 0) {
      return NextResponse.json({ error: 'Invalid setId' }, { status: 400 });
    }

    const repo = getGameRepository();
    const data = await repo.getLeaderboard({
      setId: setIdParam,
      locale,
      anonId,
      limit: 25,
    });
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: 'Failed to load leaderboard' }, { status: 500 });
  }
}
