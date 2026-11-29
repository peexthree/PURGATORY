'use client';

import { useEffect, useState } from 'react';
import { Crown, Trophy } from 'lucide-react';
import type { LeaderboardResponse, Locale } from '@/db/types';

interface LeaderboardPanelProps {
  setId: number;
  caseNumber: number;
  locale: Locale;
  anonId: string | null;
  open: boolean;
}

export function LeaderboardPanel({
  setId,
  caseNumber,
  locale,
  anonId,
  open,
}: LeaderboardPanelProps) {
  const [tab, setTab] = useState<'daily' | 'allTime'>('daily');
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !setId) return;
    let cancelled = false;
    setLoading(true);
    const qs = new URLSearchParams({
      setId: String(setId),
      locale,
    });
    if (anonId) qs.set('anonId', anonId);

    fetch(`/api/leaderboard?${qs.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json: LeaderboardResponse | null) => {
        if (!cancelled && json) setData(json);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, setId, locale, anonId]);

  const entries = tab === 'daily' ? (data?.daily ?? []) : (data?.allTime ?? []);
  const myRank = tab === 'daily' ? data?.myDailyRank : data?.myAllTimeRank;
  const caseStr = String(caseNumber).padStart(3, '0');

  return (
    <div className="space-y-3">
      {/* Segmented Switch */}
      <div className="grid grid-cols-2 gap-1.5 rounded-xl border-2 border-[#140c24] bg-[#160f30] p-1">
        <button
          type="button"
          onClick={() => setTab('daily')}
          className={`font-mono-tech rounded-lg px-3 py-1.5 text-[11px] font-bold tracking-[0.08em] uppercase transition-colors ${
            tab === 'daily'
              ? 'bg-[#fcd34d] text-[#140c24]'
              : 'text-[#c2b8de] hover:text-[#fdf8ef]'
          }`}
        >
          {locale === 'ru' ? `Суд #${caseStr}` : `Trial #${caseStr}`}
        </button>
        <button
          type="button"
          onClick={() => setTab('allTime')}
          className={`font-mono-tech rounded-lg px-3 py-1.5 text-[11px] font-bold tracking-[0.08em] uppercase transition-colors ${
            tab === 'allTime'
              ? 'bg-[#67e8f9] text-[#140c24]'
              : 'text-[#c2b8de] hover:text-[#fdf8ef]'
          }`}
        >
          {locale === 'ru' ? 'За всё время' : 'All-Time'}
        </button>
      </div>

      {myRank !== null && myRank !== undefined ? (
        <div className="cel-subcard flex items-center justify-between rounded-xl border-[#fcd34d]/50 px-3.5 py-2 text-xs">
          <span className="font-mono-tech flex items-center gap-1.5 text-[#c2b8de] uppercase">
            <Trophy className="h-3.5 w-3.5 text-[#fcd34d]" />
            {locale === 'ru' ? 'Твоя позиция' : 'Your Rank'}
          </span>
          <span className="font-mono-tech text-sm font-extrabold text-[#fcd34d] tabular-nums">
            #{myRank}
          </span>
        </div>
      ) : null}

      {loading && !data ? (
        <div className="cel-subcard rounded-xl py-8 text-center font-mono-tech text-xs text-[#c2b8de] uppercase">
          {locale === 'ru' ? 'Загрузка рейтинга...' : 'Loading leaderboard...'}
        </div>
      ) : entries.length === 0 ? (
        <div className="cel-subcard rounded-xl py-8 text-center text-xs text-[#c2b8de]">
          {locale === 'ru'
            ? 'Пока никто не завершил этот суд. Станьте первым!'
            : 'No completed runs yet. Be the first!'}
        </div>
      ) : (
        <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
          {entries.map((entry) => {
            const rankBadgeClass =
              entry.rank === 1
                ? 'border-[#fcd34d] bg-[#fcd34d]/20 text-[#fcd34d]'
                : entry.rank === 2
                  ? 'border-[#e2e8f0] bg-[#e2e8f0]/15 text-[#e2e8f0]'
                  : entry.rank === 3
                    ? 'border-[#fb923c] bg-[#fb923c]/15 text-[#fb923c]'
                    : 'border-[#433470] bg-[#1b1433] text-[#c2b8de]';

            return (
              <div
                key={`${entry.anonId}-${entry.rank}`}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                  entry.isCurrentUser
                    ? 'border-[#67e8f9] bg-[#0e2433]/65'
                    : 'border-[#433470]/60 bg-[#1b1433]/75'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`font-mono-tech inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-xs font-extrabold tabular-nums ${rankBadgeClass}`}
                  >
                    {entry.rank === 1 ? <Crown className="h-3.5 w-3.5" /> : entry.rank}
                  </span>

                  <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#433470] bg-[#241b44] text-[11px] font-bold text-[#fcd34d]">
                    {entry.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={entry.avatarUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      entry.displayName.slice(0, 1).toUpperCase()
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-bold text-[#fdf8ef]">
                        {entry.displayName}
                      </span>
                      {entry.isCurrentUser ? (
                        <span className="font-mono-tech shrink-0 rounded bg-[#67e8f9]/20 px-1.5 py-0.5 text-[9px] font-bold text-[#67e8f9] uppercase">
                          {locale === 'ru' ? 'Вы' : 'You'}
                        </span>
                      ) : null}
                    </div>
                    <div className="font-mono-tech text-[10px] text-[#c2b8de] tabular-nums">
                      {tab === 'allTime' && entry.gamesCompleted
                        ? locale === 'ru'
                          ? `${entry.gamesCompleted} судов · ср. грех ${entry.threatLevel}%`
                          : `${entry.gamesCompleted} trials · avg sin ${entry.threatLevel}%`
                        : locale === 'ru'
                          ? `Грех ${entry.threatLevel}% · крылья ${entry.maxStreak}`
                          : `Sin ${entry.threatLevel}% · wings ${entry.maxStreak}`}
                    </div>
                  </div>
                </div>

                <div className="font-mono-tech shrink-0 text-right text-sm font-extrabold text-[#fcd34d] tabular-nums">
                  {entry.totalGrace.toLocaleString()}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
