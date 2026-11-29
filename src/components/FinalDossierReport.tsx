'use client';

import { useEffect, useState } from 'react';
import type {
  AgentRank,
  Locale,
  PlayerSession,
  RoundAftermath,
  RoundSubmission,
} from '@/db/types';
import { formatChallengeText, formatShareText, type UiStrings } from '@/lib/i18n';
import {
  ActionCardIcon,
  ActionCheckIcon,
  ActionCopyIcon,
  ActionReturnIcon,
  BookOfFatesIcon,
  HourglassTrialIcon,
  TacticWingsX2Icon,
  VerdictCrownIcon,
} from './icons';
import { TIER_STYLES, TierIcon } from './TierBadge';

interface FinalDossierReportProps {
  caseNumber: number;
  isTodayDaily: boolean;
  locale: Locale;
  session: PlayerSession;
  submissions: RoundSubmission[];
  aftermathByRound: Record<number, RoundAftermath>;
  questions: { roundIndex: number; prompt: string }[];
  percentile: number;
  agentRank: AgentRank;
  nextResetUtc: string;
  duelTarget?: number | null;
  duelPattern?: string | null;
  challengerName?: string | null;
  blitzCompleted?: boolean;
  onOpenArchive: () => void;
  onReturnToDaily: () => void;
  onStartEndless?: () => void;
  onRematchOtherCase?: () => void;
  copy: UiStrings;
}

const RANK_STYLE: Record<AgentRank, string> = {
  PHANTOM: 'border-[#f5c451] bg-[#f5c451]/14 text-[#f5c451]',
  OPERATIVE: 'border-[#67e8f9] bg-[#67e8f9]/12 text-[#67e8f9]',
  SLEEPER: 'border-[#a7f3d0] bg-[#a7f3d0]/12 text-[#a7f3d0]',
  COMPROMISED: 'border-[#fb923c] bg-[#fb923c]/12 text-[#fb923c]',
  BURN_NOTICE: 'border-[#e13b45] bg-[#e13b45]/16 text-[#e13b45]',
};

function formatCountdown(targetIso: string): string {
  const diffMs = Math.max(0, Date.parse(targetIso) - Date.now());
  const totalSec = Math.floor(diffMs / 1000);
  const h = String(Math.floor(totalSec / 3600)).padStart(2, '0');
  const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const s = String(totalSec % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

export function FinalDossierReport({
  caseNumber,
  isTodayDaily,
  locale,
  session,
  submissions,
  aftermathByRound,
  questions,
  percentile,
  agentRank,
  nextResetUtc,
  duelTarget = null,
  duelPattern = null,
  challengerName = null,
  blitzCompleted = false,
  onOpenArchive,
  onReturnToDaily,
  onStartEndless,
  onRematchOtherCase,
  copy,
}: FinalDossierReportProps) {
  const [copied, setCopied] = useState(false);
  const [challengeCopied, setChallengeCopied] = useState(false);
  const [countdown, setCountdown] = useState(() => formatCountdown(nextResetUtc));
  const [showOgPreview, setShowOgPreview] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdown(formatCountdown(nextResetUtc));
    }, 1000);
    return () => window.clearInterval(id);
  }, [nextResetUtc]);

  const caseStr = String(caseNumber).padStart(3, '0');
  const patternParam = submissions
    .map((s) => `${TIER_STYLES[s.tier].shortCode}${s.overdriveUsed ? '*' : ''}`)
    .join(',');

  const ogUrl = `/api/og?case=${encodeURIComponent(caseStr)}&score=${encodeURIComponent(
    String(session.totalStealth),
  )}&threat=${encodeURIComponent(String(session.threatLevel))}&top=${encodeURIComponent(
    String(percentile),
  )}&rank=${encodeURIComponent(agentRank)}&pattern=${encodeURIComponent(
    patternParam,
  )}&lang=${encodeURIComponent(locale)}`;

  const copyTextSafe = async (text: string) => {
    const fallbackExecCopy = () => {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    };

    try {
      if (navigator.clipboard?.writeText) {
        await Promise.race([
          navigator.clipboard.writeText(text),
          new Promise<void>((_, reject) =>
            window.setTimeout(() => reject(new Error('Clipboard timeout')), 250),
          ),
        ]);
      } else {
        fallbackExecCopy();
      }
    } catch {
      try {
        fallbackExecCopy();
      } catch {
        // Ignore clipboard denial in restricted sandboxes
      }
    }
  };

  const handleCopyShare = async () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const text = formatShareText({
      locale,
      caseNumber,
      totalStealth: session.totalStealth,
      threatLevel: session.threatLevel,
      percentile,
      rank: agentRank,
      submissions,
      originUrl: origin,
      blitzCompleted,
      bargainUsed:
        session.bargainUsedRound !== null && session.bargainUsedRound !== undefined,
    });

    await copyTextSafe(text);
    void fetch('/api/telemetry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventName: 'share_copied', caseNumber, locale }),
    }).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2600);
  };

  const handleCopyChallenge = async () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const challengerQs = challengerName
      ? `&challenger=${encodeURIComponent(challengerName)}`
      : '';
    const patternQs = patternParam ? `&p=${encodeURIComponent(patternParam)}` : '';
    const url = `${origin}/?case=${caseNumber}&duel=${session.totalStealth}&lang=${locale}${challengerQs}${patternQs}`;
    const text = formatChallengeText({
      locale,
      caseNumber,
      totalStealth: session.totalStealth,
      percentile,
      challengerName,
      challengeUrl: url,
    });

    let sharedViaNative = false;
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof window !== 'undefined' &&
      window.matchMedia?.('(pointer: coarse)').matches
    ) {
      try {
        await navigator.share({
          title:
            locale === 'ru'
              ? `Вызов в Чистилище #${caseStr}`
              : `Purgatory Duel #${caseStr}`,
          text,
          url,
        });
        sharedViaNative = true;
      } catch {
        // User cancelled or share failed; fall back to clipboard
      }
    }

    if (!sharedViaNative) {
      await copyTextSafe(text);
    }

    void fetch('/api/telemetry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventName: 'duel_copied', caseNumber, locale }),
    }).catch(() => {});
    setChallengeCopied(true);
    window.setTimeout(() => setChallengeCopied(false), 2600);
  };

  const verdictSealSrc =
    session.threatLevel >= 60
      ? '/art/verdict-seal-hell.png'
      : session.threatLevel >= 30
        ? '/art/verdict-seal-purgatory.png'
        : '/art/verdict-seal-heaven.png';

  return (
    <section
      aria-label={copy.missionDebrief}
      className="animate-panel-enter space-y-4"
    >
      {/* Main Verdict Card */}
      <div className="cel-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[#433470]/60 pb-4">
          <div className="flex items-start gap-3.5">
            {/* Custom Verdict Seal Artwork */}
            <div className="animate-stamp-in h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 border-[#140c24] bg-[#1b1433] shadow-[0_4px_0_#140c24] sm:h-16 sm:w-16">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={verdictSealSrc}
                alt=""
                className="h-full w-full object-cover object-center"
              />
            </div>

            <div>
              <div className="font-mono-tech text-[11px] tracking-[0.16em] text-[#c2b8de] uppercase">
                {copy.missionDebrief} · {copy.caseLabel} #{caseStr}
              </div>
              <h2 className="mt-1 text-xl font-bold text-[#fdf8ef] sm:text-2xl">
                {copy.rankNames[agentRank]}
              </h2>
              <p className="mt-1 max-w-lg text-sm text-[#c2b8de]">
                {copy.rankDescs[agentRank]}
              </p>
            </div>
          </div>

          <div
            className={`pg-trigger animate-stamp-in font-mono-tech inline-flex items-center gap-2 rounded-xl border-2 px-3.5 py-2 text-sm font-extrabold tracking-[0.14em] uppercase shadow-[0_3px_0_#140c24] ${RANK_STYLE[agentRank]}`}
          >
            <VerdictCrownIcon size={32} />
            <span>
              {copy.topPercentPrefix} {percentile}%
            </span>
          </div>
        </div>

        {/* Duel Outcome Banner (if opened via a friend's Challenge link) */}
        {duelTarget !== null ? (
          <div className="mt-4 space-y-2.5">
            <div
              className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 px-4 py-2.5 shadow-[0_3px_0_#140c24] ${
                session.totalStealth > duelTarget
                  ? 'border-[#140c24] bg-[#a7f3d0]/20 text-[#a7f3d0]'
                  : session.totalStealth === duelTarget
                    ? 'border-[#140c24] bg-[#fcd34d]/20 text-[#fcd34d]'
                    : 'border-[#140c24] bg-[#fb4d58]/20 text-[#fb4d58]'
              }`}
            >
              <span className="font-mono-tech text-xs font-extrabold tracking-[0.12em] uppercase">
                {session.totalStealth > duelTarget
                  ? copy.duelWon
                  : session.totalStealth === duelTarget
                    ? copy.duelTie
                    : copy.duelLost}
              </span>
              <span className="font-mono-tech text-xs font-bold text-[#fdf8ef]">
                {session.totalStealth.toLocaleString()} vs {duelTarget.toLocaleString()}
              </span>
            </div>

            {duelPattern ? (
              <div className="cel-subcard rounded-xl p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-mono-tech text-[10px] font-bold tracking-[0.12em] text-[#c2b8de] uppercase">
                    {locale === 'ru'
                      ? 'РАЗБОР ДУЭЛИ ПО РАУНДАМ (БЕЗ СПОЙЛЕРОВ)'
                      : 'ROUND-BY-ROUND DUEL BREAKDOWN'}
                  </span>
                  {onRematchOtherCase ? (
                    <button
                      type="button"
                      onClick={onRematchOtherCase}
                      className="font-mono-tech rounded border border-[#67e8f9]/60 bg-[#67e8f9]/15 px-2 py-0.5 text-[10px] font-bold text-[#67e8f9] uppercase hover:bg-[#67e8f9]/25"
                    >
                      {locale === 'ru' ? '⚔️ Реванш на другом деле' : '⚔️ Rematch'}
                    </button>
                  ) : null}
                </div>
                <div className="grid grid-cols-7 gap-1 text-center">
                  {duelPattern
                    .split(',')
                    .slice(0, 7)
                    .map((tok, idx) => {
                      const code = tok.replace('*', '');
                      const od = tok.includes('*');
                      const codeToTier: Record<string, keyof typeof TIER_STYLES> = {
                        G: 'GHOST',
                        S: 'SHADOW',
                        C: 'COVERT',
                        E: 'EXPOSED',
                        B: 'BURNED',
                      };
                      const oppTier = codeToTier[code] ?? 'SLEEPER';
                      const mySub = submissions[idx];
                      const oppStyle =
                        TIER_STYLES[oppTier as keyof typeof TIER_STYLES] ??
                        TIER_STYLES.COVERT;
                      const myStyle = mySub
                        ? TIER_STYLES[mySub.tier]
                        : TIER_STYLES.BURNED;
                      return (
                        <div
                          key={idx}
                          className="rounded-lg border border-[#433470]/60 bg-[#140e27] px-1 py-1.5"
                        >
                          <div className="font-mono-tech text-[9px] text-[#9e97ad]">
                            R{idx + 1}
                          </div>
                          <div
                            className={`font-mono-tech mt-0.5 text-[10px] font-extrabold ${myStyle.text}`}
                          >
                            {mySub ? TIER_STYLES[mySub.tier].shortCode : '—'}
                            {mySub?.overdriveUsed ? '*' : ''}
                          </div>
                          <div className="text-[8px] text-[#9e97ad]">vs</div>
                          <div
                            className={`font-mono-tech text-[10px] font-bold ${oppStyle.text}`}
                          >
                            {code}
                            {od ? '*' : ''}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Core KPIs */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="cel-subcard rounded-xl p-3">
            <div className="font-mono-tech text-[10px] tracking-[0.14em] text-[#c2b8de] uppercase">
              {copy.stealthLabel}
            </div>
            <div className="font-mono-tech mt-1 text-2xl font-extrabold text-[#fcd34d]">
              {session.totalStealth.toLocaleString()}
            </div>
          </div>

          <div className="cel-subcard rounded-xl p-3">
            <div className="font-mono-tech text-[10px] tracking-[0.14em] text-[#c2b8de] uppercase">
              {copy.globalStanding}
            </div>
            <div className="font-mono-tech mt-1 text-2xl font-extrabold text-[#67e8f9]">
              {copy.topPercentPrefix} {percentile}%
            </div>
          </div>

          <div className="cel-subcard rounded-xl p-3">
            <div className="font-mono-tech text-[10px] tracking-[0.14em] text-[#c2b8de] uppercase">
              {copy.threatLabel}
            </div>
            <div className="font-mono-tech mt-1 text-2xl font-extrabold text-[#fb4d58]">
              {session.threatLevel}%
            </div>
          </div>

          <div className="cel-subcard rounded-xl p-3">
            <div className="font-mono-tech text-[10px] tracking-[0.14em] text-[#c2b8de] uppercase">
              {copy.maxChain}
            </div>
            <div className="font-mono-tech mt-1 text-2xl font-extrabold text-[#a7f3d0]">
              {session.maxStreak} / 7
            </div>
          </div>
        </div>

        {/* Share & Duel Actions (SaaS Hierarchy: Primary Duel CTA + Secondary Share/Card) */}
        <div className="mt-5 space-y-2.5">
          <button
            type="button"
            onClick={handleCopyChallenge}
            className="pg-trigger tap-target font-mono-tech flex w-full items-center justify-center gap-2.5 rounded-xl border-2 border-[#140c24] bg-gradient-to-r from-[#67e8f9] to-[#a5f3fc] px-5 py-3.5 text-sm font-extrabold tracking-[0.1em] text-[#140c24] uppercase shadow-[0_4px_0_#140c24] transition-all hover:brightness-105"
          >
            {challengeCopied ? <ActionCheckIcon size={26} /> : <VerdictCrownIcon size={26} />}
            <span>
              {challengeCopied
                ? copy.challengeCopied
                : locale === 'ru'
                  ? 'БРОСИТЬ ВЫЗОВ ДРУГУ'
                  : 'CHALLENGE A FRIEND'}
            </span>
          </button>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={handleCopyShare}
              className="pg-trigger tap-target font-mono-tech flex items-center justify-center gap-2 rounded-xl border-2 border-[#140c24] bg-[#fcd34d] px-4 py-2.5 text-xs font-extrabold tracking-[0.09em] text-[#140c24] uppercase shadow-[0_4px_0_#140c24] transition-colors hover:bg-[#fde073]"
            >
              {copied ? <ActionCheckIcon size={24} /> : <ActionCopyIcon size={24} />}
              <span>{copied ? copy.copiedReport : copy.copyReport}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowOgPreview((v) => !v)}
              aria-expanded={showOgPreview}
              className="pg-trigger tap-target font-mono-tech flex items-center justify-center gap-2 rounded-xl border-2 border-[#140c24] bg-[#241b44] px-4 py-2.5 text-xs font-bold tracking-[0.09em] text-[#fdf8ef] uppercase shadow-[0_4px_0_#140c24] transition-colors hover:border-[#fcd34d] hover:bg-[#2f2356]"
            >
              <ActionCardIcon size={24} />
              <span>{copy.shareImageBtn}</span>
            </button>
          </div>
        </div>

        {showOgPreview ? (
          <div className="animate-panel-enter mt-4 overflow-hidden rounded-xl border-2 border-[#140c24] bg-[#0d0a1a] p-2.5 shadow-[0_4px_0_#140c24]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ogUrl}
              alt={`Purgatory Judgment Card Trial ${caseStr}`}
              className="h-auto w-full rounded-lg border border-[#433470]/60"
            />
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-1">
              <span className="font-mono-tech text-[11px] text-[#c2b8de]">
                1200×630 · PNG
              </span>
              <div className="flex items-center gap-3">
                <a
                  href={ogUrl}
                  download={`purgatory-trial-${caseStr}.png`}
                  className="pg-trigger font-mono-tech inline-flex items-center gap-1.5 rounded-lg border border-[#433470] bg-[#241b44] px-2.5 py-1 text-xs font-bold text-[#67e8f9] transition-colors hover:border-[#67e8f9]"
                >
                  <span>{locale === 'ru' ? 'Скачать PNG' : 'Download PNG'}</span>
                </a>
                <a
                  href={ogUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pg-trigger font-mono-tech inline-flex items-center gap-1.5 text-xs font-bold text-[#f5c451] hover:underline"
                >
                  <span>{locale === 'ru' ? 'Открыть' : 'Open'}</span>
                  <ActionCardIcon size={14} />
                </a>
              </div>
            </div>
          </div>
        ) : null}

        {/* Footer Countdown + Archive */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#2c2738] pt-4">
          <div className="flex items-center gap-2 text-xs text-[#9e97ad]">
            <HourglassTrialIcon size={20} />
            <span className="font-mono-tech tracking-[0.1em] uppercase">
              {copy.nextResetIn}:
            </span>
            <span className="font-mono-tech text-sm font-bold text-[#f5f0e6]">
              {countdown}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {!isTodayDaily ? (
              <button
                type="button"
                onClick={onReturnToDaily}
                className="pg-trigger font-mono-tech inline-flex items-center gap-1.5 rounded-md border border-[#f5c451]/60 bg-[#f5c451]/12 px-3 py-2 text-xs font-bold text-[#f5c451] uppercase transition-colors hover:bg-[#f5c451]/20"
              >
                <ActionReturnIcon size={16} />
                <span>{copy.returnToDaily}</span>
              </button>
            ) : null}
            {onStartEndless ? (
              <button
                type="button"
                onClick={onStartEndless}
                className="pg-trigger font-mono-tech inline-flex items-center gap-1.5 rounded-md border border-[#fb4d58]/70 bg-[#fb4d58]/18 px-3 py-2 text-xs font-extrabold text-[#fda4af] uppercase transition-colors hover:bg-[#fb4d58]/30"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/art/mode-endless.png"
                  alt=""
                  className="h-4 w-4 rounded-sm object-cover"
                />
                <span>
                  {locale === 'ru' ? 'Выживание в Чистилище' : 'Endless Survival'}
                </span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={onOpenArchive}
              className="pg-trigger font-mono-tech inline-flex items-center gap-1.5 rounded-md border border-[#403952] bg-[#191722] px-3 py-2 text-xs font-bold text-[#f5f0e6] uppercase transition-colors hover:border-[#f5c451]"
            >
              <BookOfFatesIcon size={18} />
              <span>{copy.practiceCasesBtn}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Detailed 7-Trial Log */}
      <div className="cel-card rounded-2xl p-4 sm:p-5">
        <div className="font-mono-tech mb-3 text-xs font-bold tracking-[0.14em] text-[#c2b8de] uppercase">
          {copy.auditLogTitle}
        </div>
        <div className="space-y-2.5">
          {submissions.map((sub) => {
            const q = questions.find((item) => item.roundIndex === sub.roundIndex);
            const aft = aftermathByRound[sub.roundIndex];
            const style = TIER_STYLES[sub.tier];
            const pct =
              sub.effectivePopularity !== null
                ? `${(sub.effectivePopularity * 100).toFixed(1)}%`
                : '0 pts';

            return (
              <div
                key={sub.id}
                className="cel-subcard flex flex-col justify-between gap-2 rounded-xl p-3 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-mono-tech text-[11px] text-[#c2b8de]">
                    0{sub.roundIndex} · {q?.prompt}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[#fdf8ef]">
                      {sub.canonicalLabel ?? sub.rawInput}
                    </span>
                    <span className="font-mono-tech text-xs text-[#c2b8de]">
                      ({pct})
                    </span>
                    {aft?.rarestGem ? (
                      <span className="font-mono-tech text-[11px] text-[#fcd34d]">
                        · {locale === 'ru' ? 'Редчайший' : 'Purest'}:{' '}
                        {aft.rarestGem.label}
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2.5">
                  <span
                    className={`font-mono-tech inline-flex items-center gap-1 rounded-lg border-2 px-2 py-1 text-[11px] font-bold ${style.border} ${style.bg} ${style.text}`}
                  >
                    <TierIcon tier={sub.tier} size={26} />
                    <span>{copy.tierNames[sub.tier]}</span>
                    {sub.overdriveUsed ? (
                      <TacticWingsX2Icon size={20} armed />
                    ) : null}
                  </span>
                  <span className="font-mono-tech w-16 text-right text-sm font-bold text-[#fcd34d]">
                    +{sub.finalStealth}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
