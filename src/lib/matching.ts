import type { CanonicalAnswer, Locale } from '@/db/types';

export interface FuzzySuggestion {
  answerId: number;
  label: string;
  similarity: number;
}

export type MatchResult =
  | {
      status: 'matched';
      answer: CanonicalAnswer;
      matchedLabel: string;
      matchType: 'exact' | 'synonym' | 'compact' | 'confirmed';
    }
  | {
      status: 'confirm';
      suggestions: FuzzySuggestion[];
    }
  | {
      status: 'unrecognized';
    };

const LEADING_ARTICLES_RE = /^(the|a|an)\s+/i;
const PUNCTUATION_RE = /[.,!?;:'"«»()[\]{}/\\`~@$%^&*_=<>|—–-]+/g;
const WHITESPACE_RE = /\s+/g;

/**
 * Normalizes user or dictionary text for bilingual (EN/RU) comparison:
 * - lowercases
 * - converts Russian 'ё' -> 'е'
 * - strips diacritics (NFD)
 * - replaces hyphens/punctuation with spaces and collapses whitespace
 * - trims leading English articles for multi-word phrases
 * - preserves programming language operators (#, +)
 */
export function normalizeText(raw: string): string {
  let s = raw
    .trim()
    .toLocaleLowerCase('en-US')
    .replace(/ё/g, 'е')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(PUNCTUATION_RE, ' ')
    .replace(WHITESPACE_RE, ' ')
    .trim();

  if (s.includes(' ')) {
    s = s.replace(LEADING_ARTICLES_RE, '').trim();
  }
  return s;
}

export function compactText(normalized: string): string {
  return normalized.replace(/\s+/g, '');
}

/**
 * Optimal String Alignment (restricted Damerau-Levenshtein) distance.
 * Treats adjacent character swaps as distance 1 (ideal for mobile keyboard typos).
 */
export function damerauLevenshtein(a: string, b: string): number {
  const lenA = a.length;
  const lenB = b.length;
  if (lenA === 0) return lenB;
  if (lenB === 0) return lenA;

  const dp: number[][] = Array.from({ length: lenA + 1 }, () =>
    new Array<number>(lenB + 1).fill(0),
  );

  for (let i = 0; i <= lenA; i += 1) dp[i][0] = i;
  for (let j = 0; j <= lenB; j += 1) dp[0][j] = j;

  for (let i = 1; i <= lenA; i += 1) {
    for (let j = 1; j <= lenB; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost,
      );
      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      ) {
        val = Math.min(val, dp[i - 2][j - 2] + cost);
      }
      dp[i][j] = val;
    }
  }

  return dp[lenA][lenB];
}

function getCandidateStrings(
  answer: CanonicalAnswer,
  locale: Locale,
): { primary: string; variants: string[] } {
  const primary = locale === 'ru' ? answer.canonicalRu : answer.canonicalEn;
  const secondary = locale === 'ru' ? answer.canonicalEn : answer.canonicalRu;
  const localeSyns = locale === 'ru' ? answer.synonymsRu : answer.synonymsEn;
  const otherSyns = locale === 'ru' ? answer.synonymsEn : answer.synonymsRu;

  return {
    primary,
    variants: [primary, ...localeSyns, secondary, ...otherSyns],
  };
}

/**
 * Matches raw player input against a question's canonical answer dictionary.
 * Security & short-word safeguards:
 * 1. Exact canonical/synonym match ALWAYS takes strict priority over fuzzy.
 * 2. Short words (<= 4 chars like Iran/Iraq, Oman/Yemen, Chad/Chile) NEVER trigger fuzzy.
 * 3. confirmedAnswerId is only honored if it matches a genuine fuzzy candidate for rawInput.
 */
export function matchAnswer(
  rawInput: string,
  answers: CanonicalAnswer[],
  locale: Locale,
  options?: { confirmedAnswerId?: number | null },
): MatchResult {
  const normInput = normalizeText(rawInput);
  if (!normInput) {
    return { status: 'unrecognized' };
  }
  const compInput = compactText(normInput);

  // Pass 1: Exact canonical or synonym match (strict priority)
  for (const ans of answers) {
    const { primary, variants } = getCandidateStrings(ans, locale);
    for (let i = 0; i < variants.length; i += 1) {
      const normVar = normalizeText(variants[i]);
      if (!normVar) continue;
      if (normVar === normInput) {
        return {
          status: 'matched',
          answer: ans,
          matchedLabel: primary,
          matchType: i === 0 ? 'exact' : 'synonym',
        };
      }
    }
  }

  // Pass 2: Space-collapsed match for multi-word names >= 5 chars (e.g. "санмарино")
  if (compInput.length >= 5) {
    for (const ans of answers) {
      const { primary, variants } = getCandidateStrings(ans, locale);
      for (const variant of variants) {
        const compVar = compactText(normalizeText(variant));
        if (compVar.length >= 5 && compVar === compInput) {
          return {
            status: 'matched',
            answer: ans,
            matchedLabel: primary,
            matchType: 'compact',
          };
        }
      }
    }
  }

  // Pass 3: Fuzzy Damerau-Levenshtein match.
  // Require both input >= 4 chars and dictionary variant >= 5 chars so 3-4 letter
  // words (Iran/Iraq, Oman/Yemen, Chad/Mali) can never cross-match.
  if (normInput.length < 4) {
    return { status: 'unrecognized' };
  }

  const bestPerAnswer = new Map<number, FuzzySuggestion>();

  for (const ans of answers) {
    const { primary, variants } = getCandidateStrings(ans, locale);
    for (const variant of variants) {
      const normVar = normalizeText(variant);
      if (!normVar || normVar.length < 5) continue;

      const maxLen = Math.max(normInput.length, normVar.length);
      const dist = damerauLevenshtein(normInput, normVar);
      const similarity = 1 - dist / maxLen;

      // Length 5-6: allow at most 1 edit (unless dist === 1 on 5-char where similarity >= 0.80);
      // Length >= 7: allow similarity >= 0.80 and at most 2 edits.
      const isValidFuzzy =
        (maxLen <= 6 && dist === 1) ||
        (maxLen >= 7 && similarity >= 0.8 && dist <= 2);

      if (isValidFuzzy) {
        const existing = bestPerAnswer.get(ans.id);
        if (!existing || similarity > existing.similarity) {
          bestPerAnswer.set(ans.id, {
            answerId: ans.id,
            label: primary,
            similarity,
          });
        }
      }
    }
  }

  if (bestPerAnswer.size === 0) {
    return { status: 'unrecognized' };
  }

  const ranked = Array.from(bestPerAnswer.values()).sort(
    (a, b) => b.similarity - a.similarity,
  );
  const topScore = ranked[0].similarity;
  const closeCandidates = ranked
    .filter((item) => topScore - item.similarity <= 0.06)
    .slice(0, 2);

  if (options?.confirmedAnswerId) {
    const isGenuineCandidate = closeCandidates.some(
      (c) => c.answerId === options.confirmedAnswerId,
    );
    if (isGenuineCandidate) {
      const confirmed = answers.find((a) => a.id === options.confirmedAnswerId);
      if (confirmed) {
        const label =
          locale === 'ru' ? confirmed.canonicalRu : confirmed.canonicalEn;
        return {
          status: 'matched',
          answer: confirmed,
          matchedLabel: label,
          matchType: 'confirmed',
        };
      }
    }
  }

  return {
    status: 'confirm',
    suggestions: closeCandidates,
  };
}
