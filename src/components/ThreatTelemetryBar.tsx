'use client';

import { Flame, Radio, ShieldAlert, Zap } from 'lucide-react';
import type { PlayerSession, RoundSubmission } from '@/db/types';
import { getStreakMultiplier } from '@/lib/engine';
import type { UiStrings } from '@/lib/i18n';
import { TIER_STYLES, TierIcon } from './TierBadge';

interface ThreatTelemetryBarProps {
  session: PlayerSession;
  submissions: RoundSubmission[];
  currentRoundIndex: number;
  copy: UiStrings;
}

const ROUND_SLOTS = [1, 2, 3, 4, 5, 6, 7];

export function ThreatTelemetryBar({
  session,
  submissions,
  currentRoundIndex,
  copy,
}: ThreatTelemetryBarProps) {
  const subByRound = new Map<number, RoundSubmission>();
  for (const s of submissions) {
    subByRound.set(s.roundIndex, s);
  }

  const multiplier = getStreakMultiplier(session.streakCount);
  const threatColor =
    session.threatLevel >= 70
      ? 'bg-[#f24957]'
      : session.threatLevel >= 40
        ? 'bg-[#f5b73b]'
        : 'bg-[#22e59b]';

  return (
    <section
      aria-label="Mission telemetry"
      className="rounded-xl border border-[#283240] bg-[#11151b]/95 p-2 sm:p-4"
    >
      {/* Compact Telemetry Metrics Row */}
      <div className="grid grid-cols-3 gap-1.5 sm:gap-4">
        <div className="rounded-lg border border-[#283240] bg-[#171d26] px-2 py-1 sm:px-3 sm:py-2">
          <div className="font-mono-tech text-[9px] tracking-[0.12em] text-[#97a3b6] uppercase sm:text-[10px]">
            {copy.stealthLabel}
          </div>
          <div className="font-mono-tech text-sm font-extrabold text-[#22e59b] sm:mt-0.5 sm:text-2xl">
            {session.totalStealth.toLocaleString()}
          </div>
        </div>

        <div className="rounded-lg border border-[#283240] bg-[#171d26] px-2 py-1 sm:px-3 sm:py-2">
          <div className="flex items-center justify-between">
            <span className="font-mono-tech text-[9px] tracking-[0.12em] text-[#97a3b6] uppercase sm:text-[10px]">
              {copy.threatLabel}
            </span>
            <ShieldAlert
              className={`h-3 w-3 sm:h-3.5 sm:w-3.5 ${
                session.threatLevel >= 60 ? 'text-[#f24957]' : 'text-[#97a3b6]'
              }`}
              aria-hidden="true"
            />
          </div>
          <div className="font-mono-tech flex items-baseline gap-1.5 text-sm font-extrabold text-[#f2efe9] sm:mt-0.5 sm:text-2xl">
            <span>{session.threatLevel}%</span>
          </div>
          <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-[#090b0e] sm:mt-1.5 sm:h-1.5">
            <div
              className={`h-full transition-all duration-300 ${threatColor}`}
              style={{ width: `${Math.min(100, Math.max(4, session.threatLevel))}%` }}
            />
          </div>
        </div>

        <div className="rounded-lg border border-[#283240] bg-[#171d26] px-2 py-1 sm:px-3 sm:py-2">
          <div className="flex items-center justify-between">
            <span className="font-mono-tech text-[9px] tracking-[0.12em] text-[#97a3b6] uppercase sm:text-[10px]">
              {copy.chainLabel}
            </span>
            <Flame
              className={`h-3 w-3 sm:h-3.5 sm:w-3.5 ${
                session.streakCount > 0 ? 'text-[#f5b73b]' : 'text-[#97a3b6]'
              }`}
              aria-hidden="true"
            />
          </div>
          <div className="font-mono-tech flex items-baseline gap-1 text-sm font-extrabold text-[#f5b73b] sm:mt-0.5 sm:text-2xl">
            <span>×{multiplier.toFixed(2).replace(/\.00$/, '.0')}</span>
            {session.streakCount > 0 ? (
              <span className="text-[11px] font-medium text-[#97a3b6] sm:text-xs">
                ({session.streakCount})
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {/* 7-Checkpoint Progress Strip */}
      <div className="mt-2 grid grid-cols-7 gap-1 sm:mt-3 sm:gap-1.5" role="list" aria-label="Checkpoints">
        {ROUND_SLOTS.map((slot) => {
          const sub = subByRound.get(slot);
          const isCurrent = !sub && slot === currentRoundIndex;

          if (sub) {
            const style = TIER_STYLES[sub.tier];
            return (
              <div
                key={slot}
                role="listitem"
                title={`#${slot}: ${copy.tierNames[sub.tier]}`}
                className={`relative flex h-7 items-center justify-center gap-0.5 rounded-md border sm:h-9 sm:gap-1 ${style.border} ${style.bg} ${style.text}`}
              >
                <TierIcon tier={sub.tier} className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                {sub.overdriveUsed ? (
                  <Zap
                    className="h-2.5 w-2.5 text-[#f5b73b] sm:h-3 sm:w-3"
                    aria-label="Double Agent used"
                  />
                ) : null}
                {session.interceptUsedRound === slot ? (
                  <Radio
                    className="absolute -top-1 -right-1 h-2.5 w-2.5 text-[#f5b73b]"
                    aria-hidden="true"
                  />
                ) : null}
              </div>
            );
          }

          return (
            <div
              key={slot}
              role="listitem"
              aria-current={isCurrent ? 'step' : undefined}
              className={`font-mono-tech flex h-7 items-center justify-center rounded-md border text-[11px] font-bold sm:h-9 sm:text-xs ${
                isCurrent
                  ? 'border-[#f5b73b] bg-[#f5b73b]/12 text-[#f5b73b]'
                  : 'border-[#283240] bg-[#090b0e]/70 text-[#97a3b6]/60'
              }`}
            >
              0{slot}
            </div>
          );
        })}
      </div>
    </section>
  );
}
