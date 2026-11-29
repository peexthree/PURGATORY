'use client';

import { useEffect } from 'react';
import type { Locale, RoundAftermath } from '@/db/types';
import type { UiStrings } from '@/lib/i18n';
import {
  ActionNextIcon,
  CrowdSinnersIcon,
  RarePearlIcon,
  TacticWingsX2Icon,
} from './icons';
import { TIER_STYLES, TierIcon } from './TierBadge';

interface AftermathDossierProps {
  aftermath: RoundAftermath;
  prompt: string;
  locale: Locale;
  isFinalRound: boolean;
  onContinue: () => void;
  copy: UiStrings;
}

export function AftermathDossier({
  aftermath,
  prompt,
  locale,
  isFinalRound,
  onContinue,
  copy,
}: AftermathDossierProps) {
  const { submission, topTraps, rarestGem, totalCrowdPool } = aftermath;
  const style = TIER_STYLES[submission.tier];
  const isAngelOutcome =
    submission.tier === 'GHOST' ||
    submission.tier === 'SHADOW' ||
    submission.tier === 'COVERT';
  const popPct =
    submission.effectivePopularity !== null
      ? (submission.effectivePopularity * 100).toFixed(1)
      : null;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      if (document.querySelector('dialog[open]')) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'BUTTON' || tag === 'A' || tag === 'INPUT') return;
      e.preventDefault();
      onContinue();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onContinue]);

  return (
    <section
      aria-label={`Trial ${submission.roundIndex} verdict`}
      className="cel-card animate-panel-enter rounded-2xl p-4 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[#433470]/60 pb-4">
        <div className="min-w-0 flex-1">
          <div className="font-mono-tech text-[11px] tracking-[0.14em] text-[#c2b8de] uppercase">
            {copy.roundLabel} 0{submission.roundIndex} / 07
          </div>
          <h2 className="mt-1 text-base font-semibold text-[#fdf8ef] sm:text-lg">
            {prompt}
          </h2>
        </div>

        {/* Reactive Mascot + Animated Judgment Stamp */}
        <div className="flex items-center gap-2.5">
          <div
            className={`h-11 w-11 shrink-0 overflow-hidden rounded-full border-2 border-[#140c24] shadow-[0_3px_0_#140c24] sm:h-12 sm:w-12 ${
              isAngelOutcome ? 'bg-[#1e2756]' : 'bg-[#361529]'
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={isAngelOutcome ? '/art/mascot-angel.png' : '/art/mascot-devil.png'}
              alt=""
              className="h-full w-full object-cover object-center"
            />
          </div>
          <div
            className={`animate-stamp-in font-mono-tech inline-flex items-center gap-2 rounded-xl border-2 px-3.5 py-2 text-sm font-extrabold tracking-[0.14em] uppercase shadow-[0_3px_0_#140c24] ${style.border} ${style.bg} ${style.text}`}
          >
            <TierIcon tier={submission.tier} size={34} />
            <span>{copy.tierNames[submission.tier]}</span>
            {submission.overdriveUsed ? (
              <TacticWingsX2Icon size={24} armed />
            ) : null}
          </div>
        </div>
      </div>

      {/* Soul Answer & Metrics */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="cel-subcard rounded-xl p-3.5">
          <div className="font-mono-tech text-[10px] tracking-[0.14em] text-[#c2b8de] uppercase">
            {copy.yourAnswer}
          </div>
          <div className="mt-1 text-lg font-bold text-[#fdf8ef]">
            {submission.canonicalLabel ?? submission.rawInput}
          </div>
          <div className="mt-1 text-xs text-[#c2b8de]">
            {copy.tierDescs[submission.tier]}
          </div>
        </div>

        <div className="cel-subcard rounded-xl p-3.5">
          <div className="font-mono-tech text-[10px] tracking-[0.14em] text-[#c2b8de] uppercase">
            {copy.crowdMatch}
          </div>
          <div className={`font-mono-tech mt-1 text-2xl font-extrabold ${style.text}`}>
            {popPct !== null ? `${popPct}%` : '—'}
          </div>
          <div className="mt-1 text-xs text-[#c2b8de]">
            {popPct !== null
              ? `${copy.threatLabel}: ${submission.threatDelta >= 0 ? `+${submission.threatDelta}` : submission.threatDelta}%`
              : copy.invalidEntry}
          </div>
        </div>

        <div className="cel-subcard rounded-xl p-3.5">
          <div className="font-mono-tech text-[10px] tracking-[0.14em] text-[#c2b8de] uppercase">
            {copy.pointsEarned}
          </div>
          <div className="font-mono-tech mt-1 text-2xl font-extrabold text-[#fcd34d]">
            +{submission.finalStealth.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-[#c2b8de]">
            {submission.overdriveUsed && submission.finalStealth > 0
              ? copy.doubleBonusLabel
              : submission.overdriveUsed && submission.finalStealth === 0
                ? copy.doubleBackfireLabel
                : `${copy.baseScoreLabel} ${submission.baseStealth.toLocaleString()}`}
          </div>
        </div>
      </div>

      {/* Crowd Temptations + Purest Gem */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="cel-subcard rounded-xl p-3.5">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="font-mono-tech flex items-center gap-2 text-[11px] font-bold tracking-[0.12em] text-[#c2b8de] uppercase">
              <CrowdSinnersIcon size={28} />
              <span>{copy.crowdTrapsTitle}</span>
            </div>
            <span className="font-mono-tech text-[10px] text-[#c2b8de]/80">
              {locale === 'ru'
                ? `Ответов: ${Math.max(0, totalCrowdPool - 150)}`
                : `${Math.max(0, totalCrowdPool - 150)} replies`}
            </span>
          </div>
          <div className="space-y-2.5">
            {topTraps.map((trap, idx) => {
              const pct = trap.effectiveShare * 100;
              const isPlayers = trap.answerId === submission.canonicalAnswerId;
              return (
                <div key={trap.answerId}>
                  <div className="flex items-center justify-between text-xs">
                    <span
                      className={`font-medium ${
                        isPlayers ? 'text-[#fcd34d]' : 'text-[#fdf8ef]'
                      }`}
                    >
                      #{idx + 1} {trap.label}
                    </span>
                    <span className="font-mono-tech text-[#c2b8de]">
                      {pct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full border border-[#140c24] bg-[#1b1433]">
                    <div
                      className={`h-full rounded-full ${
                        isPlayers ? 'bg-[#fcd34d]' : 'bg-[#fb4d58]'
                      }`}
                      style={{ width: `${Math.min(100, Math.max(4, pct * 2.2))}%` }}
                    />
                  </div>
                </div>
              );
            })}

            {submission.canonicalAnswerId &&
            submission.effectivePopularity !== null &&
            !topTraps.some((t) => t.answerId === submission.canonicalAnswerId) ? (
              <div className="border-t border-[#433470]/60 pt-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#a7f3d0]">
                    ★ {submission.canonicalLabel ?? submission.rawInput}
                  </span>
                  <span className="font-mono-tech font-bold text-[#a7f3d0]">
                    {(submission.effectivePopularity * 100).toFixed(1)}%
                  </span>
                </div>
                <div className="mt-1 h-2 w-full overflow-hidden rounded-full border border-[#140c24] bg-[#1b1433]">
                  <div
                    className="h-full rounded-full bg-[#a7f3d0]"
                    style={{
                      width: `${Math.min(100, Math.max(4, submission.effectivePopularity * 100 * 2.2))}%`,
                    }}
                  />
                </div>
              </div>
            ) : null}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border-2 border-[#fcd34d]/60 bg-[#2d2152] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_3px_0_#140c24]">
          <div>
            <div className="font-mono-tech flex items-center gap-2 text-[11px] font-bold tracking-[0.12em] text-[#fcd34d] uppercase">
              <RarePearlIcon size={28} />
              <span>{copy.rarestGemTitle}</span>
            </div>
            {rarestGem ? (
              <div className="mt-3">
                <div className="text-xl font-bold text-[#fdf8ef]">
                  {rarestGem.label}
                </div>
                <div className="font-mono-tech mt-1 text-sm font-bold text-[#fcd34d]">
                  {(rarestGem.effectiveShare * 100).toFixed(2)}%
                </div>
              </div>
            ) : null}
          </div>
          <div className="font-mono-tech mt-3 text-[11px] text-[#9e97ad]">
            {`N = ${aftermath.totalCrowdPool.toLocaleString()} ${copy.signalsSuffix}`}
          </div>
        </div>
      </div>

      {/* Advance CTA */}
      <button
        type="button"
        onClick={onContinue}
        className="pg-trigger tap-target font-mono-tech mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-[#f5c451] px-5 py-3.5 text-sm font-extrabold tracking-[0.12em] text-[#09090d] uppercase transition-colors hover:bg-[#f7d06d]"
      >
        <span>{isFinalRound ? copy.viewFinalDossier : copy.nextCheckpoint}</span>
        <ActionNextIcon size={20} />
      </button>
    </section>
  );
}
