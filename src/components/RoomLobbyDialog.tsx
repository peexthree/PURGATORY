'use client';

import { useEffect, useState } from 'react';
import type { Locale, RoomState, StreamerRoundPhase } from '@/db/types';
import { CauldronRoyalePanel } from './CauldronRoyalePanel';
import { DossierDialog } from './DossierDialog';
import {
  ActionCheckIcon,
  ActionCopyIcon,
  ChatTrapCageIcon,
  MascotDevilMiniIcon,
  RoomLeaveIcon,
  RoomSoulsIcon,
  RoomStartIcon,
  StreamerBroadcastIcon,
  StreamerOverlayBannerSvg,
  VerdictCrownIcon,
} from './icons';

export interface StreamerRoomState extends RoomState {
  currentQuestion?: {
    roundIndex: number;
    prompt: string;
    hint: string;
    categoryType: string;
  } | null;
}

interface RoomLobbyDialogProps {
  open: boolean;
  onClose: () => void;
  room: StreamerRoomState | null;
  anonId: string | null;
  locale: Locale;
  caseNumber: number;
  onCreateRoom: () => Promise<void>;
  onCreateStreamerRoom?: () => Promise<void>;
  onStreamerPhase?: (roundIndex: number, phase: StreamerRoundPhase) => Promise<void>;
  onStreamerVote?: (rawInput: string) => Promise<void>;
  onStreamerAnswer?: (rawInput: string) => Promise<void>;
  onJoinRoom: (code: string) => Promise<void>;
  onToggleReady: (ready: boolean) => Promise<void>;
  onStartRoom: () => Promise<void>;
  onLeaveRoom: () => void;
  roomError: string | null;
  roomLoading: boolean;
  initialRoyaleCode?: string | null;
}

export function RoomLobbyDialog({
  open,
  onClose,
  room,
  anonId,
  locale,
  caseNumber,
  onCreateRoom,
  onCreateStreamerRoom,
  onStreamerPhase,
  onStreamerVote,
  onStreamerAnswer,
  onJoinRoom,
  onToggleReady,
  onStartRoom,
  onLeaveRoom,
  roomError,
  roomLoading,
  initialRoyaleCode = null,
}: RoomLobbyDialogProps) {
  const [joinCode, setJoinCode] = useState('');
  const [royaleActive, setRoyaleActive] = useState(Boolean(initialRoyaleCode));
  const [copiedInvite, setCopiedInvite] = useState(false);

  useEffect(() => {
    if (initialRoyaleCode) setRoyaleActive(true);
  }, [initialRoyaleCode]);
  const [chatInput, setChatInput] = useState('');
  const [streamerInput, setStreamerInput] = useState('');
  const [voteSentRound, setVoteSentRound] = useState<number | null>(null);
  const [secLeft, setSecLeft] = useState<number>(0);

  useEffect(() => {
    if (!room?.roundDeadlineAt || room.roundPhase !== 'collecting') {
      setSecLeft(0);
      return;
    }
    const tick = () => {
      const diff = Math.max(0, Math.ceil((Date.parse(room.roundDeadlineAt!) - Date.now()) / 1000));
      setSecLeft(diff);
    };
    tick();
    const id = window.setInterval(tick, 300);
    return () => window.clearInterval(id);
  }, [room?.roundDeadlineAt, room?.roundPhase]);

  const isHost = Boolean(room && anonId && room.hostAnonId === anonId);
  const myMember = room?.members.find((m) => m.anonId === anonId);
  const caseStr = String(room?.caseNumber ?? caseNumber).padStart(3, '0');

  const handleCopyInvite = async () => {
    if (!room) return;
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const url = `${origin}/?room=${encodeURIComponent(room.code)}&case=${room.caseNumber}&lang=${room.locale}`;
    const text =
      locale === 'ru'
        ? [
            `🚪 ПРИГЛАШЕНИЕ В КОМНАТУ «ЧИСТИЛИЩА» // СУД #${caseStr}`,
            `Код комнаты: ${room.code}`,
            `Заходи в лобби — стартуем синхронно и сравним, кто хитрее толпы!`,
            url,
          ].join('\n')
        : [
            `🚪 PURGATORY ROOM INVITE // TRIAL #${caseStr}`,
            `Room code: ${room.code}`,
            `Join the lobby — we start together and compare scores live!`,
            url,
          ].join('\n');

    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore clipboard errors
    }
    setCopiedInvite(true);
    window.setTimeout(() => setCopiedInvite(false), 2400);
  };

  return (
    <DossierDialog
      open={open}
      onClose={onClose}
      title={
        room
          ? locale === 'ru'
            ? `КОМНАТА #${room.code}`
            : `ROOM #${room.code}`
          : locale === 'ru'
            ? 'КОМНАТЫ ДЛЯ ИГРЫ С ДРУЗЬЯМИ'
            : 'PRIVATE ROOMS'
      }
      closeLabel={locale === 'ru' ? 'Закрыть' : 'Close'}
    >
      {royaleActive && anonId ? (
        <CauldronRoyalePanel
          locale={locale}
          anonId={anonId}
          initialCode={initialRoyaleCode}
          onExit={() => setRoyaleActive(false)}
        />
      ) : !room ? (
        <div className="space-y-4">
          <p className="text-sm text-[#c2b8de]">
            {locale === 'ru'
              ? `Создайте комнату на Суд #${caseStr}, позовите друзей по ссылке и начните испытание синхронно.`
              : `Create a room for Trial #${caseStr}, invite friends via link, and start the trial together.`}
          </p>

          <button
            type="button"
            disabled={roomLoading}
            onClick={() => setRoyaleActive(true)}
            className="pg-trigger tap-target font-mono-tech flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#140c24] bg-gradient-to-r from-[#fb923c] to-[#fb4d58] px-4 py-3 text-sm font-extrabold tracking-[0.08em] text-[#140c24] uppercase shadow-[0_4px_0_#140c24] transition-all hover:brightness-105 disabled:opacity-50"
          >
            <span>💣</span>
            <span>
              {locale === 'ru'
                ? 'КОТЁЛ ПЕКЛА (BATTLE ROYALE)'
                : 'HELL CAULDRON (BATTLE ROYALE)'}
            </span>
          </button>

          <button
            type="button"
            disabled={roomLoading}
            onClick={() => void onCreateRoom()}
            className="pg-trigger tap-target font-mono-tech flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#140c24] bg-gradient-to-r from-[#67e8f9] to-[#a5f3fc] px-4 py-3 text-sm font-extrabold tracking-[0.08em] text-[#140c24] uppercase shadow-[0_4px_0_#140c24] transition-all hover:brightness-105 disabled:opacity-50"
          >
            <RoomSoulsIcon size={56} />
            <span>
              {roomLoading
                ? locale === 'ru'
                  ? 'СОЗДАНИЕ...'
                  : 'CREATING...'
                : locale === 'ru'
                  ? 'СОЗДАТЬ КОМНАТУ'
                  : 'CREATE ROOM'}
            </span>
          </button>

          {onCreateStreamerRoom ? (
            <button
              type="button"
              disabled={roomLoading}
              onClick={() => void onCreateStreamerRoom()}
              className="pg-trigger tap-target font-mono-tech flex w-full items-center justify-center gap-2.5 rounded-xl border-2 border-[#140c24] bg-gradient-to-r from-[#fb4d58] to-[#f59e0b] px-4 py-3 text-sm font-extrabold tracking-[0.08em] text-[#140c24] uppercase shadow-[0_4px_0_#140c24] transition-all hover:brightness-105 disabled:opacity-50"
            >
              <StreamerBroadcastIcon size={64} active />
              <span>
                {locale === 'ru'
                  ? 'СТРИМЕР ПРОТИВ ЧАТА (LIVE)'
                  : 'STREAMER VS CHAT (LIVE)'}
              </span>
            </button>
          ) : null}

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-[#433470]/60" />
            <span className="font-mono-tech mx-3 text-[10px] text-[#c2b8de] uppercase">
              {locale === 'ru' ? 'или войти по коду' : 'or join by code'}
            </span>
            <div className="flex-grow border-t border-[#433470]/60" />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!joinCode.trim() || roomLoading) return;
              void onJoinRoom(joinCode.trim());
            }}
            className="flex gap-2"
          >
            <label htmlFor="room-join-code" className="sr-only">
              {locale === 'ru' ? 'Код комнаты' : 'Room code'}
            </label>
            <input
              id="room-join-code"
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              maxLength={8}
              aria-label={locale === 'ru' ? 'Код комнаты' : 'Room code'}
              placeholder={locale === 'ru' ? 'КОД (НАПР. K7M3P9)' : 'CODE (E.G. K7M3P9)'}
              className="dossier-input font-mono-tech flex-1 rounded-xl border-2 border-[#7c66bd]/45 bg-[#160f30]/58 px-3.5 py-2.5 text-sm font-bold tracking-[0.14em] text-[#fdf8ef] uppercase placeholder:text-[#c2b8de]/50 focus:border-[#67e8f9] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!joinCode.trim() || roomLoading}
              className="pg-trigger font-mono-tech rounded-xl border-2 border-[#140c24] bg-[#fcd34d] px-4 py-2.5 text-xs font-extrabold tracking-[0.08em] text-[#140c24] uppercase shadow-[0_3px_0_#140c24] transition-colors hover:bg-[#fde073] disabled:opacity-50"
            >
              {locale === 'ru' ? 'ВОЙТИ' : 'JOIN'}
            </button>
          </form>

          {roomError ? (
            <div className="rounded-xl border border-[#fb4d58]/60 bg-[#fb4d58]/15 px-3 py-2 text-xs text-[#fb4d58]">
              {roomError}
            </div>
          ) : null}
        </div>
      ) : room.mode === 'streamer' ? (
        <div className="space-y-4">
          {(() => {
            const origin = typeof window !== 'undefined' ? window.location.origin : '';
            const viewerUrl = `${origin}/?room=${encodeURIComponent(room.code)}&case=${room.caseNumber}&lang=${room.locale}`;
            const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(viewerUrl)}`;
            const curRound = room.currentRound ?? 1;
            const phase = room.roundPhase ?? 'waiting';
            const traps = room.streamerChatTraps ?? [];

            return (
              <>
                <div className="flex justify-center">
                  <StreamerOverlayBannerSvg
                    active={phase === 'collecting'}
                    className="h-auto w-full max-w-[380px]"
                  />
                </div>
                <div className="cel-subcard flex flex-col gap-3 rounded-xl p-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="font-mono-tech flex items-center gap-2 text-[10px] font-bold tracking-[0.12em] text-[#fb4d58] uppercase">
                      <StreamerBroadcastIcon size={52} active={phase === 'collecting'} />
                      <span>{locale === 'ru' ? 'СТРИМЕР ПРОТИВ ЧАТА' : 'STREAMER VS CHAT'} · #{room.code}</span>
                    </div>
                    <div className="mt-1 text-xs text-[#c2b8de]">
                      {locale === 'ru'
                        ? `Испытание ${curRound}/7 · Ответов чата: ${room.streamerTotalChatVotes ?? 0}`
                        : `Trial ${curRound}/7 · Chat votes: ${room.streamerTotalChatVotes ?? 0}`}
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopyInvite()}
                      className="pg-trigger font-mono-tech mt-2 inline-flex items-center gap-1.5 rounded-lg border border-[#433470] bg-[#1b1433] px-2.5 py-1.5 text-[11px] font-bold text-[#67e8f9] hover:border-[#67e8f9]"
                    >
                      {copiedInvite ? <ActionCheckIcon size={44} /> : <ActionCopyIcon size={44} />}
                      <span>{copiedInvite ? (locale === 'ru' ? 'Скопировано' : 'Copied') : (locale === 'ru' ? 'Ссылка для чата' : 'Chat Link')}</span>
                    </button>
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrUrl}
                    alt="QR"
                    className="h-24 w-24 shrink-0 rounded-lg border-2 border-[#433470] bg-white p-1"
                  />
                </div>

                {room.currentQuestion ? (
                  <div className="cel-subcard rounded-xl border border-[#fcd34d]/40 p-3.5">
                    <div className="font-mono-tech text-[10px] tracking-[0.14em] text-[#fcd34d] uppercase">
                      {locale === 'ru' ? `ВОПРОС #${curRound}` : `TRIAL #${curRound}`} · {room.currentQuestion.categoryType}
                    </div>
                    <div className="mt-1 text-base font-bold text-[#fdf8ef]">
                      {room.currentQuestion.prompt}
                    </div>
                  </div>
                ) : null}

                {phase === 'collecting' ? (
                  <div className="rounded-xl border-2 border-[#fb4d58] bg-[#361529]/80 p-3 text-center">
                    <div className="font-mono-tech text-xs font-extrabold text-[#fb4d58] uppercase">
                      {locale === 'ru'
                        ? `⏳ ЧАТ ФОРМИРУЕТ ЛОВУШКИ · ${secLeft}с`
                        : `⏳ CHAT FORMING TRAPS · ${secLeft}s`}
                    </div>
                  </div>
                ) : null}

                {traps.length > 0 && (phase === 'streamer_turn' || phase === 'revealed' || isHost) ? (
                  <div className="cel-subcard rounded-xl p-3">
                    <div className="font-mono-tech mb-2 flex items-center gap-2 text-[10px] font-bold tracking-[0.12em] text-[#fb4d58] uppercase">
                      <ChatTrapCageIcon size={52} active={phase === 'revealed' && Boolean(room.streamerVerdict?.hitTrap)} />
                      <span>{locale === 'ru' ? 'ТОП-3 ЛОВУШКИ ЧАТА' : 'TOP-3 CHAT TRAPS'}</span>
                    </div>
                    <div className="space-y-1.5">
                      {traps.map((t, idx) => (
                        <div key={idx} className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#fdf8ef]">
                            #{idx + 1} {isHost && phase === 'collecting' ? '••••••' : t.label}
                          </span>
                          <span className="font-mono-tech text-[#fcd34d]">
                            {Math.round(t.share * 100)}% ({t.count})
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {phase === 'revealed' && room.streamerVerdict ? (
                  <div
                    className={`rounded-xl border-2 p-3.5 ${
                      room.streamerVerdict.streamerWon
                        ? 'border-[#fcd34d] bg-[#2a210d]/90 text-[#fef3c7]'
                        : 'border-[#e13b45] bg-[#330d14]/90 text-[#fecdd3]'
                    }`}
                  >
                    <div className="font-mono-tech flex items-center gap-1.5 text-xs font-extrabold uppercase">
                      {room.streamerVerdict.streamerWon ? (
                        <>
                          <VerdictCrownIcon size={16} />
                          <span>
                            {locale === 'ru'
                              ? 'СТРИМЕР ПЕРЕИГРАЛ ЧАТ!'
                              : 'STREAMER OUTSMARTED CHAT!'}
                          </span>
                        </>
                      ) : (
                        <>
                          <MascotDevilMiniIcon size={16} />
                          <span>
                            {locale === 'ru'
                              ? 'ЧАТ ПОЙМАЛ СТРИМЕРА!'
                              : 'CHAT TRAPPED THE STREAMER!'}
                          </span>
                        </>
                      )}
                    </div>
                    <div className="mt-1 text-xs">
                      {locale === 'ru' ? 'Ответ стримера: ' : 'Streamer pick: '}
                      <strong>{room.streamerVerdict.canonicalLabel ?? room.streamerVerdict.streamerInput}</strong>
                      {room.streamerVerdict.hitTrap
                        ? locale === 'ru'
                          ? ' (попал в ловушку чата!)'
                          : ' (hit a chat trap!)'
                        : !room.streamerVerdict.valid
                          ? locale === 'ru'
                            ? ' (нет в словаре)'
                            : ' (unrecognized)'
                          : ''}
                    </div>
                  </div>
                ) : null}

                {isHost && onStreamerPhase ? (
                  <div className="space-y-2">
                    {phase === 'waiting' ? (
                      <button
                        type="button"
                        disabled={roomLoading}
                        onClick={() => void onStreamerPhase(curRound, 'collecting')}
                        className="pg-trigger font-mono-tech w-full rounded-xl border-2 border-[#140c24] bg-[#fb4d58] px-4 py-3 text-xs font-extrabold text-[#fdf8ef] uppercase shadow-[0_3px_0_#140c24]"
                      >
                        {locale === 'ru'
                          ? 'ОТКРЫТЬ 15с ОКНО ДЛЯ ЧАТА'
                          : 'OPEN 15s CHAT WINDOW'}
                      </button>
                    ) : null}

                    {phase === 'collecting' ? (
                      <button
                        type="button"
                        disabled={roomLoading}
                        onClick={() => void onStreamerPhase(curRound, 'streamer_turn')}
                        className="pg-trigger font-mono-tech w-full rounded-xl border-2 border-[#140c24] bg-[#fcd34d] px-4 py-3 text-xs font-extrabold text-[#140c24] uppercase shadow-[0_3px_0_#140c24]"
                      >
                        {locale === 'ru'
                          ? 'ЗАФИКСИРОВАТЬ ЛОВУШКИ И ОТВЕТИТЬ'
                          : 'LOCK CHAT TRAPS & ANSWER'}
                      </button>
                    ) : null}

                    {phase === 'streamer_turn' && onStreamerAnswer ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!streamerInput.trim() || roomLoading) return;
                          const val = streamerInput.trim();
                          setStreamerInput('');
                          void onStreamerAnswer(val);
                        }}
                        className="flex gap-2"
                      >
                        <input
                          type="text"
                          value={streamerInput}
                          onChange={(e) => setStreamerInput(e.target.value)}
                          placeholder={
                            locale === 'ru'
                              ? 'Ваш редкий ответ (не из Топ-3)...'
                              : 'Your rare answer (dodge Top-3)...'
                          }
                          className="min-w-0 flex-1 rounded-xl border-2 border-[#433470] bg-[#140c24] px-3 py-2.5 text-sm text-[#fdf8ef] focus:border-[#fcd34d] focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={roomLoading || !streamerInput.trim()}
                          className="pg-trigger font-mono-tech rounded-xl border-2 border-[#140c24] bg-[#67e8f9] px-4 py-2.5 text-xs font-extrabold text-[#140c24] uppercase"
                        >
                          {locale === 'ru' ? 'ОТВЕТИТЬ' : 'SUBMIT'}
                        </button>
                      </form>
                    ) : null}

                    {phase === 'revealed' && curRound < 7 ? (
                      <button
                        type="button"
                        disabled={roomLoading}
                        onClick={() => void onStreamerPhase(curRound + 1, 'waiting')}
                        className="pg-trigger font-mono-tech w-full rounded-xl border-2 border-[#140c24] bg-[#fcd34d] px-4 py-3 text-xs font-extrabold text-[#140c24] uppercase shadow-[0_3px_0_#140c24]"
                      >
                        {locale === 'ru'
                          ? `СЛЕДУЮЩИЙ РАУНД (${curRound + 1}/7)`
                          : `NEXT TRIAL (${curRound + 1}/7)`}
                      </button>
                    ) : null}
                  </div>
                ) : null}

                {!isHost && phase === 'collecting' && onStreamerVote ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!chatInput.trim() || roomLoading) return;
                      const val = chatInput.trim();
                      setChatInput('');
                      setVoteSentRound(curRound);
                      void onStreamerVote(val);
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder={
                        locale === 'ru'
                          ? 'Вкинуть ответ в ловушку чата...'
                          : 'Drop an answer into chat trap...'
                      }
                      className="min-w-0 flex-1 rounded-xl border-2 border-[#433470] bg-[#140c24] px-3 py-2.5 text-sm text-[#fdf8ef] focus:border-[#fb4d58] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={roomLoading || !chatInput.trim()}
                      className="pg-trigger font-mono-tech rounded-xl border-2 border-[#140c24] bg-[#fb4d58] px-4 py-2.5 text-xs font-extrabold text-[#fdf8ef] uppercase"
                    >
                      {voteSentRound === curRound
                        ? locale === 'ru'
                          ? 'ОБНОВИТЬ'
                          : 'UPDATE'
                        : locale === 'ru'
                          ? 'ВКИНУТЬ'
                          : 'SEND'}
                    </button>
                  </form>
                ) : null}

                <button
                  type="button"
                  onClick={onLeaveRoom}
                  className="pg-trigger tap-target font-mono-tech inline-flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-[#433470] bg-[#1b1433] px-3 py-2 text-xs font-bold text-[#c2b8de] uppercase hover:border-[#fb4d58] hover:text-[#fb4d58]"
                >
                  <RoomLeaveIcon size={44} />
                  <span>{locale === 'ru' ? 'Выйти' : 'Leave'}</span>
                </button>
              </>
            );
          })()}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Status + Invite Bar */}
          <div className="cel-subcard flex flex-wrap items-center justify-between gap-2.5 rounded-xl p-3">
            <div>
              <div className="font-mono-tech text-[10px] tracking-[0.12em] text-[#c2b8de] uppercase">
                {locale === 'ru' ? `Суд #${caseStr} · Код` : `Trial #${caseStr} · Code`}
              </div>
              <div className="font-mono-tech mt-0.5 flex items-center gap-2 text-lg font-extrabold tracking-[0.14em] text-[#67e8f9]">
                <span>{room.code}</span>
                <span
                  className={`rounded-md px-2 py-0.5 text-[10px] font-bold tracking-[0.08em] uppercase ${
                    room.status === 'started'
                      ? 'bg-[#a7f3d0]/20 text-[#a7f3d0]'
                      : 'bg-[#fcd34d]/20 text-[#fcd34d]'
                  }`}
                >
                  {room.status === 'started'
                    ? locale === 'ru'
                      ? 'ИГРА ИДЁТ'
                      : 'LIVE'
                    : locale === 'ru'
                      ? 'ОЖИДАНИЕ СТАРТА'
                      : 'WAITING'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleCopyInvite()}
              className="pg-trigger font-mono-tech inline-flex items-center gap-1.5 rounded-xl border-2 border-[#140c24] bg-[#241b44] px-3 py-2 text-xs font-bold text-[#fdf8ef] uppercase shadow-[0_3px_0_#140c24] transition-colors hover:border-[#67e8f9]"
            >
              {copiedInvite ? (
                <ActionCheckIcon size={32} />
              ) : (
                <ActionCopyIcon size={32} />
              )}
              <span>
                {copiedInvite
                  ? locale === 'ru'
                    ? 'Скопировано'
                    : 'Copied'
                  : locale === 'ru'
                    ? 'Позвать друзей'
                    : 'Invite link'}
              </span>
            </button>
          </div>

          {/* Members List */}
          <div className="space-y-1.5">
            <div className="font-mono-tech text-[10px] font-bold tracking-[0.12em] text-[#c2b8de] uppercase">
              {locale === 'ru'
                ? `Участники (${room.members.length})`
                : `Players (${room.members.length})`}
            </div>
            <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
              {room.members.map((m) => {
                const isMe = m.anonId === anonId;
                return (
                  <div
                    key={m.anonId}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                      isMe
                        ? 'border-[#67e8f9] bg-[#0e2433]/65'
                        : 'border-[#433470]/60 bg-[#1b1433]/75'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#433470] bg-[#241b44] text-[11px] font-bold text-[#fcd34d]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={m.avatarUrl || '/art/avatar-default.png'}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-bold text-[#fdf8ef]">
                            {m.displayName}
                          </span>
                          {m.isHost ? (
                            <VerdictCrownIcon size={32} className="shrink-0" />
                          ) : null}
                          {isMe ? (
                            <span className="font-mono-tech rounded bg-[#67e8f9]/20 px-1.5 py-0.5 text-[9px] font-bold text-[#67e8f9] uppercase">
                              {locale === 'ru' ? 'Вы' : 'You'}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    {room.status === 'waiting' ? (
                      <span
                        className={`font-mono-tech shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                          m.isHost || m.isReady
                            ? 'bg-[#a7f3d0]/20 text-[#a7f3d0]'
                            : 'bg-[#433470]/40 text-[#c2b8de]'
                        }`}
                      >
                        {m.isHost
                          ? locale === 'ru'
                            ? 'Хост'
                            : 'Host'
                          : m.isReady
                            ? locale === 'ru'
                              ? 'Готов'
                              : 'Ready'
                            : locale === 'ru'
                              ? 'Ждёт'
                              : 'Waiting'}
                      </span>
                    ) : (
                      <div className="font-mono-tech shrink-0 text-right tabular-nums">
                        <div className="text-xs font-extrabold text-[#fcd34d]">
                          {m.totalGrace.toLocaleString()}
                        </div>
                        <div className="text-[10px] text-[#c2b8de]">
                          {m.completed
                            ? locale === 'ru'
                              ? '✓ Финиш'
                              : '✓ Done'
                            : `${m.roundsCompleted}/7`}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Lobby Controls */}
          <div className="space-y-2 pt-1">
            {room.status === 'waiting' ? (
              isHost ? (
                <button
                  type="button"
                  disabled={roomLoading}
                  onClick={() => void onStartRoom()}
                  className="pg-trigger tap-target font-mono-tech flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#140c24] bg-[#fcd34d] px-4 py-3 text-sm font-extrabold tracking-[0.08em] text-[#140c24] uppercase shadow-[0_4px_0_#140c24] transition-colors hover:bg-[#fde073] disabled:opacity-50"
                >
                  <RoomStartIcon size={40} active />
                  <span>
                    {locale === 'ru' ? 'НАЧАТЬ ИГРУ ДЛЯ ВСЕХ' : 'START GAME FOR ALL'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={roomLoading}
                  onClick={() => void onToggleReady(!(myMember?.isReady ?? false))}
                  className={`pg-trigger tap-target font-mono-tech flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#140c24] px-4 py-3 text-sm font-extrabold tracking-[0.08em] uppercase shadow-[0_4px_0_#140c24] transition-colors ${
                    myMember?.isReady
                      ? 'bg-[#a7f3d0] text-[#140c24]'
                      : 'bg-[#241b44] text-[#fdf8ef] hover:border-[#a7f3d0]'
                  }`}
                >
                  <ActionCheckIcon size={36} />
                  <span>
                    {myMember?.isReady
                      ? locale === 'ru'
                        ? 'ГОТОВ (ЖДЁМ ХОСТА)'
                        : 'READY (WAITING FOR HOST)'
                      : locale === 'ru'
                        ? 'Я ГОТОВ'
                        : 'MARK READY'}
                  </span>
                </button>
              )
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="pg-trigger tap-target font-mono-tech w-full rounded-xl border-2 border-[#140c24] bg-[#67e8f9] px-4 py-3 text-sm font-extrabold tracking-[0.08em] text-[#140c24] uppercase shadow-[0_4px_0_#140c24]"
              >
                {locale === 'ru' ? 'ВЕРНУТЬСЯ К ИГРЕ' : 'BACK TO GAME'}
              </button>
            )}

            <button
              type="button"
              onClick={onLeaveRoom}
              className="pg-trigger font-mono-tech flex w-full items-center justify-center gap-1.5 py-1.5 text-[11px] text-[#c2b8de] uppercase transition-colors hover:text-[#fb4d58]"
            >
              <RoomLeaveIcon size={32} />
              <span>{locale === 'ru' ? 'Покинуть комнату' : 'Leave room'}</span>
            </button>
          </div>
        </div>
      )}
    </DossierDialog>
  );
}
