import { NextRequest, NextResponse } from 'next/server';
import { getGameRepository } from '@/db';

export async function GET(request: NextRequest) {
  try {
    const id = request.nextUrl.searchParams.get('id')?.trim().toUpperCase();
    const reveal = request.nextUrl.searchParams.get('reveal') === '1';
    if (!id) {
      return NextResponse.json({ error: 'Missing duel id' }, { status: 400 });
    }

    const repo = getGameRepository();
    const duel = await repo.getGhostDuel(id);
    if (!duel) {
      return NextResponse.json({ error: 'Ghost duel not found' }, { status: 404 });
    }

    // Zero-leakage: hide sender's actual words until the challenger completes their run!
    const safeRounds = reveal
      ? duel.rounds
      : duel.rounds.map((r) => ({ ...r, wordLabel: null }));

    return NextResponse.json({
      ...duel,
      rounds: safeRounds,
    });
  } catch (err) {
    console.error('[GET /api/duels]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      sessionId?: number;
      anonId?: string;
      creatorName?: string;
    };

    const sessionId = Number(body.sessionId);
    const anonId = (body.anonId ?? '').trim();
    const creatorName = (body.creatorName ?? 'Wanderer').trim().slice(0, 32);

    if (!anonId || !Number.isInteger(sessionId) || sessionId <= 0) {
      return NextResponse.json({ error: 'Invalid duel payload' }, { status: 400 });
    }

    const repo = getGameRepository();
    const session = await repo.getSessionById(sessionId);
    if (!session || session.anonId !== anonId) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 });
    }

    const duel = await repo.createGhostDuel({
      sessionId,
      creatorName,
    });

    if (!duel) {
      return NextResponse.json({ error: 'Could not create ghost duel' }, { status: 400 });
    }

    return NextResponse.json(duel);
  } catch (err) {
    console.error('[POST /api/duels]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
