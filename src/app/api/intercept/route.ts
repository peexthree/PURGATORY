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
    };

    const anonId = (body.anonId ?? '').trim();
    const sessionId = Number(body.sessionId);
    const roundIndex = Number(body.roundIndex);
    const locale: Locale = body.locale === 'ru' ? 'ru' : 'en';

    if (!anonId || !Number.isInteger(sessionId) || !Number.isInteger(roundIndex)) {
      return NextResponse.json({ error: 'Invalid parameters' }, { status: 400 });
    }

    const ip = getClientIp(request);
    const rl = await checkRateLimitDistributed(`intercept:${anonId}:${ip}`, 15, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded' },
        { status: 429 },
      );
    }

    const repo = getGameRepository();
    const session = await repo.getSessionById(sessionId);
    if (!session || session.anonId !== anonId || session.locale !== locale) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 });
    }

    if (session.interceptUsedRound !== null) {
      return NextResponse.json(
        { error: 'Intercept already consumed for this case' },
        { status: 409 },
      );
    }

    const submissions = await repo.getSessionSubmissions(session.id);
    if (submissions.some((s) => s.roundIndex === roundIndex)) {
      return NextResponse.json(
        { error: 'Round already completed' },
        { status: 409 },
      );
    }

    const question = await repo.getQuestionByRound(session.setId, roundIndex);
    if (!question) {
      return NextResponse.json({ error: 'Question not found' }, { status: 404 });
    }

    const updatedSession = await repo.markInterceptUsed(session.id, roundIndex);
    if (!updatedSession) {
      return NextResponse.json(
        { error: 'Intercept already consumed for this case' },
        { status: 409 },
      );
    }
    const answers = await repo.getCanonicalAnswers(question.id);
    const totalAttempts =
      locale === 'ru' ? question.totalAttemptsRu : question.totalAttemptsEn;

    const hint = buildInterceptHint(roundIndex, answers, totalAttempts, locale);

    return NextResponse.json({
      session: updatedSession,
      intercept: hint,
    });
  } catch (err) {
    console.error('[POST /api/intercept]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
