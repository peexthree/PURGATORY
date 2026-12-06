'use client';

import { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { GhostDuelRecord, PlayerSession, RoundSubmission } from '@/db/types';
import { computeSoulPosPct, getStreakMultiplier } from '@/lib/engine';
import type { UiStrings } from '@/lib/i18n';
import {
  GhostSoulOrbIcon,
  SinTridentIcon,
  SoulOrbIcon,
  StreakFlameIcon,
  TacticProphetEyeIcon,
  TacticWingsX2Icon,
  TierSeraphIcon,
} from './icons';
import { TIER_STYLES, TierIcon } from './TierBadge';

interface PurgatoryRealmBarProps {
  session: PlayerSession;
  submissions: RoundSubmission[];
  currentRoundIndex: number;
  ghostDuel?: GhostDuelRecord | null;
  copy: UiStrings;
}

const ROUND_SLOTS = [1, 2, 3, 4, 5, 6, 7];

export function PurgatoryRealmBar({
  session,
  submissions,
  currentRoundIndex,
  ghostDuel = null,
  copy,
}: PurgatoryRealmBarProps) {
  const [expanded, setExpanded] = useState(Boolean(ghostDuel));
  const drawerId = useId();
  const subByRound = new Map<number, RoundSubmission>();
  for (const s of submissions) {
    subByRound.set(s.roundIndex, s);
  }

  const multiplier = getStreakMultiplier(session.streakCount);

  // Compute Soul Position along Hell (0%) <-> Purgatory (50%) <-> 7th Heaven (100%)
  const soulPosPct = computeSoulPosPct(session.totalStealth, session.threatLevel);

  const ghostStep =
    ghostDuel && submissions.length > 0
      ? ghostDuel.rounds.find((r) => r.roundIndex === submissions.length) ??
        ghostDuel.rounds[Math.min(submissions.length - 1, ghostDuel.rounds.length - 1)]
      : null;
  const ghostPosPct = ghostStep ? ghostStep.soulPosPct : 50;

  return (
    <section
      aria-label="Soul ascension telemetry"
      className="cel-card overflow-hidden rounded-2xl"
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        aria-controls={drawerId}
        className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors hover:bg-[#241b44]/60 sm:px-4 sm:py-2.5"
      >
        <div className="font-mono-tech flex flex-wrap items-center gap-2.5 text-xs font-extrabold sm:gap-4 sm:text-sm">
          <span className="inline-flex items-center gap-1.5 text-[#fcd34d] tabular-nums">
            <TierSeraphIcon size={30} className="shrink-0" />
            <span>{session.totalStealth.toLocaleString()}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#fb4d58] tabular-nums">
            <SinTridentIcon size={30} active={session.threatLevel >= 50} className="shrink-0" />
            <span>{session.threatLevel}%</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#67e8f9] tabular-nums">
            <StreakFlameIcon size={30} active={session.streakCount > 0} className="shrink-0" />
            <span>×{multiplier.toFixed(2).replace(/\.00$/, '.0')}</span>
          </span>
          <span className="text-[11px] font-bold text-[#c2b8de]">
            {submissions.length}/7
          </span>
          {ghostDuel ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#a78bfa]/50 bg-[#2d1e57] px-2 py-0.5 text-[10px] font-bold text-[#c4b5fd]">
              <GhostSoulOrbIcon size={26} active className="shrink-0" />
              <span>{ghostDuel.creatorName}</span>
              {ghostStep ? ` (${ghostStep.graceAfter.toLocaleString()})` : ''}
            </span>
          ) : null}
        </div>

        <motion.span
          animate={{ rotate: expanded ? 180 : 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 26 }}
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[#433470] bg-[#1b1433] text-[#fcd34d]"
        >
          <ChevronDown className="h-3.5 w-3.5" />
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {expanded ? (
          <motion.div
            id={drawerId}
            key="realm-drawer"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            className="overflow-hidden"
          >
            <div className="border-t border-[#433470]/60 p-2 sm:p-4">
      {/* Living Hell <-> Purgatory <-> Heaven Soul Spectrum */}
      <div
        data-tip={
          copy.realmHell === 'ПЕКЛО'
            ? 'Редкие ответы → 7-е Небо · Ошибки → Пекло'
            : 'Rare picks → 7th Heaven · Misses → Inferno'
        }
        className="pg-tip cel-subcard mb-2 rounded-xl px-2.5 py-1.5 sm:mb-3 sm:px-3.5 sm:py-2.5"
      >
        <div className="mb-2.5 flex items-center justify-between text-[10px] font-bold tracking-[0.12em] uppercase sm:text-xs">
          <span className="font-mono-tech inline-flex items-center gap-1.5 text-[#fb4d58]">
            <SinTridentIcon size={32} active={session.threatLevel >= 50} className="shrink-0" />
            <span>{copy.realmHell}</span>
          </span>
          <span className="font-mono-tech text-[#c2b8de]">{copy.realmMid}</span>
          <span className="font-mono-tech inline-flex items-center gap-1.5 text-[#fcd34d]">
            <span>{copy.realmHeaven}</span>
            <TierSeraphIcon size={32} className="shrink-0" />
          </span>
        </div>

        {/* Gradient Track + Animated Cartoon Soul Orb */}
        <div className="relative my-3.5 h-4 w-full rounded-full border-2 border-[#140c24] bg-gradient-to-r from-[#fb4d58] via-[#4c397d] to-[#fcd34d] sm:my-4 sm:h-4.5">
          <div
            className="absolute top-0 bottom-0 left-1/2 w-0.5 -translate-x-1/2 bg-[#fdf8ef]/60"
            aria-hidden="true"
          />
          {ghostDuel ? (
            <motion.div
              className="absolute top-1/2 z-10 -translate-x-1/2 -translate-y-1/2"
              initial={false}
              animate={{ left: `${ghostPosPct}%` }}
              transition={{ type: 'spring', stiffness: 150, damping: 22 }}
              title={`${ghostDuel.creatorName}: ${
                ghostStep ? `${ghostStep.graceAfter} Grace · ${ghostStep.threatAfter}% Sin` : 'Start'
              }`}
            >
              <div className="flex flex-col items-center">
                <GhostSoulOrbIcon
                  size={40}
                  active
                  className="drop-shadow-[0_0_8px_rgba(167,139,250,0.9)]"
                />
                <span className="font-mono-tech -mt-1 rounded bg-[#140c24]/90 px-1 text-[10px] font-bold text-[#c4b5fd]">
                  {ghostDuel.creatorName.slice(0, 10)}
                </span>
              </div>
            </motion.div>
          ) : null}
          <motion.div
            className="absolute top-1/2 z-20 -translate-x-1/2 -translate-y-1/2"
            initial={false}
            animate={{ left: `${soulPosPct}%` }}
            transition={{ type: 'spring', stiffness: 190, damping: 20 }}
            title={`${Math.round(soulPosPct)}%`}
          >
            <SoulOrbIcon size={44} className="drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]" />
          </motion.div>
        </div>
      </div>

      {/* Compact Metrics Row */}
      <div className="grid grid-cols-3 gap-1.5 sm:gap-3.5">
        <div
          data-tip={
            copy.realmHell === 'ПЕКЛО'
              ? 'Очки: чем реже ответ, тем больше Благодати'
              : 'Score: rarer valid answers earn more Grace'
          }
          className="pg-tip cel-subcard rounded-xl px-2.5 py-2 sm:px-3.5 sm:py-2.5"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono-tech text-[9px] tracking-[0.12em] text-[#c2b8de] uppercase sm:text-[10px]">
              {copy.stealthLabel}
            </span>
            <TierSeraphIcon size={34} className="shrink-0" />
          </div>
          <div className="font-mono-tech mt-0.5 text-sm font-extrabold text-[#fcd34d] tabular-nums sm:text-2xl">
            {session.totalStealth.toLocaleString()}
          </div>
        </div>

        <div
          data-tip={
            copy.realmHell === 'ПЕКЛО'
              ? 'Риск (0–100%): растёт от банальностей и ошибок'
              : 'Risk (0–100%): rises on obvious picks & misses'
          }
          className="pg-tip cel-subcard rounded-xl px-2.5 py-2 sm:px-3.5 sm:py-2.5"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono-tech text-[9px] tracking-[0.12em] text-[#c2b8de] uppercase sm:text-[10px]">
              {copy.threatLabel}
            </span>
            <SinTridentIcon size={34} active={session.threatLevel >= 50} className="shrink-0" />
          </div>
          <div className="font-mono-tech mt-0.5 flex items-baseline gap-1.5 text-sm font-extrabold text-[#fdf8ef] tabular-nums sm:text-2xl">
            <span>{session.threatLevel}%</span>
          </div>
        </div>

        <div
          data-tip={
            copy.realmHell === 'ПЕКЛО'
              ? 'Множитель (до ×1.35) за серию редких ответов <10%'
              : 'Multiplier (up to ×1.35) for <10% rare streak'
          }
          className="pg-tip cel-subcard rounded-xl px-2 py-1.5 sm:px-3 sm:py-2"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono-tech text-[9px] tracking-[0.12em] text-[#c2b8de] uppercase sm:text-[10px]">
              {copy.chainLabel}
            </span>
            <StreakFlameIcon size={34} active={session.streakCount > 0} className="shrink-0" />
          </div>
          <div className="font-mono-tech flex items-baseline gap-1 text-sm font-extrabold text-[#67e8f9] sm:mt-0.5 sm:text-2xl">
            <span>×{multiplier.toFixed(2).replace(/\.00$/, '.0')}</span>
            {session.streakCount > 0 ? (
              <span className="text-[11px] font-medium text-[#c2b8de] sm:text-xs">
                ({session.streakCount})
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {/* 7 Trials Seals Strip */}
      <div className="mt-2 grid grid-cols-7 gap-1 sm:mt-3 sm:gap-1.5" role="list" aria-label="Trials">
        {ROUND_SLOTS.map((slot) => {
          const sub = subByRound.get(slot);
          const isCurrent = !sub && slot === currentRoundIndex;

          if (sub) {
            const style = TIER_STYLES[sub.tier];
            return (
              <motion.div
                key={slot}
                role="listitem"
                initial={{ scale: 0.82, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 360, damping: 22 }}
                title={`#${slot}: ${copy.tierNames[sub.tier]}`}
                className={`relative flex h-12 items-center justify-center gap-0.5 rounded-xl border-2 sm:h-14 sm:gap-1 ${style.border} ${style.bg} ${style.text}`}
              >
                <TierIcon tier={sub.tier} size={36} />
                {sub.overdriveUsed ? (
                  <TacticWingsX2Icon size={22} armed />
                ) : null}
                {session.interceptUsedRound === slot ? (
                  <TacticProphetEyeIcon
                    size={22}
                    active
                    className="absolute -top-1.5 -right-1"
                  />
                ) : null}
              </motion.div>
            );
          }

          return (
            <motion.div
              key={slot}
              role="listitem"
              aria-current={isCurrent ? 'step' : undefined}
              animate={isCurrent ? { scale: [1, 1.04, 1] } : undefined}
              transition={isCurrent ? { duration: 2.2, repeat: Infinity, ease: 'easeInOut' } : undefined}
              className={`font-mono-tech flex h-12 items-center justify-center rounded-xl border-2 text-xs font-bold sm:h-14 sm:text-sm ${
                isCurrent
                  ? 'border-[#140c24] bg-[#fcd34d] text-[#140c24] shadow-[0_2px_0_#140c24]'
                  : 'border-[#433470] bg-[#1b1433]/80 text-[#c2b8de]/65'
              }`}
            >
              0{slot}
            </motion.div>
          );
        })}
      </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </section>
  );
}
