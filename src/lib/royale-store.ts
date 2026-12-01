import { getGameRepository } from '@/db';
import type { Locale } from '@/db/types';
import { matchAnswer } from './matching';

export interface RoyalePlayer {
  anonId: string;
  displayName: string;
  alive: boolean;
  passes: number;
}

export interface RoyaleRoomState {
  code: string;
  locale: Locale;
  hostAnonId: string;
  status: 'lobby' | 'playing' | 'finished';
  hideCodeForStream: boolean;
  players: RoyalePlayer[];
  roundNumber: number;
  questionId: number | null;
  prompt: string;
  usedCanonicalIds: number[];
  usedLabels: string[];
  bombHolderAnonId: string | null;
  turnDurationSec: number;
  turnDeadlineAt: string | null;
  lastEvent: string | null;
  winnerAnonId: string | null;
  winnerName: string | null;
  updatedAt: string;
}

const APP_SETTING_PREFIX = 'royale_room:';

function generateRoyaleCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 5; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

async function pickEverydayQuestion(locale: Locale): Promise<{
  questionId: number;
  prompt: string;
}> {
  const repo = getGameRepository();
  const sets = await repo.getAllPublishedSets();
  // Prefer cases 1..7 (the curated everyday viral pool)
  const preferred = sets.filter((s) => s.caseNumber >= 1 && s.caseNumber <= 7);
  const poolSets = preferred.length > 0 ? preferred : sets;
  const chosenSet = poolSets[Math.floor(Math.random() * poolSets.length)];
  if (!chosenSet) {
    throw new Error('No published daily sets available');
  }
  const questions = await repo.getQuestionsBySetId(chosenSet.id);
  const chosenQ = questions[Math.floor(Math.random() * questions.length)];
  if (!chosenQ) {
    throw new Error('No questions in selected set');
  }
  return {
    questionId: chosenQ.id,
    prompt: locale === 'ru' ? chosenQ.promptRu : chosenQ.promptEn,
  };
}

export async function getRoyaleRoom(code: string): Promise<RoyaleRoomState | null> {
  const repo = getGameRepository();
  const raw = await repo.getAppSetting(`${APP_SETTING_PREFIX}${code.toUpperCase()}`);
  if (!raw) return null;
  try {
    const room = JSON.parse(raw) as RoyaleRoomState;
    return await advanceRoyaleIfExpired(room);
  } catch {
    return null;
  }
}

async function saveRoyaleRoom(room: RoyaleRoomState): Promise<RoyaleRoomState> {
  const repo = getGameRepository();
  room.updatedAt = new Date().toISOString();
  await repo.setAppSetting(`${APP_SETTING_PREFIX}${room.code}`, JSON.stringify(room));
  return room;
}

async function advanceRoyaleIfExpired(room: RoyaleRoomState): Promise<RoyaleRoomState> {
  if (
    room.status !== 'playing' ||
    !room.turnDeadlineAt ||
    !room.bombHolderAnonId ||
    Date.now() <= Date.parse(room.turnDeadlineAt)
  ) {
    return room;
  }

  const exploded = room.players.find((p) => p.anonId === room.bombHolderAnonId);
  if (exploded) {
    exploded.alive = false;
  }

  const alive = room.players.filter((p) => p.alive);
  if (alive.length <= 1) {
    const winner = alive[0] ?? null;
    room.status = 'finished';
    room.bombHolderAnonId = null;
    room.turnDeadlineAt = null;
    room.winnerAnonId = winner?.anonId ?? null;
    room.winnerName = winner?.displayName ?? null;
    room.lastEvent =
      room.locale === 'ru'
        ? `💥 ${exploded?.displayName ?? 'Игрок'} улетел в Котёл! Победитель: ${winner?.displayName ?? 'Никто'}`
        : `💥 ${exploded?.displayName ?? 'Player'} fell into the Cauldron! Winner: ${winner?.displayName ?? 'None'}`;
    return saveRoyaleRoom(room);
  }

  // Start next round with a fresh everyday question & reset timer to 15s
  const nextQ = await pickEverydayQuestion(room.locale);
  const nextHolder = alive[Math.floor(Math.random() * alive.length)];
  room.roundNumber += 1;
  room.questionId = nextQ.questionId;
  room.prompt = nextQ.prompt;
  room.usedCanonicalIds = [];
  room.usedLabels = [];
  room.turnDurationSec = 15;
  room.bombHolderAnonId = nextHolder.anonId;
  room.turnDeadlineAt = new Date(Date.now() + 15_000).toISOString();
  room.lastEvent =
    room.locale === 'ru'
      ? `💥 ${exploded?.displayName ?? 'Игрок'} не успел и улетел в Котёл! Новая тема для ${nextHolder.displayName}`
      : `💥 ${exploded?.displayName ?? 'Player'} exploded into the Cauldron! New topic for ${nextHolder.displayName}`;

  return saveRoyaleRoom(room);
}

export async function createRoyaleRoom(params: {
  locale: Locale;
  hostAnonId: string;
  displayName?: string;
}): Promise<RoyaleRoomState> {
  const code = generateRoyaleCode();
  const hostName = (params.displayName ?? '').trim().slice(0, 24) || (params.locale === 'ru' ? 'Хост' : 'Host');
  const room: RoyaleRoomState = {
    code,
    locale: params.locale,
    hostAnonId: params.hostAnonId,
    status: 'lobby',
    hideCodeForStream: false,
    players: [
      {
        anonId: params.hostAnonId,
        displayName: hostName,
        alive: true,
        passes: 0,
      },
    ],
    roundNumber: 0,
    questionId: null,
    prompt: '',
    usedCanonicalIds: [],
    usedLabels: [],
    bombHolderAnonId: null,
    turnDurationSec: 15,
    turnDeadlineAt: null,
    lastEvent: null,
    winnerAnonId: null,
    winnerName: null,
    updatedAt: new Date().toISOString(),
  };
  return saveRoyaleRoom(room);
}

export async function joinRoyaleRoom(params: {
  code: string;
  anonId: string;
  displayName?: string;
}): Promise<RoyaleRoomState | null> {
  const room = await getRoyaleRoom(params.code);
  if (!room) return null;

  const existing = room.players.find((p) => p.anonId === params.anonId);
  const cleanName = (params.displayName ?? '').trim().slice(0, 24);
  if (existing) {
    if (cleanName) existing.displayName = cleanName;
    return saveRoyaleRoom(room);
  }

  if (room.players.length >= 50) {
    return room;
  }

  room.players.push({
    anonId: params.anonId,
    displayName:
      cleanName ||
      (room.locale === 'ru'
        ? `Душа #${room.players.length + 1}`
        : `Soul #${room.players.length + 1}`),
    alive: room.status === 'lobby',
    passes: 0,
  });
  return saveRoyaleRoom(room);
}

export async function toggleRoyaleStreamShield(params: {
  code: string;
  hostAnonId: string;
  hideCodeForStream: boolean;
}): Promise<RoyaleRoomState | null> {
  const room = await getRoyaleRoom(params.code);
  if (!room || room.hostAnonId !== params.hostAnonId) return null;
  room.hideCodeForStream = params.hideCodeForStream;
  return saveRoyaleRoom(room);
}

export async function startRoyaleMatch(params: {
  code: string;
  hostAnonId: string;
}): Promise<{ room: RoyaleRoomState | null; error?: string }> {
  const room = await getRoyaleRoom(params.code);
  if (!room) return { room: null, error: 'Room not found' };
  if (room.hostAnonId !== params.hostAnonId) return { room: null, error: 'Only host can start' };
  if (room.players.length < 2) {
    return {
      room: null,
      error: room.locale === 'ru' ? 'Нужно минимум 2 игрока' : 'Need at least 2 players',
    };
  }

  const q = await pickEverydayQuestion(room.locale);
  for (const p of room.players) {
    p.alive = true;
    p.passes = 0;
  }
  const firstHolder = room.players[Math.floor(Math.random() * room.players.length)];

  room.status = 'playing';
  room.roundNumber = 1;
  room.questionId = q.questionId;
  room.prompt = q.prompt;
  room.usedCanonicalIds = [];
  room.usedLabels = [];
  room.turnDurationSec = 15;
  room.bombHolderAnonId = firstHolder.anonId;
  room.turnDeadlineAt = new Date(Date.now() + 15_000).toISOString();
  room.winnerAnonId = null;
  room.winnerName = null;
  room.lastEvent =
    room.locale === 'ru'
      ? `💣 Бомба у ${firstHolder.displayName}! Назови редкий ответ за 15с!`
      : `💣 ${firstHolder.displayName} holds the Bomb! Answer in 15s!`;

  return { room: await saveRoyaleRoom(room) };
}

export async function submitRoyaleAnswer(params: {
  code: string;
  anonId: string;
  rawInput: string;
}): Promise<{ room: RoyaleRoomState | null; error?: string }> {
  const room = await getRoyaleRoom(params.code);
  if (!room) return { room: null, error: 'Room not found' };
  if (room.status !== 'playing' || !room.questionId) {
    return { room: room, error: room.locale === 'ru' ? 'Матч не идёт' : 'Match is not active' };
  }
  if (room.bombHolderAnonId !== params.anonId) {
    return { room: room, error: room.locale === 'ru' ? 'Бомба сейчас не у тебя!' : 'Not your turn!' };
  }

  const repo = getGameRepository();
  const canonicals = await repo.getCanonicalAnswers(room.questionId);
  const match = matchAnswer(params.rawInput, canonicals, room.locale);

  const matchedId =
    match.status === 'matched'
      ? match.answer.id
      : match.status === 'confirm' && match.suggestions.length === 1
        ? match.suggestions[0].answerId
        : null;

  if (!matchedId) {
    return {
      room,
      error:
        room.locale === 'ru'
          ? 'Не засчитано! Попробуй другое слово быстрее!'
          : 'Not accepted! Try another word fast!',
    };
  }

  if (room.usedCanonicalIds.includes(matchedId)) {
    return {
      room,
      error:
        room.locale === 'ru'
          ? 'Этот ответ уже называли! Придумай другой!'
          : 'Already used! Pick another!',
    };
  }

  const matchedObj = canonicals.find((c) => c.id === matchedId);
  const label = matchedObj
    ? room.locale === 'ru'
      ? matchedObj.canonicalRu
      : matchedObj.canonicalEn
    : params.rawInput.trim();

  const sender = room.players.find((p) => p.anonId === params.anonId);
  if (sender) sender.passes += 1;

  room.usedCanonicalIds.push(matchedId);
  room.usedLabels.push(label);

  const alive = room.players.filter((p) => p.alive);
  const candidates = alive.filter((p) => p.anonId !== params.anonId);
  const nextHolder =
    candidates.length > 0
      ? candidates[Math.floor(Math.random() * candidates.length)]
      : alive[0];

  const nextSec = Math.max(6, 15 - Math.floor(room.usedLabels.length / 2));
  room.turnDurationSec = nextSec;
  room.bombHolderAnonId = nextHolder.anonId;
  room.turnDeadlineAt = new Date(Date.now() + nextSec * 1000).toISOString();
  room.lastEvent =
    room.locale === 'ru'
      ? `🔥 ${sender?.displayName ?? 'Игрок'} («${label}») скинул бомбу на ${nextHolder.displayName} (${nextSec}с)!`
      : `🔥 ${sender?.displayName ?? 'Player'} ("${label}") passed the bomb to ${nextHolder.displayName} (${nextSec}s)!`;

  return { room: await saveRoyaleRoom(room) };
}
