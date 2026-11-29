import { GoogleGenAI } from '@google/genai';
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

function getModelName(): string {
  return process.env.GEMINI_MODEL || 'gemini-4-hydrogen';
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
  const ai = getGeminiClient();
  const model = getModelName();

  const prompt = `You are the Chief Game Designer for "PURGATORY // ЧИСТИЛИЩЕ" — a reverse-Family-Feud trivia game where players try to give VALID but RARE answers (avoiding obvious crowd traps).
Generate 1 complete Daily Trial (Case #${params.caseNumber} for ${params.dateUtc}).
Avoid repeating these recent themes: ${params.recentThemes.join(', ') || 'None'}.

Requirements:
- Exactly 7 rounds (roundIndex 1 through 7) sharing a cohesive, witty theme.
- Every prompt, hint, canonical answer, and synonym must be provided in BOTH English (En) and Russian (Ru) naturally localized (not literal machine translation).
- categoryType must be one of: "COUNTRIES", "ANIMALS", "MOVIES", "FOOD", "PROFESSIONS", "OBJECTS", "MYTHOLOGY", "SCIENCE", "BRANDS", "EVERYDAY".
- Each round MUST have 16 to 22 canonical answers ranging from obvious crowd traps (prior 0.14–0.30) to medium picks (0.04–0.12) to clever rare gems (0.008–0.035).
- Include 2–5 common synonyms/spellings in synonymsEn and synonymsRu for each answer.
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

  const interaction = await ai.interactions.create({
    model,
    input: prompt,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema,
    },
  });

  const rawText = interaction.output_text;
  if (!rawText) {
    throw new Error('Gemini returned empty output when generating daily set');
  }

  const parsed = JSON.parse(rawText) as {
    themeEn: string;
    themeRu: string;
    questions: GeneratedDailySetInput['questions'];
  };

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
  const ai = getGeminiClient();
  const model = getModelName();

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

  const interaction = await ai.interactions.create({
    model,
    input: prompt,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema,
    },
  });

  const rawText = interaction.output_text;
  if (!rawText) return [];

  const parsed = JSON.parse(rawText) as {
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
  };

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

export async function generateDailyMottoWithGemini(params: {
  themeEn: string;
  themeRu: string;
}): Promise<{ en: string; ru: string }> {
  const ai = getGeminiClient();
  const model = getModelName();

  const prompt = `Write one short, memorable, genuinely useful or thought-provoking phrase (max 110 characters per language) for the top banner of the game "PURGATORY // ЧИСТИЛИЩЕ" (where players outthink the crowd by finding rare valid answers under a 30s Blitz timer).
Today's trial theme: "${params.themeEn}" / "${params.themeRu}".
It can be a sharp psychological insight about how crowds think, a clever life/memory tip, or a witty Purgatory proverb — NOT generic filler.
Provide natural English ("en") and natural Russian ("ru").`;

  const schema = {
    type: 'object',
    properties: {
      en: { type: 'string' },
      ru: { type: 'string' },
    },
    required: ['en', 'ru'],
  };

  const interaction = await ai.interactions.create({
    model,
    input: prompt,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema,
    },
  });

  const rawText = interaction.output_text;
  if (!rawText) {
    throw new Error('Gemini returned empty output for daily motto');
  }

  const parsed = JSON.parse(rawText) as { en?: string; ru?: string };
  if (!parsed.en || !parsed.ru) {
    throw new Error('Gemini daily motto missing en/ru fields');
  }

  return {
    en: parsed.en.trim().slice(0, 140),
    ru: parsed.ru.trim().slice(0, 140),
  };
}
