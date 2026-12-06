'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Locale } from '@/db/types';
import type { RoyaleRoomState } from '@/lib/royale-store';

interface CauldronRoyalePanelProps {
  locale: Locale;
  anonId: string;
  initialCode?: string | null;
  onExit: () => void;
}

export function CauldronRoyalePanel({
  locale,
  anonId,
  initialCode = null,
  onExit,
}: CauldronRoyalePanelProps) {
  const [room, setRoom] = useState<RoyaleRoomState | null>(null);
  const [joinCode, setJoinCode] = useState(initialCode ?? '');
  const [displayName, setDisplayName] = useState('');
  const [answerInput, setAnswerInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [obsMode, setObsMode] = useState(false);
  const [secLeft, setSecLeft] = useState(0);

  const pollRoom = useCallback(async (code: string) => {
    try {
      const res = await fetch(`/api/royale?code=${encodeURIComponent(code)}`, {
        cache: 'no-store',
      });
      if (!res.ok) return;
      const json = (await res.json()) as RoyaleRoomState;
      setRoom(json);
    } catch {
      // Ignore transient poll errors
    }
  }, []);

  useEffect(() => {
    if (!room?.code) return;
    const intervalMs = room.status === 'playing' ? 1200 : 2500;
    const id = window.setInterval(() => {
      void pollRoom(room.code);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [room?.code, room?.status, pollRoom]);

  useEffect(() => {
    if (room?.status !== 'playing' || !room.turnDeadlineAt) {
      setSecLeft(0);
      return;
    }
    const tick = () => {
      const diff = Math.max(0, Math.ceil((Date.parse(room.turnDeadlineAt!) - Date.now()) / 1000));
      setSecLeft(diff);
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [room?.status, room?.turnDeadlineAt]);

  useEffect(() => {
    if (!initialCode) return;
    const clean = initialCode.trim().toUpperCase();
    if (!clean || room) return;
    void (async () => {
      setLoading(true);
      try {
        const res = await fetch('/api/royale', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'join', code: clean, anonId }),
        });
        const json = await res.json();
        if (res.ok) setRoom(json as RoyaleRoomState);
      } finally {
        setLoading(false);
      }
    })();
  }, [initialCode, anonId, room]);

  const handleCreate = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/royale', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          locale,
          anonId,
          displayName: displayName.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError((json as { error?: string }).error ?? 'Failed');
        return;
      }
      setRoom(json as RoyaleRoomState);
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = joinCode.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/royale', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'join',
          code: clean,
          anonId,
          displayName: displayName.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError((json as { error?: string }).error ?? 'Room not found');
        return;
      }
      setRoom(json as RoyaleRoomState);
    } finally {
      setLoading(false);
    }
  };

  const handleStart = async () => {
    if (!room) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/royale', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'start', code: room.code, anonId }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError((json as { error?: string }).error ?? 'Cannot start');
        return;
      }
      setRoom(json as RoyaleRoomState);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!room || !answerInput.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/royale', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'answer',
          code: room.code,
          anonId,
          rawInput: answerInput.trim(),
        }),
      });
      const json = (await res.json()) as RoyaleRoomState & { error?: string; room?: RoyaleRoomState };
      if (!res.ok) {
        setError(json.error ?? 'Not accepted');
        if (json.room) setRoom(json.room);
        return;
      }
      setAnswerInput('');
      setRoom(json);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleHideCode = async () => {
    if (!room) return;
    const res = await fetch('/api/royale', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'shield',
        code: room.code,
        anonId,
        hideCodeForStream: !room.hideCodeForStream,
      }),
    });
    if (res.ok) {
      setRoom((await res.json()) as RoyaleRoomState);
    }
  };

  const handleCopyInvite = async () => {
    if (!room) return;
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://purga.pro';
    const url = `${origin}/?royale=${encodeURIComponent(room.code)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  if (!room) {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-mono-tech text-xs font-extrabold tracking-wider text-[#fb923c] uppercase">
            💣 {locale === 'ru' ? 'КОТЁЛ ПЕКЛА // BATTLE ROYALE' : 'HELL CAULDRON // BATTLE ROYALE'}
          </span>
          <button
            type="button"
            onClick={onExit}
            className="font-mono-tech text-[11px] font-bold text-[#c2b8de] hover:text-[#fdf8ef]"
          >
            ← {locale === 'ru' ? 'Назад' : 'Back'}
          </button>
        </div>
        <p className="text-xs leading-relaxed text-[#c2b8de]">
          {locale === 'ru'
            ? 'Горячая картошка с Адской Бомбой на 2–50 игроков! Называй верные неповторяющиеся ответы, чтобы перекинуть бомбу. Таймер сжимается с 15с до 6с!'
            : 'Hot-potato Battle Royale for 2–50 players! Name valid, unused answers to pass the Hell Bomb. Timer shrinks from 15s down to 6s!'}
        </p>
        <input
          type="text"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          maxLength={24}
          placeholder={locale === 'ru' ? 'Твой ник (опционально)' : 'Your nickname (optional)'}
          className="dossier-input font-mono-tech w-full rounded-xl border-2 border-[#7c66bd]/45 bg-[#160f30]/58 px-3 py-2 text-xs text-[#fdf8ef] placeholder:text-[#c2b8de]/50 focus:border-[#fb923c] focus:outline-none"
        />
        <button
          type="button"
          disabled={loading}
          onClick={() => void handleCreate()}
          className="pg-trigger tap-target font-mono-tech w-full rounded-xl border-2 border-[#140c24] bg-gradient-to-r from-[#fb4d58] to-[#f59e0b] px-4 py-3 text-sm font-extrabold tracking-[0.08em] text-[#140c24] uppercase shadow-[0_4px_0_#140c24] hover:brightness-105 disabled:opacity-50"
        >
          {locale === 'ru' ? '💣 СОЗДАТЬ КОТЁЛ ПЕКЛА' : '💣 CREATE CAULDRON ROYALE'}
        </button>
        <form onSubmit={handleJoin} className="flex gap-2">
          <input
            type="text"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            maxLength={6}
            placeholder={locale === 'ru' ? 'КОД КОТЛА' : 'ROYALE CODE'}
            className="dossier-input font-mono-tech flex-1 rounded-xl border-2 border-[#7c66bd]/45 bg-[#160f30]/58 px-3 py-2 text-xs font-bold tracking-[0.14em] text-[#fdf8ef] uppercase placeholder:text-[#c2b8de]/50 focus:border-[#fb923c] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!joinCode.trim() || loading}
            className="pg-trigger font-mono-tech rounded-xl border-2 border-[#140c24] bg-[#fcd34d] px-4 py-2 text-xs font-extrabold text-[#140c24] uppercase shadow-[0_3px_0_#140c24] disabled:opacity-50"
          >
            {locale === 'ru' ? 'ВОЙТИ' : 'JOIN'}
          </button>
        </form>
        {error ? (
          <div className="rounded-xl border border-[#fb4d58]/60 bg-[#fb4d58]/15 px-3 py-2 text-xs text-[#fb4d58]">
            {error}
          </div>
        ) : null}
      </div>
    );
  }

  const isHost = room.hostAnonId === anonId;
  const isMyBomb = room.bombHolderAnonId === anonId;
  const bombHolder = room.players.find((p) => p.anonId === room.bombHolderAnonId);
  const aliveCount = room.players.filter((p) => p.alive).length;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-mono-tech rounded-lg border border-[#fb923c]/60 bg-[#2e170a] px-2.5 py-1 text-xs font-extrabold tracking-widest text-[#fb923c]">
            {room.hideCodeForStream ? '🔒 *****' : `💣 ${room.code}`}
          </span>
          <button
            type="button"
            onClick={() => void handleCopyInvite()}
            className="font-mono-tech rounded-lg border border-[#433470] bg-[#1b1433] px-2 py-1 text-[10px] font-bold text-[#67e8f9] hover:border-[#67e8f9]"
          >
            {copied
              ? locale === 'ru'
                ? '✓ Скопировано'
                : '✓ Copied'
              : locale === 'ru'
                ? 'Ссылка'
                : 'Invite Link'}
          </button>
        </div>
        <div className="flex items-center gap-2">
          {isHost ? (
            <button
              type="button"
              onClick={() => void handleToggleHideCode()}
              className="font-mono-tech rounded-lg border border-[#433470] bg-[#1b1433] px-2 py-1 text-[10px] font-bold text-[#c2b8de] hover:text-[#fdf8ef]"
              title="Anti-streamsnipe"
            >
              {room.hideCodeForStream ? '👁 Show' : '🙈 Hide'}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setObsMode((v) => !v)}
            className={`font-mono-tech rounded-lg border px-2 py-1 text-[10px] font-bold ${
              obsMode
                ? 'border-[#67e8f9] bg-[#0e2433] text-[#67e8f9]'
                : 'border-[#433470] bg-[#1b1433] text-[#c2b8de]'
            }`}
          >
            OBS
          </button>
          <button
            type="button"
            onClick={() => {
              setRoom(null);
              onExit();
            }}
            className="font-mono-tech text-[11px] font-bold text-[#fb4d58]"
          >
            {locale === 'ru' ? 'Выйти' : 'Leave'}
          </button>
        </div>
      </div>

      {room.lastEvent ? (
        <div className="rounded-xl border border-[#fcd34d]/40 bg-[#160f30]/90 px-3 py-2 text-xs font-semibold text-[#fde68a]">
          {room.lastEvent}
        </div>
      ) : null}

      {room.status === 'playing' ? (
        <div className="space-y-3 rounded-2xl border-2 border-[#fb4d58] bg-[#160f30] p-3.5 shadow-[0_4px_0_#140c24]">
          <div className="flex items-center justify-between">
            <span className="font-mono-tech text-[11px] font-bold text-[#c2b8de] uppercase">
              {locale === 'ru'
                ? `Раунд ${room.roundNumber} · Живых: ${aliveCount}/${room.players.length}`
                : `Round ${room.roundNumber} · Alive: ${aliveCount}/${room.players.length}`}
            </span>
            <span
              className={`font-mono-tech rounded-lg border border-[#140c24] px-2.5 py-0.5 text-sm font-extrabold tabular-nums ${
                secLeft <= 4
                  ? 'motion-safe:animate-pulse bg-[#fb4d58] text-[#fdf8ef]'
                  : 'bg-[#fcd34d] text-[#140c24]'
              }`}
            >
              💣 {secLeft}s
            </span>
          </div>

          <div className="text-base font-extrabold text-[#fdf8ef] sm:text-lg">{room.prompt}</div>

          <div className="font-mono-tech text-xs text-[#fb923c]">
            {isMyBomb
              ? locale === 'ru'
                ? '🔥 БОМБА У ТЕБЯ! СРОЧНО ВВОДИ ОТВЕТ!'
                : '🔥 YOU HOLD THE BOMB! TYPE AN ANSWER NOW!'
              : locale === 'ru'
                ? `💣 Бомба у игрока: ${bombHolder?.displayName ?? '...'}`
                : `💣 Bomb holder: ${bombHolder?.displayName ?? '...'}`}
          </div>

          {isMyBomb ? (
            <form onSubmit={handleSubmitAnswer} className="flex gap-2">
              <input
                type="text"
                autoFocus
                value={answerInput}
                onChange={(e) => setAnswerInput(e.target.value)}
                placeholder={locale === 'ru' ? 'Быстрый ответ...' : 'Quick answer...'}
                className="dossier-input font-mono-tech flex-1 rounded-xl border-2 border-[#fb4d58] bg-[#1b1433] px-3 py-2 text-sm text-[#fdf8ef] focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || !answerInput.trim()}
                className="pg-trigger font-mono-tech rounded-xl border-2 border-[#140c24] bg-[#fcd34d] px-4 py-2 text-xs font-extrabold text-[#140c24] uppercase shadow-[0_3px_0_#140c24]"
              >
                {locale === 'ru' ? 'СКИНУТЬ' : 'PASS'}
              </button>
            </form>
          ) : null}

          {error ? (
            <div className="text-xs font-bold text-[#fb4d58]">{error}</div>
          ) : null}

          {room.usedLabels.length > 0 && !obsMode ? (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {room.usedLabels.slice(-10).map((lbl, idx) => (
                <span
                  key={`${lbl}-${idx}`}
                  className="rounded-md border border-[#433470] bg-[#1b1433] px-2 py-0.5 text-[10px] text-[#c2b8de] line-through"
                >
                  {lbl}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {room.status === 'finished' ? (
        <div className="rounded-2xl border-2 border-[#fcd34d] bg-[#2b220b]/80 p-4 text-center">
          <div className="font-mono-tech text-xs font-bold text-[#fcd34d] uppercase">
            {locale === 'ru' ? '👑 ВЛАДЫКА ПЕКЛА' : '👑 CAULDRON SURVIVOR'}
          </div>
          <div className="mt-1 text-xl font-extrabold text-[#fdf8ef]">{room.winnerName}</div>
          {isHost ? (
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleStart()}
              className="pg-trigger font-mono-tech mt-3 rounded-xl border-2 border-[#140c24] bg-[#fcd34d] px-5 py-2 text-xs font-extrabold text-[#140c24] uppercase shadow-[0_3px_0_#140c24]"
            >
              {locale === 'ru' ? 'ИГРАТЬ ЕЩЁ РАЗ' : 'PLAY AGAIN'}
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Players list */}
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
        {room.players.map((p) => (
          <div
            key={p.anonId}
            className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs ${
              !p.alive
                ? 'border-[#433470]/40 bg-[#160f30]/40 text-[#c2b8de]/40 line-through'
                : p.anonId === room.bombHolderAnonId
                  ? 'border-[#fb4d58] bg-[#361529] font-bold text-[#fdf8ef]'
                  : 'border-[#433470] bg-[#1b1433] text-[#fdf8ef]'
            }`}
          >
            <span className="truncate">
              {p.anonId === room.bombHolderAnonId ? '💣 ' : p.alive ? '😇 ' : '💀 '}
              {p.displayName}
            </span>
            <span className="font-mono-tech ml-1 text-[10px] text-[#c2b8de]">{p.passes}</span>
          </div>
        ))}
      </div>

      {room.status === 'lobby' && isHost ? (
        <button
          type="button"
          disabled={loading || room.players.length < 2}
          onClick={() => void handleStart()}
          className="pg-trigger tap-target font-mono-tech w-full rounded-xl border-2 border-[#140c24] bg-[#a7f3d0] px-4 py-2.5 text-xs font-extrabold text-[#140c24] uppercase shadow-[0_3px_0_#140c24] disabled:opacity-50"
        >
          {room.players.length < 2
            ? locale === 'ru'
              ? 'Ждём минимум 2 игроков...'
              : 'Waiting for 2+ players...'
            : locale === 'ru'
              ? `🔥 ЗАПУСТИТЬ КОТЁЛ (${room.players.length} игр.)`
              : `🔥 START CAULDRON (${room.players.length} players)`}
        </button>
      ) : null}

      {error && room.status !== 'playing' ? (
        <div className="text-xs font-bold text-[#fb4d58]">{error}</div>
      ) : null}
    </div>
  );
}
