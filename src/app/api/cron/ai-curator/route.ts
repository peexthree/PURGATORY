import { NextRequest, NextResponse } from 'next/server';
import { getGameRepository } from '@/db';
import {
  curateUnmatchedWithGemini,
  generateDailyDispatchWithGemini,
  generateNextDailySetWithGemini,
  type DailyDispatchResult,
} from '@/lib/gemini-curator';
import { mergeMascotQuipPool, parseMascotQuipPool } from '@/lib/quips';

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

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms),
    ),
  ]);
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
  const taskFilter = req.nextUrl.searchParams.get('task'); // optional: 'generate' | 'curate' | 'dispatch'
  const repo = getGameRepository();
  const todayUtc = new Date().toISOString().slice(0, 10);

  // Cooldown guard: prevent accidental browser refreshes / retries from burning 5 RPM / 20 RPD
  if (!force) {
    const lastRunRaw = await repo.getAppSetting('ai_curator_last_run').catch(() => null);
    if (lastRunRaw) {
      const elapsedMs = Date.now() - Number(lastRunRaw);
      if (Number.isFinite(elapsedMs) && elapsedMs < 5 * 60_000) {
        return NextResponse.json({
          ok: true,
          skipped: true,
          reason: `Cooldown active (${Math.ceil((5 * 60_000 - elapsedMs) / 1000)}s left)`,
          apiCallsUsed: 0,
        });
      }
    }
  }
  await repo.setAppSetting('ai_curator_last_run', String(Date.now())).catch(() => {});
  const summary: {
    generatedCase: number | null;
    generatedDateUtc: string | null;
    curated: { synonymsAdded: number; answersCreated: number; rejected: number } | null;
    dailyMotto: { en: string; ru: string } | null;
    dailyDispatch: DailyDispatchResult | null;
    apiCallsUsed: number;
    futureSetsCount: number;
    errors: string[];
  } = {
    generatedCase: null,
    generatedDateUtc: null,
    curated: null,
    dailyMotto: null,
    dailyDispatch: null,
    apiCallsUsed: 0,
    futureSetsCount: 0,
    errors: [],
  };

  const runGenerate = async () => {
    if (taskFilter && taskFilter !== 'generate') return;
    try {
      const meta = await repo.getScheduleBufferMeta(todayUtc);
      summary.futureSetsCount = meta.futureSetsCount;
      if (force || meta.futureSetsCount < 365) {
        const generated = await withTimeout(
          generateNextDailySetWithGemini({
            caseNumber: meta.nextCaseNumber,
            dateUtc: meta.nextDateUtc,
            recentThemes: meta.recentThemes,
          }),
          35_000,
          'generateNextDailySet',
        );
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
  };

  const runCurate = async () => {
    if (taskFilter && taskFilter !== 'curate') return;
    try {
      const unmatched = await repo.getTopUnmatchedInputs(40, force ? 1 : 2);
      if (unmatched.length > 0) {
        const actions = await withTimeout(
          curateUnmatchedWithGemini(unmatched),
          25_000,
          'curateUnmatched',
        );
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
  };

  const runDispatch = async () => {
    if (taskFilter && taskFilter !== 'dispatch') return;
    try {
      // Rate-limit guard: only refresh daily dispatch + mascot quips once per UTC day unless forced
      if (!force) {
        const existingRaw = await repo.getAppSetting('daily_motto').catch(() => null);
        if (existingRaw) {
          try {
            const parsed = JSON.parse(existingRaw) as { updatedAt?: string };
            if (parsed.updatedAt?.slice(0, 10) === todayUtc) {
              return;
            }
          } catch {
            // proceed if malformed
          }
        }
      }

      const todaySet = await repo.getDailySetForDate(todayUtc);
      const stats = todaySet
        ? await repo.getGlobalDailyStats(todaySet.id, 'ru').catch(() => null)
        : null;
      const statsSummary = stats?.community
        ? `Souls judged: ${stats.community.totalSoulsJudged}, Seraph rate: ${stats.community.seraphRatePct}%, Burned rate: ${stats.community.burnedRatePct}%, Top trap: ${stats.community.mostPopularTrap?.label ?? 'none'}, Rarest gem: ${stats.community.rarestGem?.label ?? 'none'}`
        : 'Fresh trial day, crowd telemetry just starting.';

      const dispatch = await withTimeout(
        generateDailyDispatchWithGemini({
          themeEn: todaySet?.themeEn ?? 'Outthinking the Crowd',
          themeRu: todaySet?.themeRu ?? 'Обхитрить толпу',
          statsSummary,
        }),
        20_000,
        'generateDailyDispatch',
      );
      summary.apiCallsUsed += 1;
      await repo.setAppSetting(
        'daily_motto',
        JSON.stringify({
          en: dispatch.motto.en,
          ru: dispatch.motto.ru,
          oracleTip: dispatch.oracleTip,
          yesterdayDigest: dispatch.yesterdayDigest,
          updatedAt: new Date().toISOString(),
        }),
      );

      // Append new Gemini-generated mascot quips to the rolling DB pool (max 16 per event/locale)
      const existingQuipsRaw = await repo.getAppSetting('mascot_quips').catch(() => null);
      const mergedQuips = mergeMascotQuipPool(
        parseMascotQuipPool(existingQuipsRaw),
        dispatch.mascotQuips,
        16,
      );
      await repo.setAppSetting('mascot_quips', JSON.stringify(mergedQuips));

      summary.dailyMotto = dispatch.motto;
      summary.dailyDispatch = dispatch;
    } catch (err) {
      summary.errors.push(
        `dispatch: ${err instanceof Error ? err.message : 'Unknown error'}`,
      );
    }
  };

  await runGenerate();
  const hitRateLimit = summary.errors.some(
    (e) => e.includes('429') || e.includes('RESOURCE_EXHAUSTED'),
  );
  if (!hitRateLimit) {
    await runCurate();
    await runDispatch();
  }

  return NextResponse.json({ ok: summary.errors.length === 0, ...summary });
}
