'use client';

import { useState } from 'react';
import type { Locale, RoomState } from '@/db/types';
import { DossierDialog } from './DossierDialog';
import {
  ActionCheckIcon,
  ActionCopyIcon,
  RoomLeaveIcon,
  RoomSoulsIcon,
  RoomStartIcon,
  VerdictCrownIcon,
} from './icons';

interface RoomLobbyDialogProps {
  open: boolean;
  onClose: () => void;
  room: RoomState | null;
  anonId: string | null;
  locale: Locale;
  caseNumber: number;
  onCreateRoom: () => Promise<void>;
  onJoinRoom: (code: string) => Promise<void>;
  onToggleReady: (ready: boolean) => Promise<void>;
  onStartRoom: () => Promise<void>;
  onLeaveRoom: () => void;
  roomError: string | null;
  roomLoading: boolean;
}

export function RoomLobbyDialog({
  open,
  onClose,
  room,
  anonId,
  locale,
  caseNumber,
  onCreateRoom,
  onJoinRoom,
  onToggleReady,
  onStartRoom,
  onLeaveRoom,
  roomError,
  roomLoading,
}: RoomLobbyDialogProps) {
  const [joinCode, setJoinCode] = useState('');
  const [copiedInvite, setCopiedInvite] = useState(false);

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
      {!room ? (
        <div className="space-y-4">
          <p className="text-sm text-[#c2b8de]">
            {locale === 'ru'
              ? `Создайте комнату на Суд #${caseStr}, позовите друзей по ссылке и начните испытание синхронно.`
              : `Create a room for Trial #${caseStr}, invite friends via link, and start the trial together.`}
          </p>

          <button
            type="button"
            disabled={roomLoading}
            onClick={() => void onCreateRoom()}
            className="pg-trigger tap-target font-mono-tech flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#140c24] bg-gradient-to-r from-[#67e8f9] to-[#a5f3fc] px-4 py-3 text-sm font-extrabold tracking-[0.08em] text-[#140c24] uppercase shadow-[0_4px_0_#140c24] transition-all hover:brightness-105 disabled:opacity-50"
          >
            <RoomSoulsIcon size={20} />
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
                <ActionCheckIcon size={16} />
              ) : (
                <ActionCopyIcon size={16} />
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
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#433470] bg-[#241b44] text-[11px] font-bold text-[#fcd34d]">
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
                            <VerdictCrownIcon size={16} className="shrink-0" />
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
                  <RoomStartIcon size={20} active />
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
                  <ActionCheckIcon size={18} />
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
              <RoomLeaveIcon size={16} />
              <span>{locale === 'ru' ? 'Покинуть комнату' : 'Leave room'}</span>
            </button>
          </div>
        </div>
      )}
    </DossierDialog>
  );
}
