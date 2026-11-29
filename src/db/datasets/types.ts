export type AnswerTuple = [
  canonicalEn: string,
  canonicalRu: string,
  synonymsEn: string[],
  synonymsRu: string[],
  priorEn: number,
  priorRu: number,
];

export interface SeedQuestion {
  roundIndex: number;
  promptEn: string;
  promptRu: string;
  hintEn: string;
  hintRu: string;
  categoryType: string;
  answers: AnswerTuple[];
}

export interface SeedDailyCase {
  caseNumber: number;
  dayOffset: number; // 0 = base release date (2026-11-29)
  themeEn: string;
  themeRu: string;
  questions: SeedQuestion[];
}
