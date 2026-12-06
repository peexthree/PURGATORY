'use client';

import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import type {
  AgentRank,
  EarnedTitleRecord,
  GhostDuelRecord,
  Locale,
  PlayerSession,
  RoundAftermath,
  RoundSubmission,
} from '@/db/types';
import { buildVerdictSummary } from '@/lib/engine';
import { formatChallengeText, formatShareText, type UiStrings } from '@/lib/i18n';
import {
  ActionCardIcon,
  ActionCheckIcon,
  ActionCopyIcon,
  ActionReturnIcon,
  BookOfFatesIcon,
  GhostDuelCrestSvg,
  GhostDuelSwordsIcon,
  GhostSoulOrbIcon,
  HourglassTrialIcon,
  ProphetOracleIcon,
  SecretKeeperKeyIcon,
  TacticWingsX2Icon,
  TitleRibbonProphetSvg,
  TitleRibbonSecretKeeperSvg,
  VerdictCornerHeavenSvg,
  VerdictCornerHellSvg,
  VerdictCrownIcon,
  VerdictDividerHeavenSvg,
  VerdictDividerHellSvg,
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
  ghostDuel?: GhostDuelRecord | null;
  newlyAwardedTitles?: EarnedTitleRecord[];
  challengerName?: string | null;
  blitzCompleted?: boolean;
  onOpenArchive: () => void;
  onReturnToDaily: () => void;
  onStartEndless?: () => void;
  onRematchOtherCase?: () => void;
  copy: UiStrings;
}

const RANK_STYLE: Record<AgentRank, string> = {
  PHANTOM: 'border-[#fcd34d] bg-[#fcd34d]/14 text-[#fcd34d]',
  OPERATIVE: 'border-[#67e8f9] bg-[#67e8f9]/12 text-[#67e8f9]',
  SLEEPER: 'border-[#a7f3d0] bg-[#a7f3d0]/12 text-[#a7f3d0]',
  COMPROMISED: 'border-[#fb923c] bg-[#fb923c]/12 text-[#fb923c]',
  BURN_NOTICE: 'border-[#fb4d58] bg-[#fb4d58]/16 text-[#fb4d58]',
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
  ghostDuel = null,
  newlyAwardedTitles = [],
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

  const verdictSummary = buildVerdictSummary({
    submissions,
    totalGrace: session.totalStealth,
    threatLevel: session.threatLevel,
    locale,
  });

  const ogUrl = `/api/og?case=${encodeURIComponent(caseStr)}&score=${encodeURIComponent(
    String(session.totalStealth),
  )}&threat=${encodeURIComponent(String(session.threatLevel))}&top=${encodeURIComponent(
    String(percentile),
  )}&rank=${encodeURIComponent(agentRank)}&pattern=${encodeURIComponent(
    patternParam,
  )}&lang=${encodeURIComponent(locale)}&rarest=${encodeURIComponent(
    verdictSummary.rarestPctStr ?? '',
  )}&drama=${encodeURIComponent(verdictSummary.dramaLine)}&heaven=${encodeURIComponent(
    String(verdictSummary.heavenLevel),
  )}&name=${encodeURIComponent(challengerName ?? '')}`;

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
    let ghostQs = '';
    try {
      const res = await fetch('/api/duels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: session.id,
          anonId: session.anonId,
          creatorName: challengerName ?? 'Wanderer',
        }),
      });
      if (res.ok) {
        const duelData = (await res.json()) as { id?: string };
        if (duelData.id) {
          ghostQs = `&ghost=${encodeURIComponent(duelData.id)}`;
        }
      }
    } catch {
      // Fallback to standard duel link
    }

    const challengerQs = challengerName
      ? `&challenger=${encodeURIComponent(challengerName)}`
      : '';
    const patternQs = patternParam ? `&p=${encodeURIComponent(patternParam)}` : '';
    const url = `${origin}/?case=${caseNumber}&duel=${session.totalStealth}&lang=${locale}${ghostQs}${challengerQs}${patternQs}`;
    const text = formatChallengeText({
      locale,
      caseNumber,
      totalStealth: session.totalStealth,
      percentile,
      heavenLevel: verdictSummary.heavenLevel,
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

  const verdictVideoSrc =
    session.threatLevel >= 60 ? '/video/hell.mp4' : '/video/up.mp4';

  return (
    <section
      aria-label={copy.missionDebrief}
      className="animate-panel-enter space-y-4"
    >
      {/* Main Verdict Card */}
      <div className="cel-card relative overflow-hidden rounded-2xl p-5 sm:p-6">
        <video
          src={verdictVideoSrc}
          autoPlay
          loop
          muted
          playsInline
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-75"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#140c24]/30 via-[#1b1433]/20 to-[#140c24]/55"
        />
        <div className="relative z-10">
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
              <h2 className="mt-1 flex flex-wrap items-center gap-2 text-xl font-bold text-[#fdf8ef] sm:text-2xl">
                <span>{copy.rankNames[agentRank]}</span>
                {agentRank === 'PHANTOM' ? (
                  <span className="font-mono-tech rounded-lg border-2 border-[#140c24] bg-[#fcd34d] px-2 py-0.5 text-[11px] font-extrabold tracking-wider text-[#140c24] uppercase shadow-[0_2px_0_#140c24]">
                    {locale === 'ru' ? '👑 СВЯТОЙ 0.1% // 7-Е НЕБО' : '👑 SAINT 0.1% // 7TH HEAVEN'}
                  </span>
                ) : agentRank === 'BURN_NOTICE' || session.threatLevel >= 100 ? (
                  <span className="font-mono-tech rounded-lg border-2 border-[#140c24] bg-[#fb4d58] px-2 py-0.5 text-[11px] font-extrabold tracking-wider text-[#fdf8ef] uppercase shadow-[0_2px_0_#140c24]">
                    {locale === 'ru' ? '🔥 УЕХАЛ В КОТЁЛ' : '🔥 SENT TO THE CAULDRON'}
                  </span>
                ) : null}
              </h2>
              <p className="mt-1 max-w-lg text-sm text-[#c2b8de]">
                {copy.rankDescs[agentRank]}
              </p>
            </div>
          </div>

          <motion.div
            initial={{ scale: 1.25, rotate: -4, opacity: 0 }}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 360, damping: 22 }}
            className={`pg-trigger font-mono-tech inline-flex items-center gap-2 rounded-xl border-2 px-3.5 py-2 text-sm font-extrabold tracking-[0.14em] uppercase shadow-[0_3px_0_#140c24] ${RANK_STYLE[agentRank]}`}
          >
            <VerdictCrownIcon size={36} className="shrink-0" />
            <span>
              {copy.topPercentPrefix} {percentile}%
            </span>
          </motion.div>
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
              <span className="font-mono-tech inline-flex items-center gap-2.5 text-xs font-extrabold tracking-[0.12em] uppercase">
                <GhostDuelCrestSvg className="h-10 w-auto shrink-0" />
                <span>
                  {session.totalStealth > duelTarget
                    ? copy.duelWon
                    : session.totalStealth === duelTarget
                      ? copy.duelTie
                      : copy.duelLost}
                </span>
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
                          <div className="text-[10px] text-[#9e97ad]">vs</div>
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

        {/* Newly Awarded Dynamic Titles (Prophet & Secret Keeper) */}
        {newlyAwardedTitles.length > 0 ? (
          <div className="mt-4 space-y-2">
            {newlyAwardedTitles.map((t) => (
              <div
                key={t.id}
                className="animate-stamp-in flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#fcd34d] bg-[#2b2109]/90 px-3.5 py-2.5 shadow-[0_3px_0_#140c24]"
              >
                <div className="flex items-center gap-3">
                  {t.titleId === 'secret_keeper' ? (
                    <SecretKeeperKeyIcon size={44} active className="shrink-0" />
                  ) : (
                    <ProphetOracleIcon size={44} active className="shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="font-mono-tech text-[11px] font-extrabold tracking-[0.1em] text-[#fcd34d] uppercase">
                      {t.titleId === 'secret_keeper'
                        ? locale === 'ru'
                          ? 'ЗОЛОТАЯ МЕТКА: ХРАНИТЕЛЬ ТАЙНЫ'
                          : 'GOLDEN SEAL: SECRET KEEPER'
                        : locale === 'ru'
                          ? 'ТИТУЛ РЕЛИКВАРИЯ: ПРОРОК'
                          : 'RELIQUARY TITLE: PROPHET'}
                    </div>
                    <div className="mt-0.5 text-xs text-[#fef3c7]">
                      {t.titleId === 'secret_keeper'
                        ? locale === 'ru'
                          ? `«${t.wordLabel}» удержался ниже 0.5% (${(t.settledPopularity * 100).toFixed(2)}%)`
                          : `"${t.wordLabel}" stayed below 0.5% (${(t.settledPopularity * 100).toFixed(2)}%)`
                        : locale === 'ru'
                          ? `«${t.wordLabel}» вырос с ${(t.initialPopularity * 100).toFixed(1)}% до ${(t.settledPopularity * 100).toFixed(1)}%`
                          : `"${t.wordLabel}" surged from ${(t.initialPopularity * 100).toFixed(1)}% to ${(t.settledPopularity * 100).toFixed(1)}%`}
                    </div>
                  </div>
                </div>
                {t.titleId === 'secret_keeper' ? (
                  <TitleRibbonSecretKeeperSvg active className="h-9 w-auto shrink-0" />
                ) : (
                  <TitleRibbonProphetSvg active className="h-9 w-auto shrink-0" />
                )}
              </div>
            ))}
          </div>
        ) : null}

        {/* Spoiler-Free Verdict Card Trajectory Summary */}
        <div className="relative mt-4 overflow-hidden rounded-xl border border-[#433470]/80 bg-[#120c24]/75 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-tech text-[10px] font-bold tracking-[0.14em] text-[#c2b8de] uppercase">
              {locale === 'ru' ? 'ПУТЬ ДУШИ · БЕЗ СПОЙЛЕРОВ' : 'SOUL TRAJECTORY · SPOILER-FREE'}
            </span>
            {verdictSummary.rarestPctStr ? (
              <span className="font-mono-tech rounded-full border border-[#fcd34d]/35 bg-[#fcd34d]/12 px-2.5 py-0.5 text-[11px] font-bold text-[#fcd34d]">
                {locale === 'ru'
                  ? `Редчайший: ${verdictSummary.rarestPctStr}`
                  : `Rarest: ${verdictSummary.rarestPctStr}`}
              </span>
            ) : null}
          </div>

          <div className="relative mt-3.5 grid grid-cols-7 gap-1.5 sm:gap-2">
            {submissions.map((sub, idx) => {
              const tierStyle = TIER_STYLES[sub.tier];
              const isDarkTier = sub.tier === 'BURNED' || sub.tier === 'EXPOSED';
              return (
                <div
                  key={sub.roundIndex}
                  className={`relative flex flex-col items-center justify-center rounded-lg border px-1 py-2 transition-transform ${
                    sub.tier === 'GHOST'
                      ? 'border-[#fcd34d]/55 bg-[#fcd34d]/12'
                      : sub.tier === 'SHADOW'
                        ? 'border-[#67e8f9]/45 bg-[#67e8f9]/10'
                        : sub.tier === 'COVERT'
                          ? 'border-[#a7f3d0]/40 bg-[#a7f3d0]/8'
                          : sub.tier === 'EXPOSED'
                            ? 'border-[#fb923c]/45 bg-[#fb923c]/10'
                            : 'border-[#fb4d58]/50 bg-[#fb4d58]/12'
                  }`}
                >
                  {sub.overdriveUsed ? (
                    <span className="font-mono-tech absolute -top-1.5 -right-1 rounded bg-[#fcd34d] px-1 text-[9px] font-extrabold text-[#140c24]">
                      ×2
                    </span>
                  ) : null}
                  <TierIcon tier={sub.tier} size={22} />
                  <span
                    className={`font-mono-tech mt-1 text-[10px] font-bold ${
                      isDarkTier ? 'text-[#fecdd3]' : 'text-[#fdf8ef]'
                    }`}
                  >
                    {tierStyle.shortCode}
                  </span>
                  <span className="font-mono-tech text-[9px] text-[#c2b8de]/70">
                    0{idx + 1}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#433470]/45 pt-2.5">
            <span className="text-xs font-semibold text-[#fde68a]">
              {verdictSummary.dramaLine}
            </span>
            <span className="font-mono-tech text-[10px] tracking-[0.12em] text-[#c2b8de]/80 uppercase">
              {session.threatLevel >= 60
                ? locale === 'ru'
                  ? 'ПУТЬ В ПЕКЛО'
                  : 'INFERNO BOUND'
                : locale === 'ru'
                  ? 'ВОСХОЖДЕНИЕ'
                  : 'ASCENDING'}
            </span>
          </div>
        </div>

        {/* Share & Duel Actions (SaaS Hierarchy: Primary Duel CTA + Secondary Share/Card) */}
        <div className="mt-5 space-y-2.5">
          <button
            type="button"
            onClick={handleCopyChallenge}
            className="cel-press pg-trigger tap-target font-mono-tech flex w-full items-center justify-center gap-2.5 rounded-xl border-2 border-[#140c24] bg-gradient-to-r from-[#67e8f9] to-[#a5f3fc] px-5 py-3 text-sm font-extrabold tracking-[0.1em] text-[#140c24] uppercase shadow-[0_4px_0_#140c24] transition-all hover:brightness-105"
          >
            {challengeCopied ? (
              <ActionCheckIcon size={28} className="shrink-0" />
            ) : (
              <GhostDuelSwordsIcon size={30} active className="shrink-0" />
            )}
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
              className="cel-press pg-trigger tap-target font-mono-tech flex items-center justify-center gap-2 rounded-xl border-2 border-[#140c24] bg-[#fcd34d] px-4 py-2.5 text-xs font-extrabold tracking-[0.09em] text-[#140c24] uppercase shadow-[0_4px_0_#140c24] transition-colors hover:bg-[#fde073]"
            >
              {copied ? <ActionCheckIcon size={26} className="shrink-0" /> : <ActionCopyIcon size={26} className="shrink-0" />}
              <span>{copied ? copy.copiedReport : copy.copyReport}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowOgPreview((v) => !v)}
              aria-expanded={showOgPreview}
              className="cel-press pg-trigger tap-target font-mono-tech flex items-center justify-center gap-2 rounded-xl border-2 border-[#140c24] bg-[#241b44] px-4 py-2.5 text-xs font-bold tracking-[0.09em] text-[#fdf8ef] uppercase shadow-[0_4px_0_#140c24] transition-colors hover:border-[#fcd34d] hover:bg-[#2f2356]"
            >
              <ActionCardIcon size={26} className="shrink-0" />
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
                  <ActionCardIcon size={28} />
                </a>
              </div>
            </div>
          </div>
        ) : null}

        {/* Footer Countdown + Archive */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#2c2738] pt-4">
          <div className="flex items-center gap-2 text-xs text-[#9e97ad]">
            <HourglassTrialIcon size={40} />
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
                <ActionReturnIcon size={32} />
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
              <BookOfFatesIcon size={36} />
              <span>{copy.practiceCasesBtn}</span>
            </button>
          </div>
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
                    {ghostDuel ? (() => {
                      const gRound = ghostDuel.rounds.find(
                        (gr) => gr.roundIndex === sub.roundIndex,
                      );
                      return gRound?.wordLabel ? (
                        <span className="font-mono-tech inline-flex items-center gap-1 rounded bg-[#2d1e57] px-1.5 py-0.5 text-[11px] text-[#c4b5fd]">
                          <GhostSoulOrbIcon size={22} active className="shrink-0" />
                          <span>{ghostDuel.creatorName}: {gRound.wordLabel}</span>
                        </span>
                      ) : null;
                    })() : null}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2.5">
                  <span
                    className={`font-mono-tech inline-flex items-center gap-1.5 rounded-lg border-2 px-2.5 py-1 text-[11px] font-bold ${style.border} ${style.bg} ${style.text}`}
                  >
                    <TierIcon tier={sub.tier} size={28} className="shrink-0" />
                    <span>{copy.tierNames[sub.tier]}</span>
                    {sub.overdriveUsed ? (
                      <TacticWingsX2Icon size={22} armed className="shrink-0" />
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
