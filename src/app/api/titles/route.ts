import { NextRequest, NextResponse } from 'next/server';
import { getGameRepository } from '@/db';

export async function GET(request: NextRequest) {
  try {
    const anonId = request.nextUrl.searchParams.get('anonId')?.trim();
    if (!anonId) {
      return NextResponse.json({ error: 'Missing anonId' }, { status: 400 });
    }
    const repo = getGameRepository();
    const titles = await repo.getEarnedTitles(anonId);
    return NextResponse.json({ titles });
  } catch (err) {
    console.error('[GET /api/titles]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { anonId?: string };
    const anonId = (body.anonId ?? '').trim();
    if (!anonId) {
      return NextResponse.json({ error: 'Missing anonId' }, { status: 400 });
    }
    const repo = getGameRepository();
    const result = await repo.evaluateAndAwardTitles(anonId);
    return NextResponse.json(result);
  } catch (err) {
    console.error('[POST /api/titles]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
