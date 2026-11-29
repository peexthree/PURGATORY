import { NextRequest, NextResponse } from 'next/server';
import { getGameRepository } from '@/db';
import type { Locale } from '@/db/types';

export async function GET(req: NextRequest) {
  try {
    const code = req.nextUrl.searchParams.get('code')?.trim().toUpperCase();
    if (!code) {
      return NextResponse.json({ error: 'Missing room code' }, { status: 400 });
    }

    const repo = getGameRepository();
    const room = await repo.getRoomState(code);
    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }
    return NextResponse.json(room);
  } catch {
    return NextResponse.json({ error: 'Failed to load room' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?: 'create' | 'join' | 'ready' | 'start';
      code?: string;
      setId?: number;
      caseNumber?: number;
      locale?: Locale;
      anonId?: string;
      displayName?: string;
      avatarUrl?: string | null;
      isReady?: boolean;
    };

    const anonId = body.anonId?.trim();
    if (!anonId) {
      return NextResponse.json({ error: 'Missing anonId' }, { status: 400 });
    }

    const repo = getGameRepository();

    if (body.action === 'create') {
      const setId = Number(body.setId);
      const caseNumber = Number(body.caseNumber);
      const locale: Locale = body.locale === 'ru' ? 'ru' : 'en';
      if (!Number.isInteger(setId) || setId <= 0 || !Number.isInteger(caseNumber) || caseNumber <= 0) {
        return NextResponse.json({ error: 'Invalid setId or caseNumber' }, { status: 400 });
      }
      const room = await repo.createRoom({
        setId,
        caseNumber,
        locale,
        hostAnonId: anonId,
        displayName: body.displayName,
        avatarUrl: body.avatarUrl ?? null,
      });
      return NextResponse.json(room);
    }

    const code = body.code?.trim().toUpperCase();
    if (!code) {
      return NextResponse.json({ error: 'Missing room code' }, { status: 400 });
    }

    if (body.action === 'join') {
      const room = await repo.joinRoom({
        code,
        anonId,
        displayName: body.displayName,
        avatarUrl: body.avatarUrl ?? null,
      });
      if (!room) {
        return NextResponse.json({ error: 'Room not found' }, { status: 404 });
      }
      return NextResponse.json(room);
    }

    if (body.action === 'ready') {
      const room = await repo.setRoomReady({
        code,
        anonId,
        isReady: Boolean(body.isReady),
      });
      if (!room) {
        return NextResponse.json({ error: 'Room not found' }, { status: 404 });
      }
      return NextResponse.json(room);
    }

    if (body.action === 'start') {
      const room = await repo.startRoom({
        code,
        hostAnonId: anonId,
      });
      if (!room) {
        return NextResponse.json({ error: 'Room not found' }, { status: 404 });
      }
      return NextResponse.json(room);
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch {
    return NextResponse.json({ error: 'Room request failed' }, { status: 500 });
  }
}
