'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Locale, RoomState, StreamerRoundPhase } from '@/db/types';
import type { StreamerRoomState } from '@/components/RoomLobbyDialog';

interface UseRoomSessionOptions {
  anonId: string | undefined;
  setId: number | undefined;
  caseNumber: number | undefined;
  locale: Locale;
  displayName: string;
  avatarUrl: string | null;
  onCaseSelect: (caseNumber: number) => void;
  onEnterTrial: () => void;
}

/**
 * Encapsulates synchronous room & streamer lobby state, actions, and polling.
 */
export function useRoomSession({
  anonId,
  setId,
  caseNumber,
  locale,
  displayName,
  avatarUrl,
  onCaseSelect,
  onEnterTrial,
}: UseRoomSessionOptions) {
  const [roomOpen, setRoomOpen] = useState(false);
  const [activeRoom, setActiveRoom] = useState<StreamerRoomState | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [roomLoading, setRoomLoading] = useState(false);
  const pendingRoomCodeRef = useRef<string | null>(null);
  const prevRoomStatusRef = useRef<'waiting' | 'started' | null>(null);

  const handleCreateRoom = useCallback(async () => {
    if (!anonId || !setId || caseNumber === undefined) return;
    setRoomLoading(true);
    setRoomError(null);
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          anonId,
          setId,
          caseNumber,
          locale,
          displayName,
          avatarUrl,
        }),
      });
      if (!res.ok) {
        setRoomError(locale === 'ru' ? 'Не удалось создать комнату' : 'Failed to create room');
        return;
      }
      const room = (await res.json()) as StreamerRoomState;
      prevRoomStatusRef.current = room.status;
      setActiveRoom(room);
    } catch {
      setRoomError(locale === 'ru' ? 'Ошибка сети' : 'Network error');
    } finally {
      setRoomLoading(false);
    }
  }, [anonId, setId, caseNumber, locale, displayName, avatarUrl]);

  const handleCreateStreamerRoom = useCallback(async () => {
    if (!anonId || !setId || caseNumber === undefined) return;
    setRoomLoading(true);
    setRoomError(null);
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_streamer',
          anonId,
          setId,
          caseNumber,
          locale,
          displayName,
          avatarUrl,
        }),
      });
      if (!res.ok) {
        setRoomError(locale === 'ru' ? 'Не удалось создать лайв-комнату' : 'Failed to create live room');
        return;
      }
      const room = (await res.json()) as StreamerRoomState;
      setActiveRoom(room);
    } catch {
      setRoomError(locale === 'ru' ? 'Ошибка сети' : 'Network error');
    } finally {
      setRoomLoading(false);
    }
  }, [anonId, setId, caseNumber, locale, displayName, avatarUrl]);

  const handleStreamerPhase = useCallback(
    async (roundIndex: number, phase: StreamerRoundPhase) => {
      if (!anonId || !activeRoom) return;
      setRoomLoading(true);
      try {
        const res = await fetch('/api/rooms', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'streamer_phase',
            code: activeRoom.code,
            anonId,
            roundIndex,
            phase,
          }),
        });
        if (res.ok) {
          const updated = (await res.json()) as StreamerRoomState;
          setActiveRoom(updated);
        }
      } finally {
        setRoomLoading(false);
      }
    },
    [anonId, activeRoom],
  );

  const handleStreamerVote = useCallback(
    async (rawInput: string) => {
      if (!anonId || !activeRoom) return;
      setRoomLoading(true);
      try {
        const res = await fetch('/api/rooms', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'streamer_vote',
            code: activeRoom.code,
            anonId,
            displayName,
            rawInput,
          }),
        });
        if (res.ok) {
          const updated = (await res.json()) as StreamerRoomState;
          setActiveRoom(updated);
        }
      } finally {
        setRoomLoading(false);
      }
    },
    [anonId, activeRoom, displayName],
  );

  const handleStreamerAnswer = useCallback(
    async (rawInput: string) => {
      if (!anonId || !activeRoom) return;
      setRoomLoading(true);
      try {
        const res = await fetch('/api/rooms', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'streamer_answer',
            code: activeRoom.code,
            anonId,
            rawInput,
          }),
        });
        if (res.ok) {
          const updated = (await res.json()) as StreamerRoomState;
          setActiveRoom(updated);
        }
      } finally {
        setRoomLoading(false);
      }
    },
    [anonId, activeRoom],
  );

  const handleJoinRoom = useCallback(
    async (code: string) => {
      if (!anonId) return;
      setRoomLoading(true);
      setRoomError(null);
      try {
        const res = await fetch('/api/rooms', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'join',
            code,
            anonId,
            displayName,
            avatarUrl,
          }),
        });
        if (!res.ok) {
          setRoomError(locale === 'ru' ? 'Комната не найдена' : 'Room not found');
          return;
        }
        const room = (await res.json()) as RoomState;
        prevRoomStatusRef.current = room.status;
        setActiveRoom(room);
        onCaseSelect(room.caseNumber);
        setRoomOpen(room.status === 'waiting');
      } catch {
        setRoomError(locale === 'ru' ? 'Ошибка сети' : 'Network error');
      } finally {
        setRoomLoading(false);
      }
    },
    [anonId, locale, displayName, avatarUrl, onCaseSelect],
  );

  const handleToggleReady = useCallback(
    async (isReady: boolean) => {
      if (!anonId || !activeRoom) return;
      setRoomLoading(true);
      try {
        const res = await fetch('/api/rooms', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'ready',
            code: activeRoom.code,
            anonId,
            isReady,
          }),
        });
        if (res.ok) {
          const room = (await res.json()) as RoomState;
          setActiveRoom(room);
        }
      } finally {
        setRoomLoading(false);
      }
    },
    [anonId, activeRoom],
  );

  const handleStartRoom = useCallback(async () => {
    if (!anonId || !activeRoom) return;
    setRoomLoading(true);
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'start',
          code: activeRoom.code,
          anonId,
        }),
      });
      if (res.ok) {
        const room = (await res.json()) as RoomState;
        prevRoomStatusRef.current = room.status;
        setActiveRoom(room);
        setRoomOpen(false);
      }
    } finally {
      setRoomLoading(false);
    }
  }, [anonId, activeRoom]);

  const handleLeaveRoom = useCallback(() => {
    setActiveRoom(null);
    prevRoomStatusRef.current = null;
    setRoomError(null);
  }, []);

  // Auto-join room from ?room=CODE invite link
  useEffect(() => {
    const code = pendingRoomCodeRef.current;
    if (!code || !anonId) return;
    pendingRoomCodeRef.current = null;
    void handleJoinRoom(code);
  }, [anonId, handleJoinRoom]);

  // Poll active room every 2.5s when tab is visible
  useEffect(() => {
    if (!activeRoom?.code) return;
    let cancelled = false;
    const poll = async () => {
      if (document.visibilityState === 'hidden') return;
      try {
        const res = await fetch(`/api/rooms?code=${encodeURIComponent(activeRoom.code)}`);
        if (!res.ok || cancelled) return;
        const next = (await res.json()) as StreamerRoomState;
        if (cancelled) return;
        if (
          prevRoomStatusRef.current === 'waiting' &&
          next.status === 'started' &&
          next.mode !== 'streamer'
        ) {
          onCaseSelect(next.caseNumber);
          setRoomOpen(false);
          onEnterTrial();
        }
        prevRoomStatusRef.current = next.status;
        setActiveRoom(next);
      } catch {
        // ignore transient poll failures
      }
    };
    const id = window.setInterval(() => {
      void poll();
    }, 2500);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [activeRoom?.code, onCaseSelect, onEnterTrial]);

  return {
    roomOpen,
    setRoomOpen,
    activeRoom,
    roomError,
    setRoomError,
    roomLoading,
    pendingRoomCodeRef,
    handleCreateRoom,
    handleCreateStreamerRoom,
    handleStreamerPhase,
    handleStreamerVote,
    handleStreamerAnswer,
    handleJoinRoom,
    handleToggleReady,
    handleStartRoom,
    handleLeaveRoom,
  };
}
