import { NextRequest, NextResponse } from 'next/server';
import type { Locale } from '@/db/types';
import {
  createRoyaleRoom,
  getRoyaleRoom,
  joinRoyaleRoom,
  startRoyaleMatch,
  submitRoyaleAnswer,
  toggleRoyaleStreamShield,
} from '@/lib/royale-store';

export async function GET(req: NextRequest) {
  try {
    const code = req.nextUrl.searchParams.get('code')?.trim().toUpperCase();
    if (!code) {
      return NextResponse.json({ error: 'Missing room code' }, { status: 400 });
    }
    const room = await getRoyaleRoom(code);
    if (!room) {
      return NextResponse.json({ error: 'Royale room not found' }, { status: 404 });
    }
    return NextResponse.json(room);
  } catch (err) {
    console.error('[GET /api/royale]', err);
    return NextResponse.json({ error: 'Failed to load royale room' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?: 'create' | 'join' | 'start' | 'answer' | 'shield';
      code?: string;
      locale?: Locale;
      anonId?: string;
      displayName?: string;
      rawInput?: string;
      hideCodeForStream?: boolean;
    };

    const anonId = body.anonId?.trim();
    if (!anonId) {
      return NextResponse.json({ error: 'Missing anonId' }, { status: 400 });
    }

    if (body.action === 'create') {
      const locale: Locale = body.locale === 'ru' ? 'ru' : 'en';
      const room = await createRoyaleRoom({
        locale,
        hostAnonId: anonId,
        displayName: body.displayName,
      });
      return NextResponse.json(room);
    }

    const code = body.code?.trim().toUpperCase();
    if (!code) {
      return NextResponse.json({ error: 'Missing room code' }, { status: 400 });
    }

    if (body.action === 'join') {
      const room = await joinRoyaleRoom({
        code,
        anonId,
        displayName: body.displayName,
      });
      if (!room) {
        return NextResponse.json({ error: 'Royale room not found' }, { status: 404 });
      }
      return NextResponse.json(room);
    }

    if (body.action === 'shield') {
      const room = await toggleRoyaleStreamShield({
        code,
        hostAnonId: anonId,
        hideCodeForStream: Boolean(body.hideCodeForStream),
      });
      if (!room) {
        return NextResponse.json({ error: 'Forbidden or not found' }, { status: 403 });
      }
      return NextResponse.json(room);
    }

    if (body.action === 'start') {
      const res = await startRoyaleMatch({ code, hostAnonId: anonId });
      if (res.error || !res.room) {
        return NextResponse.json({ error: res.error ?? 'Cannot start' }, { status: 400 });
      }
      return NextResponse.json(res.room);
    }

    if (body.action === 'answer') {
      const rawInput = body.rawInput?.trim() ?? '';
      if (!rawInput) {
        return NextResponse.json({ error: 'Empty answer' }, { status: 400 });
      }
      const res = await submitRoyaleAnswer({ code, anonId, rawInput });
      if (res.error) {
        return NextResponse.json({ error: res.error, room: res.room }, { status: 400 });
      }
      return NextResponse.json(res.room);
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (err) {
    console.error('[POST /api/royale]', err);
    return NextResponse.json({ error: 'Royale action failed' }, { status: 500 });
  }
}
