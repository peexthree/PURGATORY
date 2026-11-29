'use client';

import type { GlobalDailyStats, Locale } from '@/db/types';
import { Flame, Sparkles, Trophy, Users } from 'lucide-react';

interface GlobalInsightsDashboardProps {
  stats: GlobalDailyStats | null;
  caseNumber: number;
  locale: Locale;
  dailyDispatch?: {
    oracleTip?: { en: string; ru: string };
    yesterdayDigest?: { en: string; ru: string };
  } | null;
}

export function GlobalInsightsDashboard({
  stats,
  caseNumber,
  locale,
  dailyDispatch = null,
}: GlobalInsightsDashboardProps) {
  const isRu = locale === 'ru';
  const caseStr = String(caseNumber).padStart(3, '0');

  if (!stats) {
    return (
      <div className="cel-subcard rounded-xl py-6 text-center font-mono-tech text-xs text-[#c2b8de] uppercase">
        {isRu ? 'Сбор телеметрии Чистилища...' : 'Gathering Purgatory telemetry...'}
      </div>
    );
  }

  const c = stats.community;

  return (
    <div className="space-y-3">
      {/* AI Oracle Daily Dispatch (Tip + Digest) */}
      {dailyDispatch?.oracleTip || dailyDispatch?.yesterdayDigest ? (
        <div className="cel-subcard space-y-2 rounded-xl border-[#fcd34d]/45 p-3">
          {dailyDispatch.oracleTip ? (
            <div>
              <div className="font-mono-tech text-[10px] font-bold tracking-[0.12em] text-[#fcd34d] uppercase">
                {isRu ? 'Совет Оракула на сегодня' : "Today's Oracle Tip"}
              </div>
              <p className="mt-0.5 text-xs font-semibold text-[#fdf8ef]">
                {isRu ? dailyDispatch.oracleTip.ru : dailyDispatch.oracleTip.en}
              </p>
            </div>
          ) : null}
          {dailyDispatch.yesterdayDigest ? (
            <div>
              <div className="font-mono-tech text-[10px] font-bold tracking-[0.12em] text-[#67e8f9] uppercase">
                {isRu ? 'Сводка Оракула' : 'Oracle Digest'}
              </div>
              <p className="mt-0.5 text-xs text-[#c2b8de]">
                {isRu
                  ? dailyDispatch.yesterdayDigest.ru
                  : dailyDispatch.yesterdayDigest.en}
              </p>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Today's Case Summary */}
      <div className="cel-subcard rounded-xl p-3">
        <div className="font-mono-tech mb-2 text-[10px] font-bold tracking-[0.12em] text-[#fcd34d] uppercase">
          {isRu ? `Сводка Суда #${caseStr}` : `Trial #${caseStr} Summary`}
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-lg border border-[#433470]/70 bg-[#160f30]/80 px-2.5 py-2">
            <div className="font-mono-tech text-[10px] text-[#c2b8de] uppercase">
              {isRu ? 'Прошли суд' : 'Completed'}
            </div>
            <div className="font-mono-tech text-base font-extrabold text-[#fdf8ef] tabular-nums">
              {stats.completedCount}
            </div>
          </div>
          <div className="rounded-lg border border-[#433470]/70 bg-[#160f30]/80 px-2.5 py-2">
            <div className="font-mono-tech text-[10px] text-[#c2b8de] uppercase">
              {isRu ? 'Сред. Благодать' : 'Avg Grace'}
            </div>
            <div className="font-mono-tech text-base font-extrabold text-[#67e8f9] tabular-nums">
              {stats.avgGrace.toLocaleString()}
            </div>
          </div>
          <div className="rounded-lg border border-[#433470]/70 bg-[#160f30]/80 px-2.5 py-2">
            <div className="font-mono-tech text-[10px] text-[#c2b8de] uppercase">
              {isRu ? 'Сред. Грех' : 'Avg Sin'}
            </div>
            <div className="font-mono-tech text-base font-extrabold text-[#fb4d58] tabular-nums">
              {stats.avgSin}%
            </div>
          </div>
          <div className="rounded-lg border border-[#433470]/70 bg-[#160f30]/80 px-2.5 py-2">
            <div className="font-mono-tech text-[10px] text-[#c2b8de] uppercase">
              {isRu ? 'Рекорд дела' : 'Top Grace'}
            </div>
            <div className="font-mono-tech text-base font-extrabold text-[#fcd34d] tabular-nums">
              {stats.topGrace.toLocaleString()}
            </div>
          </div>
        </div>
      </div>

      {/* All-Time Community Insights */}
      {c ? (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="cel-subcard rounded-xl px-3 py-2.5">
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#c2b8de] uppercase font-mono-tech">
                <Users className="h-3.5 w-3.5 text-[#67e8f9]" />
                <span>{isRu ? 'Всего душ' : 'Souls Judged'}</span>
              </div>
              <div className="font-mono-tech mt-1 text-lg font-extrabold text-[#fdf8ef] tabular-nums">
                {c.totalSoulsJudged.toLocaleString()}
              </div>
              <div className="font-mono-tech text-[10px] text-[#c2b8de]">
                {c.totalAnswersSubmitted.toLocaleString()}{' '}
                {isRu ? 'ответов' : 'answers'}
              </div>
            </div>

            <div className="cel-subcard rounded-xl px-3 py-2.5">
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#c2b8de] uppercase font-mono-tech">
                <Sparkles className="h-3.5 w-3.5 text-[#fcd34d]" />
                <span>{isRu ? 'Серафимы' : 'Seraph Rate'}</span>
              </div>
              <div className="font-mono-tech mt-1 text-lg font-extrabold text-[#fcd34d] tabular-nums">
                {c.seraphRatePct}%
              </div>
              <div className="font-mono-tech text-[10px] text-[#c2b8de]">
                {isRu ? 'редчайшие <5%' : 'ultra-rare <5%'}
              </div>
            </div>

            <div className="cel-subcard rounded-xl px-3 py-2.5">
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#c2b8de] uppercase font-mono-tech">
                <Flame className="h-3.5 w-3.5 text-[#fb4d58]" />
                <span>{isRu ? 'В Пекло' : 'Burned Rate'}</span>
              </div>
              <div className="font-mono-tech mt-1 text-lg font-extrabold text-[#fb4d58] tabular-nums">
                {c.burnedRatePct}%
              </div>
              <div className="font-mono-tech text-[10px] text-[#c2b8de]">
                {isRu ? 'промахи и таймаут' : 'misses & timeouts'}
              </div>
            </div>

            <div className="cel-subcard rounded-xl px-3 py-2.5">
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#c2b8de] uppercase font-mono-tech">
                <Trophy className="h-3.5 w-3.5 text-[#a7f3d0]" />
                <span>{isRu ? 'Макс. серия' : 'Best Streak'}</span>
              </div>
              <div className="font-mono-tech mt-1 text-lg font-extrabold text-[#a7f3d0] tabular-nums">
                {c.maxStreakRecord}
              </div>
              <div className="font-mono-tech text-[10px] text-[#c2b8de]">
                {isRu ? 'редких подряд' : 'rare in a row'}
              </div>
            </div>
          </div>

          {/* Crowd Trap vs Rarest Gem Highlights */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {c.mostPopularTrap ? (
              <div className="cel-subcard rounded-xl border-[#fb4d58]/50 p-3">
                <div className="font-mono-tech text-[10px] font-bold tracking-[0.1em] text-[#fb4d58] uppercase">
                  {isRu ? 'Главная ловушка толпы' : 'Top Crowd Trap'}
                </div>
                <div className="mt-1 flex items-baseline justify-between gap-2">
                  <span className="truncate text-sm font-extrabold text-[#fdf8ef]">
                    «{c.mostPopularTrap.label}»
                  </span>
                  <span className="font-mono-tech shrink-0 text-xs font-bold text-[#fb4d58] tabular-nums">
                    {c.mostPopularTrap.count}×
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-[11px] text-[#c2b8de]">
                  {c.mostPopularTrap.prompt}
                </p>
              </div>
            ) : null}

            {c.rarestGem ? (
              <div className="cel-subcard rounded-xl border-[#fcd34d]/50 p-3">
                <div className="font-mono-tech text-[10px] font-bold tracking-[0.1em] text-[#fcd34d] uppercase">
                  {isRu ? 'Редкая жемчужина' : 'Rarest Gem'}
                </div>
                <div className="mt-1 flex items-baseline justify-between gap-2">
                  <span className="truncate text-sm font-extrabold text-[#fdf8ef]">
                    «{c.rarestGem.label}»
                  </span>
                  <span className="font-mono-tech shrink-0 text-xs font-bold text-[#fcd34d] tabular-nums">
                    {c.rarestGem.count}×
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-[11px] text-[#c2b8de]">
                  {c.rarestGem.prompt}
                </p>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
