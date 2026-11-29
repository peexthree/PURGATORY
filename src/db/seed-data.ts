import { CASES_1_TO_3 } from './datasets/cases-1-3';
import { CASES_4_TO_7 } from './datasets/cases-4-7';
import { CASES_8_TO_14 } from './datasets/cases-8-14';
import { CASES_15_TO_21 } from './datasets/cases-15-21';
import { CASES_22_TO_30 } from './datasets/cases-22-30';
import { EXPANSIONS_1_TO_3 } from './datasets/expansions-1-3';
import { EXPANSIONS_4_TO_7 } from './datasets/expansions-4-7';
import type { AnswerTuple, SeedDailyCase } from './datasets/types';

const ALL_EXPANSIONS: Record<string, AnswerTuple[]> = {
  ...EXPANSIONS_1_TO_3,
  ...EXPANSIONS_4_TO_7,
};

function mergeCases(cases: SeedDailyCase[]): SeedDailyCase[] {
  return cases.map((c) => ({
    ...c,
    questions: c.questions.map((q) => {
      const extra = ALL_EXPANSIONS[`${c.caseNumber}:${q.roundIndex}`] ?? [];
      return {
        ...q,
        answers: [...q.answers, ...extra],
      };
    }),
  }));
}

export const SEED_DAILY_CASES: SeedDailyCase[] = mergeCases([
  ...CASES_1_TO_3,
  ...CASES_4_TO_7,
  ...CASES_8_TO_14,
  ...CASES_15_TO_21,
  ...CASES_22_TO_30,
]);

// Base release UTC date for Case #001 (dayOffset = 0)
export const BASE_RELEASE_DATE_UTC = '2026-11-29';

export function addUtcDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}
