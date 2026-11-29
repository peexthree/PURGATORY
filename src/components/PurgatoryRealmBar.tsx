'use client';

import type { PlayerSession, RoundSubmission } from '@/db/types';
import { getStreakMultiplier } from '@/lib/engine';
import type { UiStrings } from '@/lib/i18n';
import {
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
  copy: UiStrings;
}

const ROUND_SLOTS = [1, 2, 3, 4, 5, 6, 7];

export function PurgatoryRealmBar({
  session,
  submissions,
  currentRoundIndex,
  copy,
}: PurgatoryRealmBarProps) {
  const subByRound = new Map<number, RoundSubmission>();
  for (const s of submissions) {
    subByRound.set(s.roundIndex, s);
  }

  const multiplier = getStreakMultiplier(session.streakCount);

  // Compute Soul Position along Hell (0%) <-> Purgatory (50%) <-> 7th Heaven (100%)
  const gracePush = Math.min(50, (session.totalStealth / 10000) * 50);
  const sinPull = Math.min(50, (session.threatLevel / 100) * 50);
  const soulPosPct = Math.max(5, Math.min(95, 50 + gracePush - sinPull));

  return (
    <section
      aria-label="Soul ascension telemetry"
      className="cel-card rounded-2xl p-2 sm:p-4"
    >
      {/* Living Hell <-> Purgatory <-> Heaven Soul Spectrum */}
      <div
        title={
          copy.realmHell === 'ПЕКЛО'
            ? 'Положение души: редкие ответы ведут к 7-му Небу, банальные (≥18%) и ошибки — в Пекло'
            : 'Soul position: rare answers lift to 7th Heaven; obvious (≥18%) and misses pull to Inferno'
        }
        data-tip={
          copy.realmHell === 'ПЕКЛО'
            ? 'Редкие ответы → 7-е Небо · Ошибки → Пекло'
            : 'Rare picks → 7th Heaven · Misses → Inferno'
        }
        className="pg-tip cel-subcard mb-2 rounded-xl px-2.5 py-1.5 sm:mb-3 sm:px-3.5 sm:py-2.5"
      >
        <div className="mb-2 flex items-center justify-between text-[9px] font-bold tracking-[0.12em] uppercase sm:text-[10px]">
          <span className="font-mono-tech inline-flex items-center gap-1.5 text-[#fb4d58]">
            <SinTridentIcon size={24} active={session.threatLevel >= 50} />
            <span>{copy.realmHell}</span>
          </span>
          <span className="font-mono-tech text-[#c2b8de]">{copy.realmMid}</span>
          <span className="font-mono-tech inline-flex items-center gap-1.5 text-[#fcd34d]">
            <span>{copy.realmHeaven}</span>
            <TierSeraphIcon size={24} />
          </span>
        </div>

        {/* Gradient Track + Animated Cartoon Soul Orb */}
        <div className="relative my-1.5 h-3 w-full rounded-full border-2 border-[#140c24] bg-gradient-to-r from-[#fb4d58] via-[#4c397d] to-[#fcd34d] sm:h-3.5">
          <div
            className="absolute top-0 bottom-0 left-1/2 w-0.5 -translate-x-1/2 bg-[#fdf8ef]/60"
            aria-hidden="true"
          />
          <div
            className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 transition-all duration-500"
            style={{ left: `${soulPosPct}%` }}
            title={`${Math.round(soulPosPct)}%`}
          >
            <SoulOrbIcon size={40} className="drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]" />
          </div>
        </div>
      </div>

      {/* Compact Metrics Row */}
      <div className="grid grid-cols-3 gap-1.5 sm:gap-4">
        <div
          title={
            copy.realmHell === 'ПЕКЛО'
              ? 'Ваши очки. Чем реже правильный ответ, тем больше Благодати (до 1 500 за раунд)'
              : 'Your score. Rarer valid answers earn more Grace (up to 1,500 per trial)'
          }
          data-tip={
            copy.realmHell === 'ПЕКЛО'
              ? 'Очки: чем реже ответ, тем больше Благодати'
              : 'Score: rarer valid answers earn more Grace'
          }
          className="pg-tip cel-subcard rounded-xl px-2 py-1 sm:px-3 sm:py-2"
        >
          <div className="font-mono-tech text-[9px] tracking-[0.12em] text-[#c2b8de] uppercase sm:text-[10px]">
            {copy.stealthLabel}
          </div>
          <div className="font-mono-tech text-sm font-extrabold text-[#fcd34d] sm:mt-0.5 sm:text-2xl">
            {session.totalStealth.toLocaleString()}
          </div>
        </div>

        <div
          title={
            copy.realmHell === 'ПЕКЛО'
              ? 'Шкала риска (0–100%). Растёт от частых ответов (≥18%) и ошибок. При ≥50% финал будет адским'
              : 'Risk meter (0–100%). Rises on common crowd answers (≥18%) & misses. ≥50% triggers Infernal verdict'
          }
          data-tip={
            copy.realmHell === 'ПЕКЛО'
              ? 'Риск (0–100%): растёт от банальностей и ошибок'
              : 'Risk (0–100%): rises on obvious picks & misses'
          }
          className="pg-tip cel-subcard rounded-xl px-2 py-1.5 sm:px-3 sm:py-2"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono-tech text-[9px] tracking-[0.12em] text-[#c2b8de] uppercase sm:text-[10px]">
              {copy.threatLabel}
            </span>
            <SinTridentIcon size={26} active={session.threatLevel >= 50} />
          </div>
          <div className="font-mono-tech flex items-baseline gap-1.5 text-sm font-extrabold text-[#fdf8ef] sm:mt-0.5 sm:text-2xl">
            <span>{session.threatLevel}%</span>
          </div>
        </div>

        <div
          title={
            copy.realmHell === 'ПЕКЛО'
              ? 'Множитель серии (до ×1.35): растёт за каждый ответ подряд реже 10% толпы'
              : 'Streak multiplier (up to ×1.35): grows for consecutive answers <10% crowd share'
          }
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
            <StreakFlameIcon size={26} active={session.streakCount > 0} />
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
              <div
                key={slot}
                role="listitem"
                title={`#${slot}: ${copy.tierNames[sub.tier]}`}
                className={`relative flex h-9 items-center justify-center gap-0.5 rounded-lg border-2 sm:h-12 sm:gap-1 ${style.border} ${style.bg} ${style.text}`}
              >
                <TierIcon tier={sub.tier} size={32} />
                {sub.overdriveUsed ? (
                  <TacticWingsX2Icon size={20} armed />
                ) : null}
                {session.interceptUsedRound === slot ? (
                  <TacticProphetEyeIcon
                    size={18}
                    active
                    className="absolute -top-1.5 -right-1"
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
              className={`font-mono-tech flex h-9 items-center justify-center rounded-lg border-2 text-[11px] font-bold sm:h-12 sm:text-xs ${
                isCurrent
                  ? 'border-[#140c24] bg-[#fcd34d] text-[#140c24] shadow-[0_2px_0_#140c24]'
                  : 'border-[#433470] bg-[#1b1433]/80 text-[#c2b8de]/65'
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
