'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { PurgatorySpinner } from './PurgatoryLoader';
import type { Locale, RoundAftermath } from '@/db/types';
import type { UiStrings } from '@/lib/i18n';
import { getMascotQuip, type MascotQuip, type MascotQuipPool } from '@/lib/quips';
import { soundFx } from '@/lib/sound';
import {
  ActionNextIcon,
  AppealScrollSealIcon,
  ChatTrapCageIcon,
  CrowdSinnersIcon,
  EndlessFlameIcon,
  HighCourtGavelIcon,
  HighJudgeMascotSvg,
  RarePearlIcon,
  TacticWingsX2Icon,
} from './icons';
import { TIER_STYLES, TierIcon } from './TierBadge';

interface AftermathDossierProps {
  aftermath: RoundAftermath;
  prompt: string;
  locale: Locale;
  isFinalRound: boolean;
  muted?: boolean;
  bargainAvailable?: boolean;
  bargainLoading?: boolean;
  onAcceptReplayBargain?: () => Promise<void>;
  appealAvailable?: boolean;
  appealLoading?: boolean;
  appealVerdict?: { granted: boolean; judgeComment: string } | null;
  onAppeal?: () => Promise<void>;
  onWeighingDone?: (aftermath: RoundAftermath, quip: MascotQuip | null) => void;
  mascotQuips?: MascotQuipPool | null;
  onContinue: () => void;
  copy: UiStrings;
}

export function AftermathDossier({
  aftermath,
  prompt,
  locale,
  isFinalRound,
  muted = false,
  bargainAvailable = false,
  bargainLoading = false,
  onAcceptReplayBargain,
  appealAvailable = false,
  appealLoading = false,
  appealVerdict = null,
  onAppeal,
  onWeighingDone,
  mascotQuips = null,
  onContinue,
  copy,
}: AftermathDossierProps) {
  const { submission, topTraps, rarestGem, totalCrowdPool } = aftermath;
  const style = TIER_STYLES[submission.tier];
  const targetPctNum =
    submission.effectivePopularity !== null
      ? Number((submission.effectivePopularity * 100).toFixed(1))
      : null;

  const [weighingDone, setWeighingDone] = useState(false);
  const [videoEnded, setVideoEnded] = useState(false);
  const [rollPct, setRollPct] = useState<number>(targetPctNum !== null ? 50.0 : 0);
  const stampedRef = useRef(false);
  const onWeighingDoneRef = useRef(onWeighingDone);
  onWeighingDoneRef.current = onWeighingDone;

  const quip: MascotQuip | null = useMemo(() => {
    if (submission.tier === 'BURNED') return getMascotQuip('burned', locale, mascotQuips);
    if (
      topTraps.length > 0 &&
      submission.canonicalAnswerId === topTraps[0].answerId
    ) {
      return getMascotQuip('top1_trap', locale, mascotQuips);
    }
    if (submission.tier === 'GHOST') return getMascotQuip('seraph', locale, mascotQuips);
    if (aftermath.blitzBonus) return getMascotQuip('blitz_fast', locale, mascotQuips);
    return null;
  }, [
    submission.tier,
    submission.canonicalAnswerId,
    topTraps,
    aftermath.blitzBonus,
    locale,
    mascotQuips,
  ]);

  const quipRef = useRef(quip);
  quipRef.current = quip;

  const skipWeighing = () => {
    if (weighingDone) return;
    if (targetPctNum !== null) setRollPct(targetPctNum);
    setWeighingDone(true);
    if (!stampedRef.current) {
      stampedRef.current = true;
      soundFx.stamp(muted, submission.tier);
      onWeighingDoneRef.current?.(aftermath, quipRef.current);
    }
  };

  useEffect(() => {
    stampedRef.current = false;
    setWeighingDone(false);
    setVideoEnded(false);
    const startPct = 50.0;
    const endPct = targetPctNum ?? 50.0;
    setRollPct(startPct);

    const durationMs = 980;
    const startTime = performance.now();
    let lastTick = 0;
    let rafId = 0;

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - t, 3);
      if (targetPctNum !== null) {
        setRollPct(Number((startPct + (endPct - startPct) * eased).toFixed(1)));
      }
      if (now - lastTick >= 135 && t < 0.95) {
        lastTick = now;
        soundFx.weighTick(muted, eased);
      }
      if (t < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        setWeighingDone(true);
        if (!stampedRef.current) {
          stampedRef.current = true;
          soundFx.stamp(muted, submission.tier);
          onWeighingDoneRef.current?.(aftermath, quipRef.current);
        }
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [aftermath, submission.id, submission.tier, targetPctNum, muted]);

  const popPct =
    targetPctNum !== null
      ? (weighingDone ? targetPctNum : rollPct).toFixed(1)
      : null;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      if (document.querySelector('dialog[open]')) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'BUTTON' || tag === 'A' || tag === 'INPUT') return;
      e.preventDefault();
      if (!weighingDone) {
        skipWeighing();
      } else {
        onContinue();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onContinue, weighingDone]);

  return (
    <section
      aria-label={`Trial ${submission.roundIndex} verdict`}
      onClick={() => {
        if (!weighingDone) skipWeighing();
      }}
      className={`cel-card animate-panel-enter relative overflow-hidden rounded-2xl p-4 sm:p-6 ${
        !weighingDone ? 'cursor-pointer' : ''
      } ${
        weighingDone && submission.tier === 'BURNED'
          ? 'ring-2 ring-[#fb4d58]/70'
          : weighingDone && submission.tier === 'GHOST'
            ? 'cel-seraph-aura ring-2 ring-[#fcd34d]/75'
            : ''
      }`}
    >
      {!videoEnded ? (
        <>
          <video
            key={submission.id}
            src="/video/sud.mp4"
            autoPlay
            muted
            playsInline
            onEnded={() => setVideoEnded(true)}
            onError={() => setVideoEnded(true)}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-75"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#140c24]/30 via-[#1b1433]/20 to-[#140c24]/50"
          />
        </>
      ) : null}
      <div className="relative z-10">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[#433470]/60 pb-4">
        <div className="min-w-0 flex-1">
          <div className="font-mono-tech text-[11px] tracking-[0.14em] text-[#c2b8de] uppercase">
            {copy.roundLabel} 0{submission.roundIndex} / 07
          </div>
          <h2 className="mt-1 text-base font-semibold text-[#fdf8ef] sm:text-lg">
            {prompt}
          </h2>
        </div>

        {/* Mobile/Tablet Compact Verdict Stamp (flanking mascots handle desktop xl+) */}
        <div className="flex flex-col items-end gap-1.5">
          {weighingDone ? (
            <motion.div
              initial={{ scale: 1.32, rotate: -6, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 420, damping: 22 }}
              className={`font-mono-tech inline-flex items-center gap-2 rounded-xl border-2 px-3.5 py-2 text-sm font-extrabold tracking-[0.14em] uppercase shadow-[0_3px_0_#140c24] xl:hidden ${style.border} ${style.bg} ${style.text}`}
            >
              <TierIcon tier={submission.tier} size={38} />
              <span>{copy.tierNames[submission.tier]}</span>
              {submission.overdriveUsed ? (
                <TacticWingsX2Icon size={26} armed />
              ) : null}
            </motion.div>
          ) : (
            <div className="font-mono-tech inline-flex items-center gap-2 rounded-xl border-2 border-[#433470] bg-[#1b1433] px-3.5 py-2 text-xs font-extrabold tracking-[0.14em] text-[#fcd34d] uppercase shadow-[0_3px_0_#140c24]">
              <PurgatorySpinner size={16} />
              <span>
                {locale === 'ru' ? 'ВЗВЕШИВАНИЕ...' : 'WEIGHING SOUL...'}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Soul Answer & Metrics */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="cel-subcard rounded-xl p-3.5">
          <div className="font-mono-tech text-[10px] tracking-[0.14em] text-[#c2b8de] uppercase">
            {copy.yourAnswer}
          </div>
          <div className="font-display mt-1 text-lg font-bold text-[#fdf8ef]">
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
            {weighingDone ? `+${submission.finalStealth.toLocaleString()}` : '...'}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1 text-xs text-[#c2b8de]">
            <span>
              {submission.overdriveUsed && submission.finalStealth > 0
                ? copy.doubleBonusLabel
                : submission.overdriveUsed && submission.finalStealth === 0
                  ? copy.doubleBackfireLabel
                  : `${copy.baseScoreLabel} ${submission.baseStealth.toLocaleString()}`}
            </span>
            {weighingDone && aftermath.purityHalo ? (
              <span className="rounded bg-[#fcd34d]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#fcd34d]">
                {locale === 'ru' ? '✨ Нимб +150' : '✨ Purity +150'}
              </span>
            ) : null}
            {weighingDone && aftermath.redemptionBonus ? (
              <span className="inline-flex items-center gap-1.5 rounded bg-[#a7f3d0]/20 px-2 py-0.5 text-[10px] font-bold text-[#a7f3d0]">
                <EndlessFlameIcon size={20} />
                <span>{locale === 'ru' ? 'Искупление -12%' : 'Redemption -12%'}</span>
              </span>
            ) : null}
            {weighingDone && (aftermath.speedBonusPts ?? 0) > 0 ? (
              <span className="font-mono-tech rounded bg-[#67e8f9]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#67e8f9]">
                {aftermath.responseMs
                  ? locale === 'ru'
                    ? `⚡ Скорость +${aftermath.speedBonusPts} (+${aftermath.speedBonusPct}% · ${(aftermath.responseMs / 1000).toFixed(1)}с)`
                    : `⚡ Speed +${aftermath.speedBonusPts} (+${aftermath.speedBonusPct}% · ${(aftermath.responseMs / 1000).toFixed(1)}s)`
                  : locale === 'ru'
                    ? `⚡ Блиц +${aftermath.speedBonusPct ?? 15}%`
                    : `⚡ Blitz +${aftermath.speedBonusPct ?? 15}%`}
              </span>
            ) : weighingDone && aftermath.blitzBonus ? (
              <span className="font-mono-tech rounded bg-[#67e8f9]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#67e8f9]">
                {locale === 'ru' ? '⚡ Блиц +15%' : '⚡ Blitz +15%'}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {/* Crowd Temptations + Purest Gem */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="cel-subcard rounded-xl p-3.5">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="font-mono-tech flex items-center gap-2 text-[11px] font-bold tracking-[0.12em] text-[#c2b8de] uppercase">
              <CrowdSinnersIcon size={32} className="shrink-0" />
              <ChatTrapCageIcon size={28} active={topTraps.some((t) => t.answerId === submission.canonicalAnswerId)} className="shrink-0" />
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
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(100, Math.max(4, pct * 2.2))}%` }}
                      transition={{
                        delay: idx * 0.08,
                        duration: 0.5,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      className={`h-full rounded-full ${
                        isPlayers ? 'bg-[#fcd34d]' : 'bg-[#fb4d58]'
                      }`}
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
              <RarePearlIcon size={32} className="shrink-0" />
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

      {/* High Court Appeal Verdict Banner */}
      {appealVerdict ? (
        <div
          className={`animate-panel-enter relative mt-4 overflow-hidden rounded-xl border-2 p-3.5 shadow-[0_3px_0_#140c24] ${
            appealVerdict.granted
              ? 'border-[#fcd34d] bg-[#2a210d]/70 text-[#fef3c7]'
              : 'border-[#e13b45] bg-[#330d14]/70 text-[#fecdd3]'
          }`}
        >
          <video
            src="/video/sud.mp4"
            autoPlay
            muted
            playsInline
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-65"
          />
          <div className="relative z-10 flex items-center gap-3">
            <HighJudgeMascotSvg
              active={appealVerdict.granted}
              className="h-16 w-16 shrink-0"
            />
            <AppealScrollSealIcon
              size={88}
              active={appealVerdict.granted}
              className="shrink-0"
            />
            <div className="min-w-0">
              <div className="font-mono-tech text-[11px] font-extrabold tracking-[0.12em] uppercase">
                {appealVerdict.granted
                  ? locale === 'ru'
                    ? 'ВЕРДИКТ ВЫСШЕГО СУДА // ОПРАВДАН (+1 350 БЛАГОДАТИ)'
                    : 'HIGH COURT VERDICT // GRANTED (+1,350 GRACE)'
                  : locale === 'ru'
                    ? 'ВЕРДИКТ ВЫСШЕГО СУДА // ОТКЛОНЕНО (ДВОЙНОЙ ГРЕХ)'
                    : 'HIGH COURT VERDICT // DENIED (DOUBLE SIN)'}
              </div>
              <p className="mt-1.5 text-sm font-semibold italic">
                «{appealVerdict.judgeComment}»
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {/* Appeal to Higher Court (1x per trial on unrecognized BURNED answer) */}
      {weighingDone &&
      !appealVerdict &&
      appealAvailable &&
      onAppeal &&
      submission.tier === 'BURNED' &&
      submission.canonicalAnswerId === null &&
      submission.rawInput !== '[BLITZ_TIMEOUT]' ? (
        <div className="animate-panel-enter relative mt-4 overflow-hidden rounded-xl border-2 border-[#67e8f9]/70 bg-[#102636]/70 p-3.5 shadow-[0_3px_0_#140c24]">
          {appealLoading ? (
            <video
              src="/video/sud.mp4"
              autoPlay
              loop
              muted
              playsInline
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-70"
            />
          ) : null}
          <div className="relative z-10 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <HighJudgeMascotSvg
                active={appealLoading}
                className="h-20 w-20 shrink-0"
              />
              <div className="min-w-0">
                <div className="font-mono-tech text-xs font-extrabold tracking-[0.08em] text-[#67e8f9] uppercase">
                  {locale === 'ru'
                    ? 'АПЕЛЛЯЦИЯ К ВЫСШЕМУ СУДУ (1× ЗА СУД)'
                    : 'APPEAL TO HIGHER COURT (1× PER TRIAL)'}
                </div>
                <p className="mt-0.5 text-xs text-[#fdf8ef]/90">
                  {locale === 'ru'
                    ? 'Считаешь, что твой редкий ответ «' +
                      submission.rawInput +
                      '» верный? ИИ-Судья вынесет приговор: +1 350 Благодати или +15% Греха.'
                    : 'Think your rare pick "' +
                      submission.rawInput +
                      '" is valid? The AI Judge rules in 2s: +1,350 Grace or +15% Sin.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={appealLoading}
              onClick={(e) => {
                e.stopPropagation();
                void onAppeal();
              }}
              className="pg-trigger tap-target font-mono-tech inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border-2 border-[#140c24] bg-[#67e8f9] px-3.5 py-2 text-xs font-extrabold tracking-[0.06em] text-[#09090d] uppercase shadow-[0_3px_0_#140c24] transition-colors hover:bg-[#99f2ff] disabled:opacity-50"
            >
              <HighCourtGavelIcon size={28} active={appealLoading} className="shrink-0" />
              <span>
                {appealLoading
                  ? locale === 'ru'
                    ? 'СУД ИДЁТ...'
                    : 'JUDGING...'
                  : locale === 'ru'
                    ? 'ОСПАРИВАТЬ ПРИГОВОР'
                    : 'APPEAL VERDICT'}
              </span>
            </button>
          </div>
        </div>
      ) : null}

      {/* Devil's Bargain (1x per trial on BURNED or EXPOSED) */}
      {weighingDone &&
      bargainAvailable &&
      onAcceptReplayBargain &&
      (submission.tier === 'BURNED' || submission.tier === 'EXPOSED') ? (
        <div className="animate-panel-enter mt-4 rounded-xl border-2 border-[#fb4d58]/70 bg-[#361529]/85 p-3.5 shadow-[0_3px_0_#140c24]">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/art/devil-bargain.png"
                alt=""
                className="h-10 w-10 shrink-0 rounded-xl border-2 border-[#140c24] bg-[#1b1433] object-cover shadow-[0_2px_0_#140c24]"
              />
              <div className="min-w-0">
                <div className="font-mono-tech text-xs font-extrabold tracking-[0.08em] text-[#fb4d58] uppercase">
                  {locale === 'ru'
                    ? 'СДЕЛКА С БЕСОМ (1× ЗА СУД)'
                    : "DEVIL'S BARGAIN (1× PER TRIAL)"}
                </div>
                <p className="mt-0.5 text-xs text-[#fdf8ef]/90">
                  {locale === 'ru'
                    ? 'Спасу твою серию Крыльев и дам переиграть этот промах — цена: +18% Греха.'
                    : "I'll save your Wings streak and let you replay this miss — price: +18% Sin."}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={bargainLoading}
              onClick={(e) => {
                e.stopPropagation();
                void onAcceptReplayBargain();
              }}
              className="pg-trigger tap-target font-mono-tech shrink-0 rounded-xl border-2 border-[#140c24] bg-[#fb4d58] px-3.5 py-2 text-xs font-extrabold tracking-[0.06em] text-[#fdf8ef] uppercase shadow-[0_3px_0_#140c24] transition-colors hover:bg-[#ff6670] disabled:opacity-50"
            >
              {bargainLoading ? (
                <PurgatorySpinner size={14} />
              ) : locale === 'ru' ? (
                'ПРИНЯТЬ (+18% ГРЕХА)'
              ) : (
                'ACCEPT (+18% SIN)'
              )}
            </button>
          </div>
        </div>
      ) : null}

      {/* Advance CTA */}
      <motion.button
        type="button"
        whileHover={{ y: -1 }}
        whileTap={{ y: 2 }}
        transition={{ type: 'spring', stiffness: 500, damping: 28 }}
        onClick={(e) => {
          e.stopPropagation();
          if (!weighingDone) {
            skipWeighing();
          } else {
            onContinue();
          }
        }}
        className="pg-trigger tap-target font-mono-tech mt-5 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#140c24] bg-[#f5c451] px-5 py-3.5 text-sm font-extrabold tracking-[0.12em] text-[#09090d] uppercase shadow-[0_3px_0_#140c24] transition-colors hover:bg-[#f7d06d]"
      >
        <span>
          {!weighingDone
            ? locale === 'ru'
              ? 'ПРОПУСТИТЬ ВЗВЕШИВАНИЕ'
              : 'SKIP WEIGHING'
            : isFinalRound
              ? copy.viewFinalDossier
              : copy.nextCheckpoint}
        </span>
        <ActionNextIcon size={28} className="shrink-0" />
      </motion.button>
      </div>
    </section>
  );
}
