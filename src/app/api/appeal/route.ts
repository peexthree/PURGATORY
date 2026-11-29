import { NextRequest, NextResponse } from 'next/server';
import { getGameRepository } from '@/db';
import type { Locale } from '@/db/types';
import { judgeAppealWithGemini } from '@/lib/gemini-curator';
import { checkRateLimitDistributed, getClientIp } from '@/lib/rate-limit';

const APPEAL_BONUS_GRACE = 1350;
const APPEAL_DENIED_EXTRA_SIN = 15;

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

    if (
      !anonId ||
      !Number.isInteger(sessionId) ||
      !Number.isInteger(roundIndex) ||
      roundIndex < 1 ||
      roundIndex > 7
    ) {
      return NextResponse.json({ error: 'Invalid appeal payload' }, { status: 400 });
    }

    const ip = getClientIp(request);
    const rl = await checkRateLimitDistributed(`appeal:${anonId}:${ip}`, 10, 60_000);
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

    if (session.appealUsedRound !== null && session.appealUsedRound !== undefined) {
      return NextResponse.json(
        { error: 'High Court Appeal already used in this trial' },
        { status: 409 },
      );
    }

    const submissions = await repo.getSessionSubmissions(session.id);
    const sub = submissions.find((s) => s.roundIndex === roundIndex);
    if (!sub) {
      return NextResponse.json({ error: 'Round submission not found' }, { status: 404 });
    }

    if (sub.canonicalAnswerId !== null || sub.tier !== 'BURNED' || sub.rawInput === '[BLITZ_TIMEOUT]') {
      return NextResponse.json(
        { error: 'Only unrecognized answers can be appealed' },
        { status: 400 },
      );
    }

    const question = await repo.getQuestionByRound(session.setId, roundIndex);
    if (!question) {
      return NextResponse.json({ error: 'Question not found' }, { status: 404 });
    }

    const existingCanonicals = await repo.getCanonicalAnswers(question.id);

    const judgment = await judgeAppealWithGemini({
      promptEn: question.promptEn,
      promptRu: question.promptRu,
      categoryType: question.categoryType,
      rawInput: sub.rawInput,
      locale,
      existingCanonicals: existingCanonicals.map((c) => ({
        id: c.id,
        canonicalEn: c.canonicalEn,
        canonicalRu: c.canonicalRu,
      })),
    });

    const applied = await repo.applyAppealVerdict({
      sessionId: session.id,
      roundIndex,
      locale,
      granted: judgment.granted,
      matchedCanonicalId: judgment.matchedCanonicalId,
      newCanonicalEn: judgment.newCanonicalEn,
      newCanonicalRu: judgment.newCanonicalRu,
      rawInput: sub.rawInput,
      bonusGrace: APPEAL_BONUS_GRACE,
      extraSin: APPEAL_DENIED_EXTRA_SIN,
    });

    if (!applied) {
      return NextResponse.json({ error: 'Failed to apply appeal verdict' }, { status: 409 });
    }

    return NextResponse.json({
      granted: judgment.granted,
      judgeComment: locale === 'ru' ? judgment.judgeCommentRu : judgment.judgeCommentEn,
      bonusGrace: judgment.granted ? APPEAL_BONUS_GRACE : 0,
      extraSin: judgment.granted ? 0 : APPEAL_DENIED_EXTRA_SIN,
      session: applied.session,
      submission: applied.submission,
    });
  } catch (err) {
    console.error('[POST /api/appeal]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
