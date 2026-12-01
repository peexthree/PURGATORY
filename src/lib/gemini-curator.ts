import { GoogleGenAI } from '@google/genai';
import { QUIP_EVENTS, type MascotQuipPool } from './quips';
import type {
  CurationAction,
  GeneratedDailySetInput,
  UnmatchedInputRecord,
} from '@/db/types';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured');
  }
  return new GoogleGenAI({ apiKey });
}

function getModelChain(): string[] {
  const primary = process.env.GEMINI_MODEL || 'gemini-4-hydrogen';
  const fallbacks = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];
  return Array.from(new Set([primary, ...fallbacks]));
}

async function generateStructuredJson<T>(
  prompt: string,
  schema: Record<string, unknown>,
): Promise<T> {
  const ai = getGeminiClient();
  const models = getModelChain();
  let lastError: unknown = null;

  for (const model of models) {
    try {
      const response = await Promise.race([
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseJsonSchema: schema,
          },
        }),
        new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new Error(`Model ${model} timed out after 15000ms`)),
            15_000,
          ),
        ),
      ]);

      const rawText = response.text;
      if (!rawText) {
        throw new Error(`Model ${model} returned empty output`);
      }
      return JSON.parse(rawText) as T;
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error ? lastError : new Error('All Gemini models failed');
}
function clampPrior(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0.02;
  return Math.max(0.005, Math.min(0.45, Math.round(n * 1000) / 1000));
}

export async function generateNextDailySetWithGemini(params: {
  caseNumber: number;
  dateUtc: string;
  recentThemes: string[];
}): Promise<GeneratedDailySetInput> {
  const prompt = `You are the Chief Game Designer for "PURGATORY // ЧИСТИЛИЩЕ" — a reverse-Family-Feud trivia game where players try to give VALID but RARE answers (avoiding obvious crowd traps).
Generate 1 complete Daily Trial (Case #${params.caseNumber} for ${params.dateUtc}).
Avoid repeating these recent themes: ${params.recentThemes.join(', ') || 'None'}.

Requirements:
- Exactly 7 rounds (roundIndex 1 through 7) sharing a cohesive, witty theme.
- CRITICAL DIFFICULTY & ACCESSIBILITY RULE: Write ONLY ultra-simple, relatable, everyday / pop-culture / situational prompts that ANYONE (Gen Alpha, Gen Z, office workers, streamers) can answer in 1-2 seconds under a 25-second timer!
  - Rounds 1-2 (instant everyday): e.g. "Something in a fridge", "Something in a bathroom", "Something red", "A pizza topping".
  - Rounds 3-4 (situational & pop culture): e.g. "An excuse for being late", "Something you can open a bottle with", "A cartoon character", "A phone app".
  - Rounds 5-7 (fun broad-pool lateral thinking): e.g. "An animal that eats fish", "Something with stripes", "Something people often lose", "Something you only have ONE of in your body".
- STRICTLY FORBIDDEN: dry academic, school-exam, or narrow encyclopedic questions (NO periodic table metals, NO Greek letters, NO obscure astronomy/moons/asteroids, NO "sovereign currency", NO "Grand Slam tournaments" with only 4 answers). Every question MUST have 40+ possible real-world answers.
- Every prompt, hint, canonical answer, and synonym must be provided in BOTH English (En) and Russian (Ru) naturally localized (conversational, NO bureaucratic wording like "суверенное государство" or "официальная валюта").
- categoryType must be one of: "EVERYDAY", "FOOD", "POPCULTURE", "OBJECTS", "ANIMALS", "SPORTS", "BRANDS", "COUNTRIES".
- Each round MUST have 25 to 35 canonical answers ranging from obvious crowd traps (prior 0.14–0.28) to medium picks (0.03–0.12) to clever rare gems (0.003–0.025).
- Include 2–4 common conversational synonyms/slang/spellings in synonymsEn and synonymsRu for each answer.
- Return ONLY valid JSON matching the schema.`;

  const schema = {
    type: 'object',
    properties: {
      themeEn: { type: 'string' },
      themeRu: { type: 'string' },
      questions: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            roundIndex: { type: 'integer' },
            promptEn: { type: 'string' },
            promptRu: { type: 'string' },
            hintEn: { type: 'string' },
            hintRu: { type: 'string' },
            categoryType: { type: 'string' },
            answers: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  canonicalEn: { type: 'string' },
                  canonicalRu: { type: 'string' },
                  synonymsEn: { type: 'array', items: { type: 'string' } },
                  synonymsRu: { type: 'array', items: { type: 'string' } },
                  priorEn: { type: 'number' },
                  priorRu: { type: 'number' },
                },
                required: [
                  'canonicalEn',
                  'canonicalRu',
                  'synonymsEn',
                  'synonymsRu',
                  'priorEn',
                  'priorRu',
                ],
              },
            },
          },
          required: [
            'roundIndex',
            'promptEn',
            'promptRu',
            'hintEn',
            'hintRu',
            'categoryType',
            'answers',
          ],
        },
      },
    },
    required: ['themeEn', 'themeRu', 'questions'],
  };

  const parsed = await generateStructuredJson<{
    themeEn: string;
    themeRu: string;
    questions: GeneratedDailySetInput['questions'];
  }>(prompt, schema);

  if (!Array.isArray(parsed.questions) || parsed.questions.length !== 7) {
    throw new Error(`Expected 7 questions, got ${parsed.questions?.length ?? 0}`);
  }

  return {
    caseNumber: params.caseNumber,
    dateUtc: params.dateUtc,
    themeEn: String(parsed.themeEn).trim(),
    themeRu: String(parsed.themeRu).trim(),
    questions: parsed.questions.map((q, idx) => ({
      roundIndex: idx + 1,
      promptEn: String(q.promptEn).trim(),
      promptRu: String(q.promptRu).trim(),
      hintEn: String(q.hintEn || '').trim(),
      hintRu: String(q.hintRu || '').trim(),
      categoryType: String(q.categoryType || 'EVERYDAY').trim().toUpperCase(),
      answers: (q.answers || []).map((a) => ({
        canonicalEn: String(a.canonicalEn).trim(),
        canonicalRu: String(a.canonicalRu).trim(),
        synonymsEn: Array.isArray(a.synonymsEn)
          ? a.synonymsEn.map((s) => String(s).trim()).filter(Boolean)
          : [],
        synonymsRu: Array.isArray(a.synonymsRu)
          ? a.synonymsRu.map((s) => String(s).trim()).filter(Boolean)
          : [],
        priorEn: clampPrior(a.priorEn),
        priorRu: clampPrior(a.priorRu),
      })),
    })),
  };
}

export async function curateUnmatchedWithGemini(
  items: UnmatchedInputRecord[],
): Promise<CurationAction[]> {
  if (items.length === 0) return [];

  const compactPayload = items.map((item) => ({
    unmatchedId: item.id,
    questionId: item.questionId,
    lang: item.lang,
    userInput: item.rawSample,
    hitCount: item.hitCount,
    question: item.lang === 'ru' ? item.promptRu : item.promptEn,
    existingCanonicals: item.existingCanonicals.slice(0, 35).map((c) => ({
      id: c.id,
      label: item.lang === 'ru' ? c.canonicalRu : c.canonicalEn,
    })),
  }));

  const prompt = `You are the Dictionary Curator for "PURGATORY // ЧИСТИЛИЩЕ".
Review these unmatched player inputs and decide for EACH item whether it is:
1) "add_synonym": A valid spelling, slang, abbreviation, or synonym of an existing canonical answer (specify canonicalAnswerId and synonym).
2) "create_answer": A genuinely valid, distinct answer to the question that was missing from the dictionary (provide canonicalEn, canonicalRu, synonymsEn, synonymsRu, priorEn, priorRu where prior is 0.01–0.12 based on how common it is).
3) "reject": Gibberish, wrong answer, spam, or off-topic.

Items:
${JSON.stringify(compactPayload)}`;

  const schema = {
    type: 'object',
    properties: {
      decisions: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            unmatchedId: { type: 'integer' },
            action: { type: 'string', enum: ['add_synonym', 'create_answer', 'reject'] },
            canonicalAnswerId: { type: 'integer' },
            synonym: { type: 'string' },
            canonicalEn: { type: 'string' },
            canonicalRu: { type: 'string' },
            synonymsEn: { type: 'array', items: { type: 'string' } },
            synonymsRu: { type: 'array', items: { type: 'string' } },
            priorEn: { type: 'number' },
            priorRu: { type: 'number' },
          },
          required: ['unmatchedId', 'action'],
        },
      },
    },
    required: ['decisions'],
  };

  const parsed = await generateStructuredJson<{
    decisions: Array<{
      unmatchedId: number;
      action: 'add_synonym' | 'create_answer' | 'reject';
      canonicalAnswerId?: number;
      synonym?: string;
      canonicalEn?: string;
      canonicalRu?: string;
      synonymsEn?: string[];
      synonymsRu?: string[];
      priorEn?: number;
      priorRu?: number;
    }>;
  }>(prompt, schema);

  const itemMap = new Map(items.map((i) => [i.id, i]));
  const actions: CurationAction[] = [];

  for (const d of parsed.decisions ?? []) {
    const src = itemMap.get(d.unmatchedId);
    if (!src) continue;

    if (
      d.action === 'add_synonym' &&
      d.canonicalAnswerId &&
      d.synonym &&
      src.existingCanonicals.some((c) => c.id === d.canonicalAnswerId)
    ) {
      actions.push({
        type: 'add_synonym',
        unmatchedId: src.id,
        questionId: src.questionId,
        lang: src.lang,
        canonicalAnswerId: d.canonicalAnswerId,
        synonym: d.synonym.trim(),
      });
    } else if (d.action === 'create_answer' && d.canonicalEn && d.canonicalRu) {
      actions.push({
        type: 'create_answer',
        unmatchedId: src.id,
        questionId: src.questionId,
        canonicalEn: d.canonicalEn.trim(),
        canonicalRu: d.canonicalRu.trim(),
        synonymsEn: (d.synonymsEn ?? []).map((s) => s.trim()).filter(Boolean),
        synonymsRu: (d.synonymsRu ?? []).map((s) => s.trim()).filter(Boolean),
        priorEn: clampPrior(d.priorEn),
        priorRu: clampPrior(d.priorRu),
      });
    } else if (d.action === 'reject') {
      actions.push({ type: 'reject', unmatchedId: src.id });
    }
  }

  return actions;
}

export interface DailyDispatchResult {
  motto: { en: string; ru: string };
  oracleTip: { en: string; ru: string };
  yesterdayDigest: { en: string; ru: string };
  mascotQuips: MascotQuipPool;
}

export async function generateDailyDispatchWithGemini(params: {
  themeEn: string;
  themeRu: string;
  statsSummary: string;
}): Promise<DailyDispatchResult> {
  const prompt = `You are the AI Oracle for "PURGATORY // ЧИСТИЛИЩЕ" (players outthink the crowd by finding rare valid answers under a 25s timer).
Generate a Daily Dispatch in BOTH natural English and natural Russian:
1) "motto": Short memorable phrase or psychological insight for the top banner (max 110 chars each).
2) "oracleTip": Tactical tip for today's trial theme "${params.themeEn}" / "${params.themeRu}" without spoilers (max 140 chars each).
3) "yesterdayDigest": Witty 1-2 sentence commentary on recent crowd telemetry: ${params.statsSummary} (max 180 chars each).
4) "mascotQuips": One fresh, lively, witty 1-sentence reaction (max 95 chars each, no quotes) for each mascot event:
   - overdrive_armed (Devil taunting when player arms 2x Faith)
   - top1_trap (Devil laughing when player picks the #1 obvious crowd trap)
   - seraph (Angel praising a super-rare <5% answer)
   - fuzzy (Angel forgiving a typo and asking for confirmation)
   - burned (Devil teasing an invalid/burned answer)
   - bargain (Devil sealing a deal for Divine Sight hints)
   - blitz_fast (Angel praising a fast <5s Blitz answer)`;

  const quipPairSchema = {
    type: 'object',
    properties: {
      en: { type: 'string' },
      ru: { type: 'string' },
    },
    required: ['en', 'ru'],
  };

  const schema = {
    type: 'object',
    properties: {
      mottoEn: { type: 'string' },
      mottoRu: { type: 'string' },
      oracleTipEn: { type: 'string' },
      oracleTipRu: { type: 'string' },
      digestEn: { type: 'string' },
      digestRu: { type: 'string' },
      mascotQuips: {
        type: 'object',
        properties: {
          overdrive_armed: quipPairSchema,
          top1_trap: quipPairSchema,
          seraph: quipPairSchema,
          fuzzy: quipPairSchema,
          burned: quipPairSchema,
          bargain: quipPairSchema,
          blitz_fast: quipPairSchema,
        },
        required: QUIP_EVENTS,
      },
    },
    required: [
      'mottoEn',
      'mottoRu',
      'oracleTipEn',
      'oracleTipRu',
      'digestEn',
      'digestRu',
      'mascotQuips',
    ],
  };

  const parsed = await generateStructuredJson<{
    mottoEn?: string;
    mottoRu?: string;
    oracleTipEn?: string;
    oracleTipRu?: string;
    digestEn?: string;
    digestRu?: string;
    mascotQuips?: Record<string, { en?: string; ru?: string }>;
  }>(prompt, schema);
  if (!parsed.mottoEn || !parsed.mottoRu) {
    throw new Error('Gemini daily dispatch missing motto fields');
  }

  const mascotQuips: MascotQuipPool = {};
  for (const event of QUIP_EVENTS) {
    const item = parsed.mascotQuips?.[event];
    const en = item?.en?.trim().slice(0, 110);
    const ru = item?.ru?.trim().slice(0, 110);
    if (en || ru) {
      mascotQuips[event] = {
        en: en ? [en] : [],
        ru: ru ? [ru] : [],
      };
    }
  }

  return {
    motto: {
      en: parsed.mottoEn.trim().slice(0, 140),
      ru: parsed.mottoRu.trim().slice(0, 140),
    },
    oracleTip: {
      en: (parsed.oracleTipEn ?? '').trim().slice(0, 180),
      ru: (parsed.oracleTipRu ?? '').trim().slice(0, 180),
    },
    yesterdayDigest: {
      en: (parsed.digestEn ?? '').trim().slice(0, 220),
      ru: (parsed.digestRu ?? '').trim().slice(0, 220),
    },
    mascotQuips,
  };
}

export interface AppealJudgment {
  granted: boolean;
  matchedCanonicalId: number | null;
  newCanonicalEn: string;
  newCanonicalRu: string;
  judgeCommentEn: string;
  judgeCommentRu: string;
}

export async function judgeAppealWithGemini(params: {
  promptEn: string;
  promptRu: string;
  categoryType: string;
  rawInput: string;
  locale: 'en' | 'ru';
  existingCanonicals: Array<{
    id: number;
    canonicalEn: string;
    canonicalRu: string;
  }>;
}): Promise<AppealJudgment> {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    // Graceful local/test fallback when Gemini API key is not configured
    const clean = params.rawInput.trim();
    const looksPlausible = clean.length >= 3 && !/[0-9]{4,}|asdf|qwerty|test/i.test(clean);
    return {
      granted: looksPlausible,
      matchedCanonicalId: null,
      newCanonicalEn: clean,
      newCanonicalRu: clean,
      judgeCommentEn: looksPlausible
        ? `Bold, mortal—"${clean}" is technically valid. The High Court grants +1350 Grace.`
        : `Pathetic excuse, mortal. Double Sin upon your soul.`,
      judgeCommentRu: looksPlausible
        ? `Дерзко, смертный, но «${clean}» технически верно. +1350 Благодати.`
        : `Жалкая отговорка, смертный — двойной Грех.`,
    };
  }

  const existingList = params.existingCanonicals
    .slice(0, 20)
    .map((c) => `id=${c.id}: "${c.canonicalEn}" / "${c.canonicalRu}"`)
    .join('; ');

  const prompt = `You are the High Court Judge of "PURGATORY // ЧИСТИЛИЩЕ".
A mortal is appealing a rejected answer in a reverse-Family-Feud trivia trial.

Question (EN): "${params.promptEn}"
Question (RU): "${params.promptRu}"
Category: ${params.categoryType}
Player's appealed answer (${params.locale.toUpperCase()}): "${params.rawInput}"
Existing accepted answers: ${existingList || 'None'}

Rules for judgment:
- GRANT (granted=true) if the player's answer is a genuinely valid, real-world, non-gibberish answer to the question (even if rare, clever, niche, or a synonym/variant of an existing answer).
- If it is a synonym/spelling variant of an existing answer, set matchedCanonicalId to that answer's numeric id. Otherwise set matchedCanonicalId to null and provide clean normalized newCanonicalEn and newCanonicalRu.
- DENY (granted=false) if it is gibberish, off-topic, too vague/nonsensical, or invalid for the prompt.
- Write a punchy, sarcastic, screenshot-worthy 1-2 sentence verdict in BOTH English (judgeCommentEn) and Russian (judgeCommentRu) in Purgatory High Court style (max 160 chars each, no filler).
  Example granted RU: "Дерзко, смертный, но «зубы» реально открывают пиво. +1350 Благодати."
  Example denied RU: "В холодильнике? Разве что твои мечты. Двойной Грех!"`;

  const schema = {
    type: 'object',
    properties: {
      granted: { type: 'boolean' },
      matchedCanonicalId: { type: ['integer', 'null'] },
      newCanonicalEn: { type: 'string' },
      newCanonicalRu: { type: 'string' },
      judgeCommentEn: { type: 'string' },
      judgeCommentRu: { type: 'string' },
    },
    required: [
      'granted',
      'matchedCanonicalId',
      'newCanonicalEn',
      'newCanonicalRu',
      'judgeCommentEn',
      'judgeCommentRu',
    ],
  };

  const parsed = await generateStructuredJson<Partial<AppealJudgment>>(prompt, schema);
  const validIds = new Set(params.existingCanonicals.map((c) => c.id));
  const matchedId =
    typeof parsed.matchedCanonicalId === 'number' && validIds.has(parsed.matchedCanonicalId)
      ? parsed.matchedCanonicalId
      : null;

  return {
    granted: Boolean(parsed.granted),
    matchedCanonicalId: matchedId,
    newCanonicalEn: (parsed.newCanonicalEn || params.rawInput).trim().slice(0, 80),
    newCanonicalRu: (parsed.newCanonicalRu || params.rawInput).trim().slice(0, 80),
    judgeCommentEn: (
      parsed.judgeCommentEn ||
      (parsed.granted
        ? 'Bold, mortal, yet technically valid. +1350 Grace.'
        : 'Pathetic excuse — double Sin.')
    )
      .trim()
      .slice(0, 180),
    judgeCommentRu: (
      parsed.judgeCommentRu ||
      (parsed.granted
        ? 'Дерзко, смертный, но технически верно. +1350 Благодати.'
        : 'Жалкая отговорка — двойной Грех.')
    )
      .trim()
      .slice(0, 180),
  };
}
