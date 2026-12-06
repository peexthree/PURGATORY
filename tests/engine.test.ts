import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { NextRequest } from 'next/server';
import type { CanonicalAnswer } from '../src/db/types';
import { BASE_RELEASE_DATE_UTC, SEED_DAILY_CASES, addUtcDays } from '../src/db/seed-data';
import { SqliteGameRepository } from '../src/db/sqlite-repository';
import {
  BAYESIAN_ALPHA,
  buildInterceptHint,
  computeBaseStealth,
  computeEffectivePopularity,
  evaluateRoundScore,
} from '../src/lib/engine';
import { matchAnswer, normalizeText } from '../src/lib/matching';
import { GET as getDailyHandler } from '../src/app/api/daily/route';
import { POST as postInterceptHandler } from '../src/app/api/intercept/route';
import { POST as postSubmitHandler } from '../src/app/api/submit/route';

const SAMPLE_ANSWERS: CanonicalAnswer[] = [
  {
    id: 1,
    questionId: 1,
    canonicalEn: 'Switzerland',
    canonicalRu: 'Швейцария',
    synonymsEn: ['Swiss Confederation'],
    synonymsRu: ['Швейцарская Конфедерация'],
    priorEn: 0.2,
    priorRu: 0.16,
    countEn: 0,
    countRu: 0,
  },
  {
    id: 2,
    questionId: 1,
    canonicalEn: 'Burundi',
    canonicalRu: 'Бурунди',
    synonymsEn: [],
    synonymsRu: [],
    priorEn: 0.004,
    priorRu: 0.003,
    countEn: 0,
    countRu: 0,
  },
  {
    id: 3,
    questionId: 1,
    canonicalEn: 'San Marino',
    canonicalRu: 'Сан-Марино',
    synonymsEn: [],
    synonymsRu: [],
    priorEn: 0.015,
    priorRu: 0.012,
    countEn: 0,
    countRu: 0,
  },
  {
    id: 4,
    questionId: 1,
    canonicalEn: 'Austria',
    canonicalRu: 'Австрия',
    synonymsEn: [],
    synonymsRu: [],
    priorEn: 0.14,
    priorRu: 0.11,
    countEn: 0,
    countRu: 0,
  },
  {
    id: 5,
    questionId: 2,
    canonicalEn: 'C#',
    canonicalRu: 'C#',
    synonymsEn: ['C Sharp'],
    synonymsRu: ['Си шарп'],
    priorEn: 0.06,
    priorRu: 0.07,
    countEn: 0,
    countRu: 0,
  },
  {
    id: 6,
    questionId: 2,
    canonicalEn: 'C',
    canonicalRu: 'C',
    synonymsEn: [],
    synonymsRu: ['Си'],
    priorEn: 0.06,
    priorRu: 0.06,
    countEn: 0,
    countRu: 0,
  },
];

const SHORT_WORDS: CanonicalAnswer[] = [
  {
    id: 10,
    questionId: 9,
    canonicalEn: 'Iran',
    canonicalRu: 'Иран',
    synonymsEn: [],
    synonymsRu: [],
    priorEn: 0.05,
    priorRu: 0.05,
    countEn: 0,
    countRu: 0,
  },
  {
    id: 11,
    questionId: 9,
    canonicalEn: 'Iraq',
    canonicalRu: 'Ирак',
    synonymsEn: [],
    synonymsRu: [],
    priorEn: 0.05,
    priorRu: 0.05,
    countEn: 0,
    countRu: 0,
  },
  {
    id: 12,
    questionId: 9,
    canonicalEn: 'Oman',
    canonicalRu: 'Оман',
    synonymsEn: [],
    synonymsRu: [],
    priorEn: 0.02,
    priorRu: 0.02,
    countEn: 0,
    countRu: 0,
  },
  {
    id: 13,
    questionId: 9,
    canonicalEn: 'Yemen',
    canonicalRu: 'Йемен',
    synonymsEn: [],
    synonymsRu: [],
    priorEn: 0.02,
    priorRu: 0.02,
    countEn: 0,
    countRu: 0,
  },
  {
    id: 14,
    questionId: 9,
    canonicalEn: 'Chad',
    canonicalRu: 'Чад',
    synonymsEn: [],
    synonymsRu: [],
    priorEn: 0.02,
    priorRu: 0.02,
    countEn: 0,
    countRu: 0,
  },
  {
    id: 15,
    questionId: 9,
    canonicalEn: 'Chile',
    canonicalRu: 'Чили',
    synonymsEn: [],
    synonymsRu: [],
    priorEn: 0.04,
    priorRu: 0.04,
    countEn: 0,
    countRu: 0,
  },
];

test('normalizeText handles yo->e, diacritics, articles, and preserves C# / C++', () => {
  assert.equal(normalizeText('  Берёза '), 'береза');
  assert.equal(normalizeText('The Bahamas'), 'bahamas');
  assert.equal(normalizeText('C#'), 'c#');
  assert.equal(normalizeText('C++'), 'c++');
  assert.notEqual(normalizeText('C#'), normalizeText('C'));
});

test('matchAnswer supports exact, compact, fuzzy confirm, and rejects spoofed IDs', () => {
  const exactRu = matchAnswer('швейцарская конфедерация', SAMPLE_ANSWERS, 'ru');
  assert.equal(exactRu.status, 'matched');
  if (exactRu.status === 'matched') {
    assert.equal(exactRu.answer.id, 1);
  }

  const compact = matchAnswer('санмарино', SAMPLE_ANSWERS, 'ru');
  assert.equal(compact.status, 'matched');
  if (compact.status === 'matched') {
    assert.equal(compact.answer.id, 3);
  }

  const typo = matchAnswer('Бурнуди', SAMPLE_ANSWERS, 'ru');
  assert.equal(typo.status, 'confirm');
  if (typo.status === 'confirm') {
    assert.equal(typo.suggestions[0].answerId, 2);
  }

  // Confirmed ID only accepted when rawInput actually matches that fuzzy candidate
  const validConfirm = matchAnswer('Бурнуди', SAMPLE_ANSWERS, 'ru', {
    confirmedAnswerId: 2,
  });
  assert.equal(validConfirm.status, 'matched');

  const spoofedConfirm = matchAnswer('Atlantis', SAMPLE_ANSWERS, 'en', {
    confirmedAnswerId: 2,
  });
  assert.equal(spoofedConfirm.status, 'unrecognized');

  const csharp = matchAnswer('C#', SAMPLE_ANSWERS, 'en');
  assert.equal(csharp.status, 'matched');
  if (csharp.status === 'matched') {
    assert.equal(csharp.answer.canonicalEn, 'C#');
  }
});

test('short words (3-4 chars) prioritize exact match and never cross-substitute via fuzzy', () => {
  const iran = matchAnswer('Иран', SHORT_WORDS, 'ru');
  assert.equal(iran.status, 'matched');
  if (iran.status === 'matched') assert.equal(iran.answer.canonicalRu, 'Иран');

  const iraq = matchAnswer('Ирак', SHORT_WORDS, 'ru');
  assert.equal(iraq.status, 'matched');
  if (iraq.status === 'matched') assert.equal(iraq.answer.canonicalRu, 'Ирак');

  // 4-char near misses must NOT fuzzy-match to another 4-char country
  assert.equal(matchAnswer('Ирап', SHORT_WORDS, 'ru').status, 'unrecognized');
  assert.equal(matchAnswer('Irat', SHORT_WORDS, 'en').status, 'unrecognized');
  assert.equal(matchAnswer('Омап', SHORT_WORDS, 'ru').status, 'unrecognized');
  assert.equal(matchAnswer('Чади', SHORT_WORDS, 'ru').status, 'unrecognized');
});

test('Bayesian smoothing protects cold start and rewards rare picks non-linearly', () => {
  const pBanal = computeEffectivePopularity(1, 1, 0.25);
  const pRare = computeEffectivePopularity(1, 1, 0.002);
  assert.ok(pBanal > 0.24 && pBanal < 0.27);
  assert.ok(pRare < 0.015);
  assert.equal(BAYESIAN_ALPHA, 150);

  const sBanal = computeBaseStealth(pBanal);
  const sRare = computeBaseStealth(pRare);
  assert.ok(sRare - sBanal > 550);
});

test('evaluateRoundScore handles Ghost Chain and Double Agent risk/reward', () => {
  const rareWin = evaluateRoundScore({
    effectivePopularity: 0.008,
    streakBeforeRound: 2,
    overdriveUsed: true,
  });
  assert.equal(rareWin.tier, 'GHOST');
  assert.equal(rareWin.newStreak, 3);
  assert.ok(rareWin.finalStealth > rareWin.baseStealth * 2);
  assert.equal(rareWin.threatDelta, -8);

  const commonBackfire = evaluateRoundScore({
    effectivePopularity: 0.22,
    streakBeforeRound: 2,
    overdriveUsed: true,
  });
  assert.equal(commonBackfire.finalStealth, 0);
  assert.equal(commonBackfire.newStreak, 0);
  assert.equal(commonBackfire.threatDelta, 28);

    const burned = evaluateRoundScore({
    effectivePopularity: null,
    streakBeforeRound: 3,
    overdriveUsed: false,
  });
  assert.equal(burned.tier, 'BURNED');
  assert.equal(burned.finalStealth, 0);
  assert.equal(burned.threatDelta, 25);

  const purityHalo = evaluateRoundScore({
    effectivePopularity: 0.008,
    streakBeforeRound: 0,
    overdriveUsed: false,
    currentThreatLevel: 0,
    blitzFastBonus: true,
  });
  assert.equal(purityHalo.purityHalo, true);
  assert.equal(purityHalo.redemptionBonus, false);
  assert.equal(purityHalo.blitzBonus, true);
  assert.equal(purityHalo.finalStealth, Math.round((purityHalo.baseStealth + 150) * 1.15));

  const redemption = evaluateRoundScore({
    effectivePopularity: 0.008,
    streakBeforeRound: 0,
    overdriveUsed: false,
    currentThreatLevel: 25,
  });
  assert.equal(redemption.purityHalo, false);
  assert.equal(redemption.redemptionBonus, true);
  assert.equal(redemption.threatDelta, -12);
});

test('buildInterceptHint masks Top-3 crowd traps descending by popularity', () => {
  const hint = buildInterceptHint(1, SAMPLE_ANSWERS, 0, 'en');
  assert.equal(hint.traps.length, 3);
  assert.equal(hint.traps[0].firstLetter, 'S');
  assert.equal(hint.traps[0].maskedLabel, 'S••••••••••');
  assert.equal(hint.traps[1].firstLetter, 'A');
  assert.ok(hint.traps[0].effectiveShare >= hint.traps[1].effectiveShare);
  assert.ok(hint.traps[1].effectiveShare >= hint.traps[2].effectiveShare);
});

test('SqliteGameRepository logs unmatched inputs and tracks fuzzy prompt counts', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'redacted-test-'));
  const tmpDb = path.join(tmpDir, 'test.db');
  const prevEnv = process.env.SQLITE_DB_PATH;
  process.env.SQLITE_DB_PATH = tmpDb;

  const repo = new SqliteGameRepository();
  try {
    await repo.ensureInitialized();
    repo.reseedMissingCases(SEED_DAILY_CASES, BASE_RELEASE_DATE_UTC, addUtcDays);

    const sets = await repo.getAllPublishedSets();
    assert.equal(sets.length, 30);

    const day1 = await repo.getDailySetForDate('2026-11-29');
    assert.ok(day1);
    assert.equal(day1.caseNumber, 1);

    const questions = await repo.getQuestionsBySetId(day1.id);
    assert.equal(questions.length, 7);

    await repo.recordUnmatchedInput(questions[0].id, 'ru', 'нарния', 'Нарния');
    await repo.recordUnmatchedInput(questions[0].id, 'ru', 'нарния', 'НАРНИЯ');

    const session = await repo.getOrCreateSession('repo-test-uuid-1', day1.id, 'ru');
    assert.equal(await repo.getFuzzyPromptCount(session.id, 1), 0);
    assert.equal(await repo.incrementFuzzyPromptCount(session.id, 1), 1);
    assert.equal(await repo.incrementFuzzyPromptCount(session.id, 1), 2);
  } finally {
    repo.close();
    if (prevEnv === undefined) delete process.env.SQLITE_DB_PATH;
    else process.env.SQLITE_DB_PATH = prevEnv;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('API routes enforce zero-leakage, single Intercept, fuzzy brute-force cap, and anti-replay', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'redacted-api-'));
  const tmpDb = path.join(tmpDir, 'api.db');
  const prevEnv = process.env.SQLITE_DB_PATH;
  process.env.SQLITE_DB_PATH = tmpDb;

  // Dynamic import after setting SQLITE_DB_PATH isn't needed if singleton wasn't initialized,
  // wait: reset singleton cleanly by inspecting default db? Wait: getGameRepository caches SqliteGameRepository,
  // which resolves process.env.SQLITE_DB_PATH per getDb() only on first call!
  // Let's verify using a fresh repo or ensuring this test runs with clean DB path:
  const { getGameRepository } = await import('../src/db');
  const sharedRepo = getGameRepository() as SqliteGameRepository;
  sharedRepo.close();
  sharedRepo.reseedMissingCases(SEED_DAILY_CASES, BASE_RELEASE_DATE_UTC, addUtcDays);

  try {
    const anonId = 'api-security-uuid-999';
    const dailyReq = new NextRequest(
      `http://localhost:3000/api/daily?locale=ru&anonId=${anonId}&case=1`,
    );
    const dailyRes = await getDailyHandler(dailyReq);
    assert.equal(dailyRes.status, 200);
    const dailyRaw = await dailyRes.text();
    const dailyJson = JSON.parse(dailyRaw);

    // 1. Zero-leak check: no canonical answers, synonyms, or priors in /api/daily
    assert.equal(dailyRaw.includes('priorEn'), false);
    assert.equal(dailyRaw.includes('priorRu'), false);
    assert.equal(dailyRaw.includes('synonymsEn'), false);
    assert.equal(dailyRaw.includes('Бурунди'), false);
    assert.equal(dailyRaw.includes('Швейцария'), false);
    assert.equal(dailyJson.questions.length, 7);

    const sessionId = dailyJson.session.id;

    // 2. Intercept returns Top-3 traps, and 2nd intercept call is blocked (409)
    const int1 = await postInterceptHandler(
      new NextRequest('http://localhost:3000/api/intercept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ anonId, sessionId, roundIndex: 1, locale: 'ru' }),
      }),
    );
    assert.equal(int1.status, 200);
    const int1Json = await int1.json();
    assert.equal(int1Json.intercept.traps.length, 3);

    const int2 = await postInterceptHandler(
      new NextRequest('http://localhost:3000/api/intercept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ anonId, sessionId, roundIndex: 2, locale: 'ru' }),
      }),
    );
    assert.equal(int2.status, 409);

    // 3. Fuzzy brute-force cap: max 2 confirm prompts on Round 1; 3rd resolves as BURNED
    const typo1 = await postSubmitHandler(
      new NextRequest('http://localhost:3000/api/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          anonId,
          sessionId,
          roundIndex: 1,
          locale: 'ru',
          rawInput: 'Шоколат',
          overdrive: false,
        }),
      }),
    );
    const t1Json = await typo1.json();
    assert.equal(t1Json.status, 'confirm');
    assert.equal(t1Json.remainingConfirms, 1);

    const typo2 = await postSubmitHandler(
      new NextRequest('http://localhost:3000/api/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          anonId,
          sessionId,
          roundIndex: 1,
          locale: 'ru',
          rawInput: 'Капперсы',
          overdrive: false,
        }),
      }),
    );
    const t2Json = await typo2.json();
    assert.equal(t2Json.status, 'confirm');
    assert.equal(t2Json.remainingConfirms, 0);

    const typo3 = await postSubmitHandler(
      new NextRequest('http://localhost:3000/api/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          anonId,
          sessionId,
          roundIndex: 1,
          locale: 'ru',
          rawInput: 'Шоколат',
          overdrive: false,
        }),
      }),
    );
    const t3Json = await typo3.json();
    assert.equal(t3Json.status, 'resolved');
    assert.equal(t3Json.fuzzyCapReached, true);
    assert.equal(t3Json.aftermath.submission.tier, 'BURNED');
    assert.equal(t3Json.aftermath.submission.finalStealth, 0);

    // 4. Replay protection: resubmitting Round 1 or skipping to Round 3 fails with 409
    const replayR1 = await postSubmitHandler(
      new NextRequest('http://localhost:3000/api/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          anonId,
          sessionId,
          roundIndex: 1,
          locale: 'ru',
          rawInput: 'Шипперке',
          overdrive: false,
        }),
      }),
    );
    assert.equal(replayR1.status, 409);

    const skipR3 = await postSubmitHandler(
      new NextRequest('http://localhost:3000/api/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          anonId,
          sessionId,
          roundIndex: 3,
          locale: 'ru',
          rawInput: 'Терменвокс',
          overdrive: false,
        }),
      }),
    );
    assert.equal(skipR3.status, 409);

    // 5. Double Agent single-use enforcement across rounds
    const r2Ok = await postSubmitHandler(
      new NextRequest('http://localhost:3000/api/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          anonId,
          sessionId,
          roundIndex: 2,
          locale: 'ru',
          rawInput: 'Трюфель',
          overdrive: true,
        }),
      }),
    );
    assert.equal(r2Ok.status, 200);

    const r3DoubleOverdrive = await postSubmitHandler(
      new NextRequest('http://localhost:3000/api/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          anonId,
          sessionId,
          roundIndex: 3,
          locale: 'ru',
          rawInput: 'Терменвокс',
          overdrive: true,
        }),
      }),
    );
    assert.equal(r3DoubleOverdrive.status, 409);

    // 7. Health, Stats, and Telemetry API endpoints
    const { GET: getHealthHandler } = await import('../src/app/api/health/route');
    const { GET: getStatsHandler } = await import('../src/app/api/stats/route');
    const { POST: postTelemetryHandler } = await import('../src/app/api/telemetry/route');

    const healthRes = await getHealthHandler();
    assert.equal(healthRes.status, 200);
    const healthJson = (await healthRes.json()) as { ok: boolean; cases: number };
    assert.equal(healthJson.ok, true);
    assert.equal(healthJson.cases, 30);

    const statsRes = await getStatsHandler(
      new NextRequest(`http://localhost:3000/api/stats?setId=${dailyJson.dailySet.id}&locale=ru`),
    );
    assert.equal(statsRes.status, 200);
    const statsJson = (await statsRes.json()) as { completedCount: number; avgGrace: number };
    assert.equal(typeof statsJson.completedCount, 'number');

    const badTelemetry = await postTelemetryHandler(
      new NextRequest('http://localhost:3000/api/telemetry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventName: 'hack_attempt' }),
      }),
    );
    assert.equal(badTelemetry.status, 400);

    const okTelemetry = await postTelemetryHandler(
      new NextRequest('http://localhost:3000/api/telemetry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventName: 'duel_copied', caseNumber: 1, locale: 'ru' }),
      }),
    );
    assert.equal(okTelemetry.status, 200);

    // 8. Atomic markInterceptUsed returns null on concurrent/repeat consumption
    const secondIntercept = await sharedRepo.markInterceptUsed(dailyJson.session.id, 3);
    assert.equal(secondIntercept, null);
  } finally {
    sharedRepo.close();
    if (prevEnv === undefined) delete process.env.SQLITE_DB_PATH;
    else process.env.SQLITE_DB_PATH = prevEnv;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('buildVerdictSummary generates spoiler-free emoji trail, rarest %, and drama line', async () => {
  const { buildVerdictSummary, computeSoulPosPct } = await import('../src/lib/engine');

  assert.equal(computeSoulPosPct(0, 0), 50);
  assert.ok(computeSoulPosPct(8000, 10) > 80);

  const summary = buildVerdictSummary({
    submissions: [
      { roundIndex: 1, tier: 'COVERT', overdriveUsed: false, effectivePopularity: 0.08, canonicalLabel: 'A' },
      { roundIndex: 2, tier: 'SHADOW', overdriveUsed: false, effectivePopularity: 0.03, canonicalLabel: 'B' },
      { roundIndex: 3, tier: 'GHOST', overdriveUsed: false, effectivePopularity: 0.003, canonicalLabel: 'C' },
      { roundIndex: 4, tier: 'EXPOSED', overdriveUsed: false, effectivePopularity: 0.22, canonicalLabel: 'D' },
      { roundIndex: 5, tier: 'BURNED', overdriveUsed: true, effectivePopularity: null, canonicalLabel: null },
    ],
    totalGrace: 6200,
    threatLevel: 40,
    locale: 'ru',
  });

  assert.equal(summary.emojiTrail, '☁️ 🕊️ 👑 🔥 ⚡');
  assert.equal(summary.rarestPctStr, '0.3%');
  assert.ok(summary.dramaLine.includes('5-м вопросе'));
});

test('Ghost Duel, Streamer vs Chat, High Court Appeal, and Dynamic Titles work end-to-end', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'redacted-top5-'));
  const tmpDb = path.join(tmpDir, 'test.db');
  const prevEnv = process.env.SQLITE_DB_PATH;
  process.env.SQLITE_DB_PATH = tmpDb;

  const { SqliteGameRepository } = await import('../src/db/sqlite-repository');
  const { getGameRepository } = await import('../src/db');
  const sharedRepo = getGameRepository() as InstanceType<typeof SqliteGameRepository>;
  sharedRepo.close();

  try {
    await sharedRepo.ensureInitialized();
    sharedRepo.reseedMissingCases(SEED_DAILY_CASES, BASE_RELEASE_DATE_UTC, addUtcDays);
    const { NextRequest } = await import('next/server');
    const { GET: getDaily } = await import('../src/app/api/daily/route');
    const { POST: postSubmit } = await import('../src/app/api/submit/route');
    const { POST: postDuel, GET: getDuel } = await import('../src/app/api/duels/route');
    const { POST: postRoom, GET: getRoom } = await import('../src/app/api/rooms/route');
    const { POST: postAppeal } = await import('../src/app/api/appeal/route');
    const { POST: postTitles } = await import('../src/app/api/titles/route');

    const dailyRes = await getDaily(
      new NextRequest('http://localhost:3000/api/daily?anonId=top5-tester-1&locale=en'),
    );
    const dailyJson = (await dailyRes.json()) as {
      dailySet: { id: number; caseNumber: number };
      session: { id: number };
    };

    // Submit round 1 unrecognized -> BURNED -> Appeal to High Court
    const missRes = await postSubmit(
      new NextRequest('http://localhost:3000/api/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          anonId: 'top5-tester-1',
          sessionId: dailyJson.session.id,
          roundIndex: 1,
          locale: 'en',
          rawInput: 'Andorra-Microstate',
        }),
      }),
    );
    assert.equal(missRes.status, 200);
    const missJson = (await missRes.json()) as { aftermath: { submission: { tier: string } } };
    assert.equal(missJson.aftermath.submission.tier, 'BURNED');

    const appealRes = await postAppeal(
      new NextRequest('http://localhost:3000/api/appeal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          anonId: 'top5-tester-1',
          sessionId: dailyJson.session.id,
          roundIndex: 1,
          locale: 'en',
        }),
      }),
    );
    assert.equal(appealRes.status, 200);
    const appealJson = (await appealRes.json()) as {
      granted: boolean;
      submission: { tier: string; finalStealth: number };
    };
    assert.equal(appealJson.granted, true);
    assert.equal(appealJson.submission.tier, 'GHOST');
    assert.equal(appealJson.submission.finalStealth, 1350);

    // Second appeal in same session must be rejected (409)
    const appeal2Res = await postAppeal(
      new NextRequest('http://localhost:3000/api/appeal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          anonId: 'top5-tester-1',
          sessionId: dailyJson.session.id,
          roundIndex: 1,
          locale: 'en',
        }),
      }),
    );
    assert.equal(appeal2Res.status, 409);

    // Ghost Duel creation & zero-leakage GET
    const duelRes = await postDuel(
      new NextRequest('http://localhost:3000/api/duels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          anonId: 'top5-tester-1',
          sessionId: dailyJson.session.id,
          creatorName: 'SeraphTester',
        }),
      }),
    );
    assert.equal(duelRes.status, 200);
    const duelJson = (await duelRes.json()) as { id: string };
    assert.ok(duelJson.id.startsWith('G'));

    const maskedGet = await getDuel(
      new NextRequest(`http://localhost:3000/api/duels?id=${duelJson.id}`),
    );
    const maskedJson = (await maskedGet.json()) as { rounds: Array<{ wordLabel: string | null }> };
    assert.equal(maskedJson.rounds[0].wordLabel, null);

    const revealedGet = await getDuel(
      new NextRequest(`http://localhost:3000/api/duels?id=${duelJson.id}&reveal=1`),
    );
    const revealedJson = (await revealedGet.json()) as { rounds: Array<{ wordLabel: string | null }> };
    assert.ok(revealedJson.rounds[0].wordLabel !== null);

    // Streamer vs Chat room flow
    const sRoomRes = await postRoom(
      new NextRequest('http://localhost:3000/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_streamer',
          anonId: 'streamer-host-1',
          setId: dailyJson.dailySet.id,
          caseNumber: dailyJson.dailySet.caseNumber,
          locale: 'en',
          displayName: 'Streamer',
        }),
      }),
    );
    assert.equal(sRoomRes.status, 200);
    const sRoom = (await sRoomRes.json()) as { code: string; mode: string };
    assert.equal(sRoom.mode, 'streamer');

    await postRoom(
      new NextRequest('http://localhost:3000/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'streamer_phase',
          code: sRoom.code,
          anonId: 'streamer-host-1',
          roundIndex: 1,
          phase: 'collecting',
        }),
      }),
    );

    await postRoom(
      new NextRequest('http://localhost:3000/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'streamer_vote',
          code: sRoom.code,
          anonId: 'viewer-1',
          rawInput: 'Switzerland',
        }),
      }),
    );

    const roomCheck = await getRoom(
      new NextRequest(`http://localhost:3000/api/rooms?code=${sRoom.code}`),
    );
    const roomCheckJson = (await roomCheck.json()) as {
      streamerChatTraps: Array<{ label: string; count: number }>;
      streamerTotalChatVotes: number;
    };
    assert.equal(roomCheckJson.streamerTotalChatVotes, 1);
    assert.equal(roomCheckJson.streamerChatTraps.length, 1);

    // Titles endpoint works cleanly
    const titlesRes = await postTitles(
      new NextRequest('http://localhost:3000/api/titles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ anonId: 'top5-tester-1' }),
      }),
    );
    assert.equal(titlesRes.status, 200);
  } finally {
    sharedRepo.close();
    if (prevEnv === undefined) delete process.env.SQLITE_DB_PATH;
    else process.env.SQLITE_DB_PATH = prevEnv;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('evaluateRoundScore awards continuous speed bonus PTS for faster responseMs', () => {
  const fast = evaluateRoundScore({
    effectivePopularity: 0.04,
    streakBeforeRound: 0,
    overdriveUsed: false,
    responseMs: 2_000,
  });
  const medium = evaluateRoundScore({
    effectivePopularity: 0.04,
    streakBeforeRound: 0,
    overdriveUsed: false,
    responseMs: 12_500,
  });
  const expired = evaluateRoundScore({
    effectivePopularity: 0.04,
    streakBeforeRound: 0,
    overdriveUsed: false,
    responseMs: 25_000,
  });

  assert.ok(fast.speedBonusPts > medium.speedBonusPts);
  assert.ok(medium.speedBonusPts > expired.speedBonusPts);
  assert.equal(expired.speedBonusPts, 0);
  assert.ok(fast.finalStealth > medium.finalStealth);
  assert.ok(medium.finalStealth > expired.finalStealth);
  assert.equal(fast.blitzBonus, true);
  assert.equal(expired.blitzBonus, false);
});
