import { NextRequest, NextResponse } from 'next/server';
import { getGameRepository } from '@/db';
import type { Locale, StreamerRoundPhase } from '@/db/types';
import { matchAnswer } from '@/lib/matching';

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

    if (room.mode === 'streamer' && room.currentRound && room.currentRound >= 1) {
      const q = await repo.getQuestionByRound(room.setId, room.currentRound);
      return NextResponse.json({
        ...room,
        currentQuestion: q
          ? {
              roundIndex: q.roundIndex,
              prompt: room.locale === 'ru' ? q.promptRu : q.promptEn,
              hint: room.locale === 'ru' ? q.hintRu : q.hintEn,
              categoryType: q.categoryType,
            }
          : null,
      });
    }

    return NextResponse.json(room);
  } catch {
    return NextResponse.json({ error: 'Failed to load room' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?:
        | 'create'
        | 'create_streamer'
        | 'join'
        | 'ready'
        | 'start'
        | 'streamer_phase'
        | 'streamer_vote'
        | 'streamer_answer';
      code?: string;
      setId?: number;
      caseNumber?: number;
      locale?: Locale;
      anonId?: string;
      displayName?: string;
      avatarUrl?: string | null;
      isReady?: boolean;
      roundIndex?: number;
      phase?: StreamerRoundPhase;
      rawInput?: string;
    };

    const anonId = body.anonId?.trim();
    if (!anonId) {
      return NextResponse.json({ error: 'Missing anonId' }, { status: 400 });
    }

    const repo = getGameRepository();

    if (body.action === 'create' || body.action === 'create_streamer') {
      const setId = Number(body.setId);
      const caseNumber = Number(body.caseNumber);
      const locale: Locale = body.locale === 'ru' ? 'ru' : 'en';
      if (!Number.isInteger(setId) || setId <= 0 || !Number.isInteger(caseNumber) || caseNumber <= 0) {
        return NextResponse.json({ error: 'Invalid setId or caseNumber' }, { status: 400 });
      }
      const room =
        body.action === 'create_streamer'
          ? await repo.createStreamerRoom({
              setId,
              caseNumber,
              locale,
              hostAnonId: anonId,
              displayName: body.displayName,
              avatarUrl: body.avatarUrl ?? null,
            })
          : await repo.createRoom({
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

    if (body.action === 'streamer_phase') {
      const roundIndex = Math.max(1, Math.min(7, Number(body.roundIndex ?? 1)));
      const phase: StreamerRoundPhase =
        body.phase === 'collecting' ||
        body.phase === 'streamer_turn' ||
        body.phase === 'revealed'
          ? body.phase
          : 'waiting';
      const deadlineAt =
        phase === 'collecting' ? new Date(Date.now() + 15_000).toISOString() : null;
      const room = await repo.setStreamerRoundPhase({
        code,
        hostAnonId: anonId,
        roundIndex,
        phase,
        deadlineAt,
      });
      if (!room) {
        return NextResponse.json({ error: 'Room not found or unauthorized' }, { status: 404 });
      }
      return NextResponse.json(room);
    }

    if (body.action === 'streamer_vote') {
      const rawInput = (body.rawInput ?? '').trim().slice(0, 80);
      if (!rawInput) {
        return NextResponse.json({ error: 'Empty vote' }, { status: 400 });
      }
      const existing = await repo.getRoomState(code);
      if (!existing || existing.mode !== 'streamer') {
        return NextResponse.json({ error: 'Streamer room not found' }, { status: 404 });
      }
      const roundIndex = existing.currentRound ?? 1;
      const q = await repo.getQuestionByRound(existing.setId, roundIndex);
      if (!q) {
        return NextResponse.json({ error: 'Question not found' }, { status: 404 });
      }
      const answers = await repo.getCanonicalAnswers(q.id);
      const match = matchAnswer(rawInput, answers, existing.locale);
      const canonicalAnswerId =
        match.status === 'matched' && match.answer ? match.answer.id : null;
      const canonicalLabel =
        match.status === 'matched' && match.answer
          ? existing.locale === 'ru'
            ? match.answer.canonicalRu
            : match.answer.canonicalEn
          : rawInput;

      const updated = await repo.submitStreamerChatVote({
        code,
        roundIndex,
        anonId,
        displayName: body.displayName,
        rawInput,
        canonicalAnswerId,
        canonicalLabel,
      });
      return NextResponse.json(updated);
    }

    if (body.action === 'streamer_answer') {
      const rawInput = (body.rawInput ?? '').trim().slice(0, 80);
      if (!rawInput) {
        return NextResponse.json({ error: 'Empty answer' }, { status: 400 });
      }
      const existing = await repo.getRoomState(code);
      if (!existing || existing.mode !== 'streamer' || existing.hostAnonId !== anonId) {
        return NextResponse.json({ error: 'Streamer room not found or unauthorized' }, { status: 404 });
      }
      const roundIndex = existing.currentRound ?? 1;
      const q = await repo.getQuestionByRound(existing.setId, roundIndex);
      if (!q) {
        return NextResponse.json({ error: 'Question not found' }, { status: 404 });
      }
      const answers = await repo.getCanonicalAnswers(q.id);
      const match = matchAnswer(rawInput, answers, existing.locale);
      const canonicalId =
        match.status === 'matched' && match.answer ? match.answer.id : null;
      const canonicalLabel =
        match.status === 'matched' && match.answer
          ? existing.locale === 'ru'
            ? match.answer.canonicalRu
            : match.answer.canonicalEn
          : null;
      const traps = existing.streamerChatTraps ?? [];
      const hitTrap =
        canonicalId !== null && traps.some((t) => t.canonicalAnswerId === canonicalId);
      const streamerWon = Boolean(canonicalLabel) && !hitTrap;

      const updated = await repo.setStreamerRoundPhase({
        code,
        hostAnonId: anonId,
        roundIndex,
        phase: 'revealed',
        deadlineAt: null,
        streamerInput: rawInput,
        streamerCanonicalId: canonicalId,
        streamerCanonicalLabel: canonicalLabel,
        streamerWon,
      });
      return NextResponse.json(updated);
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
