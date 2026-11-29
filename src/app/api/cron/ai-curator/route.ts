import { NextRequest, NextResponse } from 'next/server';
import { getGameRepository } from '@/db';
import {
  curateUnmatchedWithGemini,
  generateDailyMottoWithGemini,
  generateNextDailySetWithGemini,
} from '@/lib/gemini-curator';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return process.env.NODE_ENV !== 'production';
  }
  const authHeader = req.headers.get('authorization');
  if (authHeader === `Bearer ${secret}`) return true;
  const querySecret = req.nextUrl.searchParams.get('secret');
  return querySecret === secret;
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!process.env.GEMINI_API_KEY && !process.env.GOOGLE_API_KEY) {
    return NextResponse.json(
      { ok: false, skipped: true, reason: 'GEMINI_API_KEY is not set' },
      { status: 200 },
    );
  }

  const force = req.nextUrl.searchParams.get('force') === '1';
  const repo = getGameRepository();
  const todayUtc = new Date().toISOString().slice(0, 10);
  const summary: {
    generatedCase: number | null;
    generatedDateUtc: string | null;
    curated: { synonymsAdded: number; answersCreated: number; rejected: number } | null;
    dailyMotto: { en: string; ru: string } | null;
    apiCallsUsed: number;
    futureSetsCount: number;
    errors: string[];
  } = {
    generatedCase: null,
    generatedDateUtc: null,
    curated: null,
    dailyMotto: null,
    apiCallsUsed: 0,
    futureSetsCount: 0,
    errors: [],
  };

  // 1. Pre-generate 1 future daily trial if fewer than 3 future days are buffered (or force=1)
  try {
    const meta = await repo.getScheduleBufferMeta(todayUtc);
    summary.futureSetsCount = meta.futureSetsCount;
    if (force || meta.futureSetsCount < 3) {
      const generated = await generateNextDailySetWithGemini({
        caseNumber: meta.nextCaseNumber,
        dateUtc: meta.nextDateUtc,
        recentThemes: meta.recentThemes,
      });
      summary.apiCallsUsed += 1;
      const created = await repo.createGeneratedDailySet(generated);
      summary.generatedCase = created.caseNumber;
      summary.generatedDateUtc = created.dateUtc;
      summary.futureSetsCount += 1;
    }
  } catch (err) {
    summary.errors.push(
      `generate: ${err instanceof Error ? err.message : 'Unknown error'}`,
    );
  }

  // 2. Batch-curate up to 50 unmatched user inputs in 1 API call
  try {
    const unmatched = await repo.getTopUnmatchedInputs(50, force ? 1 : 2);
    if (unmatched.length > 0) {
      const actions = await curateUnmatchedWithGemini(unmatched);
      summary.apiCallsUsed += 1;
      if (actions.length > 0) {
        summary.curated = await repo.applyCurationActions(actions);
      } else {
        summary.curated = { synonymsAdded: 0, answersCreated: 0, rejected: 0 };
      }
    }
  } catch (err) {
    summary.errors.push(
      `curate: ${err instanceof Error ? err.message : 'Unknown error'}`,
    );
  }

  // 3. Refresh the daily motto / insight banner (1 API call, runs up to 2x/day)
  try {
    const todaySet = await repo.getDailySetForDate(todayUtc);
    const motto = await generateDailyMottoWithGemini({
      themeEn: todaySet?.themeEn ?? 'Outthinking the Crowd',
      themeRu: todaySet?.themeRu ?? 'Обхитрить толпу',
    });
    summary.apiCallsUsed += 1;
    await repo.setAppSetting(
      'daily_motto',
      JSON.stringify({ ...motto, updatedAt: new Date().toISOString() }),
    );
    summary.dailyMotto = motto;
  } catch (err) {
    summary.errors.push(
      `motto: ${err instanceof Error ? err.message : 'Unknown error'}`,
    );
  }

  return NextResponse.json({ ok: summary.errors.length === 0, ...summary });
}
