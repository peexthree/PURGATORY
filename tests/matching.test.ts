import assert from 'node:assert/strict';
import test from 'node:test';
import type { CanonicalAnswer } from '../src/db/types';
import {
  compactText,
  damerauLevenshtein,
  matchAnswer,
  normalizeText,
} from '../src/lib/matching';

function makeAnswer(
  id: number,
  canonicalEn: string,
  canonicalRu: string,
  synonymsEn: string[] = [],
  synonymsRu: string[] = [],
): CanonicalAnswer {
  return {
    id,
    questionId: 1,
    canonicalEn,
    canonicalRu,
    synonymsEn,
    synonymsRu,
    priorEn: 1,
    priorRu: 1,
    countEn: 0,
    countRu: 0,
  };
}

test('normalizeText handles ё->е, diacritics, punctuation, articles, and programming symbols', () => {
  assert.equal(normalizeText('  Ёжик  в   ТУМАНЕ! '), 'ежик в тумане');
  assert.equal(normalizeText('Сан-Марино'), 'сан марино');
  assert.equal(normalizeText('Café Crème'), 'cafe creme');
  assert.equal(normalizeText('The Dark Knight'), 'dark knight');
  assert.equal(normalizeText('A Clockwork Orange'), 'clockwork orange');
  // Preserves single-word "The" or programming operators
  assert.equal(normalizeText('C#'), 'c#');
  assert.equal(normalizeText('C++'), 'c++');
  assert.equal(compactText(normalizeText('Сан-Марино')), 'санмарино');
});

test('damerauLevenshtein treats adjacent transposition as distance 1', () => {
  assert.equal(damerauLevenshtein('abc', 'abc'), 0);
  assert.equal(damerauLevenshtein('ab', 'ba'), 1);
  assert.equal(damerauLevenshtein('португалия', 'протугалия'), 1);
  assert.equal(damerauLevenshtein('', 'test'), 4);
});

test('matchAnswer prioritizes exact/synonym/compact matches and enforces short-word & confirmation guards', () => {
  const answers: CanonicalAnswer[] = [
    makeAnswer(1, 'San Marino', 'Сан-Марино', ['Serene Republic of San Marino'], []),
    makeAnswer(2, 'Iran', 'Иран', [], []),
    makeAnswer(3, 'Iraq', 'Ирак', [], []),
    makeAnswer(4, 'Portugal', 'Португалия', [], []),
    makeAnswer(5, 'Hedgehog', 'Ёж', [], ['Ёжик']),
  ];

  // Exact match
  const exact = matchAnswer('  португалия ', answers, 'ru');
  assert.equal(exact.status, 'matched');
  if (exact.status === 'matched') {
    assert.equal(exact.answer.id, 4);
    assert.equal(exact.matchType, 'exact');
  }

  // ё -> е synonym match
  const yoMatch = matchAnswer('ежик', answers, 'ru');
  assert.equal(yoMatch.status, 'matched');
  if (yoMatch.status === 'matched') {
    assert.equal(yoMatch.answer.id, 5);
    assert.equal(yoMatch.matchType, 'synonym');
  }

  // Space-collapsed multi-word match
  const compact = matchAnswer('санмарино', answers, 'ru');
  assert.equal(compact.status, 'matched');
  if (compact.status === 'matched') {
    assert.equal(compact.answer.id, 1);
    assert.equal(compact.matchType, 'compact');
  }

  // Short-word safeguard (<= 4 chars): "Irak" must NOT fuzzy-match "Iraq" or "Iran"
  const shortWord = matchAnswer('Irak', answers, 'en');
  assert.equal(shortWord.status, 'unrecognized');

  // Typo mercy triggers confirm for longer words, and honors genuine confirmedAnswerId
  const fuzzy = matchAnswer('Португаля', answers, 'ru');
  assert.equal(fuzzy.status, 'confirm');
  if (fuzzy.status === 'confirm') {
    assert.ok(fuzzy.suggestions.some((s) => s.answerId === 4));
  }

  const confirmed = matchAnswer('Португаля', answers, 'ru', { confirmedAnswerId: 4 });
  assert.equal(confirmed.status, 'matched');
  if (confirmed.status === 'matched') {
    assert.equal(confirmed.answer.id, 4);
    assert.equal(confirmed.matchType, 'confirmed');
  }

  // Spoofed confirmedAnswerId that does not match rawInput is rejected
  const spoofed = matchAnswer('Португаля', answers, 'ru', { confirmedAnswerId: 2 });
  assert.equal(spoofed.status, 'confirm');

  // Punctuation-only input returns unrecognized
  assert.equal(matchAnswer('---!!!', answers, 'en').status, 'unrecognized');
});
