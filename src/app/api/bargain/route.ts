import { NextRequest, NextResponse } from 'next/server';
import { getGameRepository } from '@/db';
import type { Locale } from '@/db/types';
import { buildInterceptHint } from '@/lib/engine';
import { checkRateLimitDistributed, getClientIp } from '@/lib/rate-limit';

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      anonId?: string;
      sessionId?: number;
      roundIndex?: number;
      locale?: Locale;
      kind?: 'replay' | 'sight5';
    };

    const anonId = (body.anonId ?? '').trim();
    const sessionId = Number(body.sessionId);
    const roundIndex = Number(body.roundIndex);
    const locale: Locale = body.locale === 'ru' ? 'ru' : 'en';
    const kind = body.kind === 'sight5' ? 'sight5' : body.kind === 'replay' ? 'replay' : null;

    if (
      !anonId ||
      !Number.isInteger(sessionId) ||
      !Number.isInteger(roundIndex) ||
      roundIndex < 1 ||
      roundIndex > 7 ||
      !kind
    ) {
      return NextResponse.json({ error: 'Invalid bargain payload' }, { status: 400 });
    }

    const ip = getClientIp(request);
    const rl = await checkRateLimitDistributed(`bargain:${anonId}:${ip}`, 20, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Too many requests. Retry in ${rl.retryAfterSec}s` },
        { status: 429 },
      );
    }

    const repo = getGameRepository();
    const session = await repo.getSessionById(sessionId);
    if (!session || session.anonId !== anonId || session.locale !== locale) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 });
    }

    if (session.bargainUsedRound !== null && session.bargainUsedRound !== undefined) {
      return NextResponse.json(
        { error: "Devil's Bargain already used in this trial" },
        { status: 409 },
      );
    }

    if (kind === 'sight5' && session.threatLevel < 20) {
      return NextResponse.json(
        { error: 'Requires at least 20% Sin to summon 5-trap sight' },
        { status: 400 },
      );
    }

    const updatedSession = await repo.applyDevilsBargain({
      sessionId: session.id,
      roundIndex,
      kind,
    });
    if (!updatedSession) {
      return NextResponse.json(
        { error: 'Bargain could not be applied to this round' },
        { status: 409 },
      );
    }

    let intercept = null;
    if (kind === 'sight5') {
      const question = await repo.getQuestionByRound(session.setId, roundIndex);
      if (question) {
        const answers = await repo.getCanonicalAnswers(question.id);
        const totalAttempts =
          locale === 'ru' ? question.totalAttemptsRu : question.totalAttemptsEn;
        intercept = buildInterceptHint(roundIndex, answers, totalAttempts, locale, 5);
      }
    }

    return NextResponse.json({
      session: updatedSession,
      intercept,
      kind,
    });
  } catch (err) {
    console.error('[POST /api/bargain]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
