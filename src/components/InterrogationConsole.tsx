'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { PurgatorySpinner } from './PurgatoryLoader';
import type { InterceptHint, Locale } from '@/db/types';
import type { FuzzySuggestion } from '@/lib/matching';
import type { UiStrings } from '@/lib/i18n';
import {
  HintSparkIcon,
  ScrollGuideIcon,
  SubmitSealIcon,
  TacticProphetEyeIcon,
  TacticWingsX2Icon,
  TypoWhisperIcon,
} from './icons';

export interface SubmitAnswerOptions {
  blitzFastBonus?: boolean;
  blitzTimedOut?: boolean;
  blitzUsed?: boolean;
  responseMs?: number | null;
}

interface InterrogationConsoleProps {
  roundIndex: number;
  prompt: string;
  hint: string;
  categoryType: string;
  answerPoolSize?: number;
  threatLevel?: number;
  locale: Locale;
  copy: UiStrings;
  interceptAvailable: boolean;
  activeIntercept: InterceptHint | null;
  overdriveAvailable: boolean;
  overdriveArmed: boolean;
  bargainAvailable?: boolean;
  bargainLoading?: boolean;
  onAcceptSight5Bargain?: () => Promise<void>;
  onToggleOverdrive: () => void;
  onTriggerIntercept: () => Promise<void>;
  interceptLoading: boolean;
  onSubmitAnswer: (
    rawInput: string,
    confirmedAnswerId?: number | null,
    options?: SubmitAnswerOptions,
  ) => Promise<void>;
  submitting: boolean;
  timerDisabled?: boolean;
  fuzzySuggestions: FuzzySuggestion[] | null;
  onClearFuzzy: () => void;
  errorMessage: string | null;
}

export function InterrogationConsole({
  roundIndex,
  prompt,
  hint,
  categoryType,
  answerPoolSize,
  threatLevel = 0,
  locale,
  copy,
  interceptAvailable,
  activeIntercept,
  overdriveAvailable,
  overdriveArmed,
  bargainAvailable = false,
  bargainLoading = false,
  onAcceptSight5Bargain,
  onToggleOverdrive,
  onTriggerIntercept,
  interceptLoading,
  onSubmitAnswer,
  submitting,
  timerDisabled = false,
  fuzzySuggestions,
  onClearFuzzy,
  errorMessage,
}: InterrogationConsoleProps) {
  const BLITZ_DURATION = 25;
  const FAST_BONUS_THRESHOLD = 17;
  const DANGER_THRESHOLD = 7;

  const [inputValue, setInputValue] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [blitzSeconds, setBlitzSeconds] = useState(BLITZ_DURATION);
  const blitzTimeoutFiredRef = useRef(false);
  const roundStartRef = useRef<number>(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const helpId = useId();

  useEffect(() => {
    setBlitzSeconds(BLITZ_DURATION);
    blitzTimeoutFiredRef.current = false;
    roundStartRef.current = performance.now();
    // Focus input immediately on round start for zero-click play
    inputRef.current?.focus();
  }, [roundIndex]);

  useEffect(() => {
    if (submitting || timerDisabled) return;
    const id = window.setInterval(() => {
      setBlitzSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [submitting, timerDisabled, roundIndex]);

  useEffect(() => {
    if (!timerDisabled && blitzSeconds === 0 && !submitting && !blitzTimeoutFiredRef.current) {
      blitzTimeoutFiredRef.current = true;
      void onSubmitAnswer('__BLITZ_TIMEOUT__', null, {
        blitzTimedOut: true,
        blitzUsed: true,
      });
    }
  }, [timerDisabled, blitzSeconds, submitting, onSubmitAnswer]);

  const categoryLabel = copy.categories[categoryType] ?? categoryType.toUpperCase();

  const getResponseMs = () => {
    if (timerDisabled) return null;
    const elapsed = Math.round(performance.now() - roundStartRef.current);
    return Math.max(400, Math.min(BLITZ_DURATION * 1000, elapsed));
  };

  const liveSpeedPct = timerDisabled
    ? 0
    : Math.max(0, Math.round((blitzSeconds / BLITZ_DURATION) * 25));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputValue.trim();
    if (!trimmed || submitting) return;
    await onSubmitAnswer(trimmed, null, {
      blitzFastBonus: !timerDisabled && blitzSeconds >= FAST_BONUS_THRESHOLD,
      blitzUsed: !timerDisabled,
      responseMs: getResponseMs(),
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && e.nativeEvent.isComposing) {
      e.preventDefault();
    }
  };

  return (
    <section
      aria-label={`${copy.roundLabel} ${roundIndex}`}
      className={`cel-card animate-panel-enter rounded-2xl p-2.5 sm:p-6 ${
        overdriveArmed
          ? 'ring-2 ring-[#fcd34d] shadow-[0_6px_0_#140c24,0_0_28px_rgba(252,211,77,0.25)]'
          : threatLevel >= 70
            ? 'cel-inferno-pulse ring-1 ring-[#fb4d58]/60'
            : ''
      }`}
    >
      {/* Trial Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <span className="font-mono-tech rounded-lg border-2 border-[#140c24] bg-[#fcd34d] px-2 py-0.5 text-[11px] font-extrabold tracking-[0.12em] text-[#140c24] uppercase shadow-[0_2px_0_#140c24] sm:px-2.5 sm:py-1 sm:text-xs">
            {copy.roundLabel} 0{roundIndex} / 07
          </span>
          <span className="font-mono-tech rounded-lg border border-[#433470] bg-[#1b1433] px-2 py-0.5 text-[10px] tracking-[0.1em] text-[#c2b8de] uppercase sm:py-1 sm:text-[11px]">
            {categoryLabel}
          </span>
          {answerPoolSize && answerPoolSize > 0 ? (
            <span
              data-tip={
                locale === 'ru'
                  ? `В словаре ${answerPoolSize} верных ответов`
                  : `${answerPoolSize} valid answers in dictionary`
              }
              className="pg-tip font-mono-tech rounded-lg border border-[#433470] bg-[#1b1433] px-2 py-0.5 text-[10px] font-bold tracking-[0.08em] text-[#67e8f9] uppercase sm:py-1 sm:text-[11px]"
            >
              {locale === 'ru' ? `БАЗА: ${answerPoolSize}` : `POOL: ${answerPoolSize}`}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5">
          {!timerDisabled ? (
            <div
              data-tip={
                locale === 'ru'
                  ? 'Таймер 25с: ответ <8с даёт +15% Благодати; 0с = Пекло!'
                  : '25s timer: <8s earns +15% Grace; 0s = Inferno!'
              }
              aria-label={
                locale === 'ru'
                  ? `Таймер: ${blitzSeconds} сек · бонус за скорость +${liveSpeedPct}% PTS`
                  : `Timer: ${blitzSeconds}s · speed bonus +${liveSpeedPct}% PTS`
              }
              className={`pg-tip font-mono-tech inline-flex items-center gap-1 rounded-lg border-2 border-[#140c24] px-2 py-1 text-[11px] font-bold shadow-[0_2px_0_#140c24] transition-colors sm:px-2.5 sm:py-1.5 sm:text-xs ${
                blitzSeconds <= DANGER_THRESHOLD
                  ? 'motion-safe:animate-pulse bg-[#fb4d58] text-[#fdf8ef]'
                  : blitzSeconds >= FAST_BONUS_THRESHOLD
                    ? 'bg-[#67e8f9] text-[#140c24]'
                    : 'bg-[#fcd34d] text-[#140c24]'
              }`}
            >
              <span>⚡</span>
              <span className="tabular-nums">
                {liveSpeedPct > 0
                  ? `${blitzSeconds}s · +${liveSpeedPct}%`
                  : `${blitzSeconds}s`}
              </span>
            </div>
          ) : null}

          {hint ? (
            <button
              type="button"
              onClick={() => setShowHint((v) => !v)}
              data-tip={
                locale === 'ru'
                  ? 'Подсказка по правилам этого вопроса'
                  : 'Show question hint'
              }
              aria-expanded={showHint}
              className="pg-tip pg-trigger font-mono-tech inline-flex items-center gap-1 rounded-lg border-2 border-[#140c24] bg-[#241b44] px-2 py-1 text-[11px] font-bold text-[#c2b8de] shadow-[0_2px_0_#140c24] transition-colors hover:border-[#fcd34d] hover:text-[#fdf8ef] sm:px-2.5 sm:py-1.5 sm:text-xs"
            >
              <ScrollGuideIcon size={24} className="shrink-0" />
              <span className="hidden sm:inline">{copy.hintToggle}</span>
              <span className="sm:hidden">{locale === 'ru' ? 'Оракул' : 'Oracle'}</span>
            </button>
          ) : null}
        </div>
      </div>

      {!timerDisabled ? (
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full border border-[#140c24] bg-[#1b1433]">
          <div
            className={`h-full w-full origin-left transition-transform duration-1000 ease-linear ${
              blitzSeconds <= DANGER_THRESHOLD
                ? 'bg-[#fb4d58]'
                : blitzSeconds >= FAST_BONUS_THRESHOLD
                  ? 'bg-[#67e8f9]'
                  : 'bg-[#fcd34d]'
            }`}
            style={{ transform: `scaleX(${Math.max(0, Math.min(1, blitzSeconds / BLITZ_DURATION))})` }}
          />
        </div>
      ) : null}

      {/* Screen-reader critical timer alerts (non-spammy) */}
      {!timerDisabled ? (
        <span className="sr-only" aria-live="polite" aria-atomic="true">
          {blitzSeconds === DANGER_THRESHOLD
            ? locale === 'ru'
              ? `Осталось ${DANGER_THRESHOLD} секунд`
              : `${DANGER_THRESHOLD} seconds remaining`
            : blitzSeconds === 0
              ? locale === 'ru'
                ? 'Время вышло'
                : 'Time expired'
              : ''}
        </span>
      ) : null}

      {/* Prompt */}
      <h2 className="font-display mt-2 break-words text-base leading-snug font-bold text-[#fdf8ef] sm:mt-4 sm:text-xl">
        {prompt}
      </h2>

      <AnimatePresence initial={false}>
        {showHint && hint ? (
          <motion.p
            key="oracle-hint"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="cel-subcard mt-2 overflow-hidden rounded-xl px-3 py-2 text-xs leading-relaxed text-[#c2b8de] sm:text-sm"
          >
            {hint}
          </motion.p>
        ) : null}
      </AnimatePresence>

      {/* Divine Sight Revealed Banner (Top-3 Mortal Traps) */}
      <AnimatePresence initial={false}>
        {activeIntercept && activeIntercept.roundIndex === roundIndex ? (
          <motion.div
            key="intercept-banner"
            role="status"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ type: 'spring', stiffness: 320, damping: 24 }}
            className="mt-2 rounded-xl border-2 border-[#fcd34d]/65 bg-[#2a1f4a]/95 p-2.5 shadow-[0_3px_0_#140c24] sm:mt-4 sm:p-3.5"
          >
            <div className="mb-1.5 flex items-center gap-2">
              <TacticProphetEyeIcon size={32} active className="shrink-0" />
              <span className="font-mono-tech text-[10px] font-bold tracking-[0.14em] text-[#fcd34d] uppercase">
                {copy.interceptBannerTitle}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
              {activeIntercept.traps.map((trap, idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.05, duration: 0.2 }}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#fcd34d]/40 bg-[#1b1433] px-2.5 py-1.5"
                >
                  <div className="min-w-0">
                    <span className="font-mono-tech mr-1.5 text-[10px] text-[#c2b8de]">
                      #{idx + 1}
                    </span>
                    <span className="font-mono-tech text-xs font-bold tracking-[0.08em] text-[#fdf8ef] sm:text-sm">
                      {trap.maskedLabel}
                    </span>
                  </div>
                  <span className="font-mono-tech shrink-0 text-xs font-bold text-[#fb4d58]">
                    {(trap.effectiveShare * 100).toFixed(1)}%
                  </span>
                </motion.div>
              ))}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Compact 2-Column Tactical Modifiers Row */}
      <div className="mt-2 grid grid-cols-2 gap-1.5 sm:mt-4 sm:gap-2.5">
        <button
          type="button"
          onClick={onTriggerIntercept}
          disabled={!interceptAvailable || interceptLoading || Boolean(activeIntercept)}
          data-tip={
            locale === 'ru'
              ? 'Откроет Топ-3 частых ответа, которых нужно избегать'
              : 'Reveals Top-3 crowd traps to avoid'
          }
          className={`pg-tip pg-trigger tap-target flex items-center justify-between rounded-xl border-2 px-2 py-1.5 text-left transition-colors sm:px-3.5 sm:py-2.5 ${
            activeIntercept
              ? 'border-[#140c24] bg-[#fcd34d]/18 text-[#fcd34d] shadow-[0_3px_0_#140c24]'
              : interceptAvailable
                ? `border-[#140c24] bg-[#241b44] text-[#fdf8ef] shadow-[0_3px_0_#140c24] hover:border-[#fcd34d] hover:bg-[#2f2356] ${
                    roundIndex === 2 ? 'ring-2 ring-[#fcd34d]/80 motion-safe:animate-pulse' : ''
                  }`
                : 'cursor-not-allowed border-[#433470]/60 bg-[#1b1433]/60 text-[#c2b8de]/45'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            <TacticProphetEyeIcon
              size={34}
              active={Boolean(activeIntercept)}
              className="h-8 w-8 shrink-0 sm:h-9 sm:w-9"
            />
            <div className="min-w-0">
              <div className="font-mono-tech truncate text-[10px] font-bold tracking-[0.04em] uppercase sm:text-xs sm:tracking-[0.06em]">
                {interceptAvailable || activeIntercept
                  ? copy.interceptBtn
                  : copy.interceptUsed}
              </div>
              <div className="truncate text-[10px] leading-tight text-[#9e97ad] sm:hidden">
                {copy.interceptShortDesc}
              </div>
              <div className="hidden text-[11px] leading-tight text-[#9e97ad] sm:block">
                {copy.interceptDesc}
              </div>
            </div>
          </div>
          <span className="font-mono-tech ml-1.5 shrink-0 rounded-md border border-[#433470] bg-[#1b1433] px-1.5 py-0.5 text-[10px] font-bold text-[#fcd34d]">
            {interceptLoading ? (
              <PurgatorySpinner size={12} />
            ) : interceptAvailable ? (
              '1/1'
            ) : (
              '0/1'
            )}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleOverdrive}
          disabled={!overdriveAvailable}
          data-tip={
            locale === 'ru'
              ? 'Риск ×2: если <10% → удвоение, иначе 0 и +Грех'
              : 'Risk ×2: <10% doubles Grace, else 0 + Sin'
          }
          aria-pressed={overdriveArmed}
          className={`pg-tip pg-trigger tap-target flex items-center justify-between rounded-xl border-2 px-2 py-1.5 text-left transition-colors sm:px-3.5 sm:py-2.5 ${
            overdriveArmed
              ? 'border-[#140c24] bg-[#fcd34d]/20 text-[#fcd34d] shadow-[0_3px_0_#140c24]'
              : overdriveAvailable
                ? `border-[#140c24] bg-[#241b44] text-[#fdf8ef] shadow-[0_3px_0_#140c24] hover:border-[#fcd34d] hover:bg-[#2f2356] ${
                    roundIndex === 3 ? 'ring-2 ring-[#fb4d58]/80 motion-safe:animate-pulse' : ''
                  }`
                : 'cursor-not-allowed border-[#433470]/60 bg-[#1b1433]/60 text-[#c2b8de]/45'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            <TacticWingsX2Icon
              size={34}
              armed={overdriveArmed}
              active={overdriveArmed}
              className="h-8 w-8 shrink-0 sm:h-9 sm:w-9"
            />
            <div className="min-w-0">
              <div className="font-mono-tech truncate text-[10px] font-bold tracking-[0.04em] uppercase sm:text-xs sm:tracking-[0.06em]">
                {!overdriveAvailable
                  ? copy.overdriveUsed
                  : overdriveArmed
                    ? copy.overdriveActive
                    : copy.overdriveBtn}
              </div>
              <div className="truncate text-[10px] leading-tight text-[#c2b8de] sm:hidden">
                {copy.overdriveShortHint}
              </div>
              <div className="hidden text-[11px] leading-tight text-[#c2b8de] sm:block">
                {copy.overdriveHint}
              </div>
            </div>
          </div>
          <span className="font-mono-tech ml-1.5 shrink-0 rounded-md border border-[#433470] bg-[#1b1433] px-1.5 py-0.5 text-[10px] font-bold text-[#fb4d58]">
            {overdriveAvailable ? (overdriveArmed ? '×2' : '1/1') : '0/1'}
          </span>
        </button>
      </div>

      {/* Devil's Bargain (5-trap Sight when Sin >= 20%) */}
      {bargainAvailable &&
      threatLevel >= 20 &&
      !activeIntercept &&
      onAcceptSight5Bargain ? (
        <div className="mt-2.5 flex items-center justify-between gap-2.5 rounded-xl border border-[#fb4d58]/60 bg-[#361529]/75 px-3 py-2">
          <div className="flex min-w-0 items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/art/devil-bargain.png"
              alt=""
              className="h-7 w-7 shrink-0 rounded-lg border border-[#140c24] bg-[#1b1433] object-cover"
            />
            <span className="text-[11px] text-[#fda4af] sm:text-xs">
              {locale === 'ru'
                ? 'Сделка с Бесом: вскрою Топ-5 ловушек за +15% Греха'
                : "Devil's Bargain: reveal Top-5 crowd traps for +15% Sin"}
            </span>
          </div>
          <button
            type="button"
            disabled={bargainLoading}
            onClick={() => void onAcceptSight5Bargain()}
            className="pg-trigger font-mono-tech shrink-0 rounded-lg border border-[#140c24] bg-[#fb4d58] px-2.5 py-1 text-[10px] font-extrabold text-[#fdf8ef] uppercase shadow-[0_2px_0_#140c24] hover:bg-[#ff6670] disabled:opacity-50 sm:text-xs"
          >
            {bargainLoading ? (
              <PurgatorySpinner size={14} />
            ) : locale === 'ru' ? (
              'ВСКРЫТЬ 5'
            ) : (
              'REVEAL 5'
            )}
          </button>
        </div>
      ) : null}

      {/* Fuzzy Typo Confirmation Prompt */}
      {fuzzySuggestions && fuzzySuggestions.length > 0 ? (
        <div
          role="status"
          aria-live="polite"
          className="animate-panel-enter mt-2.5 rounded-xl border-2 border-[#67e8f9]/70 bg-[#67e8f9]/12 p-3"
        >
          <div className="flex items-center gap-2 text-[#67e8f9]">
            <TypoWhisperIcon size={32} className="shrink-0" />
            <span className="font-mono-tech text-[11px] font-bold tracking-[0.08em] uppercase sm:text-xs">
              {copy.didYouMeanTitle}
            </span>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {fuzzySuggestions.map((item) => (
              <button
                key={item.answerId}
                type="button"
                disabled={submitting}
                onClick={() =>
                  onSubmitAnswer(inputValue.trim(), item.answerId, {
                    blitzFastBonus: !timerDisabled && blitzSeconds >= FAST_BONUS_THRESHOLD,
                    blitzUsed: !timerDisabled,
                    responseMs: getResponseMs(),
                  })
                }
                className="tap-target font-mono-tech max-w-full break-words rounded-xl border-2 border-[#140c24] bg-[#67e8f9] px-3.5 py-2 text-left text-sm font-bold text-[#140c24] shadow-[0_3px_0_#140c24] transition-colors hover:bg-[#99f2ff]"
              >
                {copy.confirmBtn}: {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                onClearFuzzy();
                inputRef.current?.focus();
              }}
              className="tap-target font-mono-tech rounded-xl border-2 border-[#140c24] bg-[#241b44] px-3.5 py-2 text-sm text-[#c2b8de] shadow-[0_3px_0_#140c24] transition-colors hover:text-[#fdf8ef]"
            >
              {copy.editBtn}
            </button>
          </div>
        </div>
      ) : null}

      {/* Inline Answer Form */}
      <form onSubmit={handleSubmit} className="mt-2 sm:mt-5">
        {roundIndex === 1 ? (
          <p className="mb-2 flex items-center gap-2 rounded-lg border border-[#fcd34d]/35 bg-[#fcd34d]/10 px-2.5 py-1.5 text-[11px] text-[#fde68a] sm:text-xs">
            <HintSparkIcon size={24} active className="shrink-0" />
            <span>
              {locale === 'ru'
                ? 'Назови редкий, но верный ответ — чем меньше людей назвали его, тем выше в Рай.'
                : 'Name a rare but valid answer — the fewer people picked it, the higher you ascend.'}
            </span>
          </p>
        ) : null}
        <label
          htmlFor={inputId}
          className="font-mono-tech mb-1 block text-[10px] font-semibold tracking-[0.14em] text-[#c2b8de] uppercase sm:mb-2 sm:text-[11px]"
        >
          {copy.inputLabel}
        </label>
        <div className="flex flex-row gap-2 sm:gap-2.5">
          <input
            ref={inputRef}
            id={inputId}
            name="coverAnswer"
            type="text"
            value={inputValue}
            onChange={(e) => {
              setInputValue(e.target.value);
              if (fuzzySuggestions) onClearFuzzy();
            }}
            onKeyDown={handleKeyDown}
            placeholder={copy.inputPlaceholder}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="send"
            aria-describedby={errorMessage ? helpId : undefined}
            aria-invalid={errorMessage ? 'true' : undefined}
            className="dossier-input font-mono-tech min-w-0 flex-1 rounded-xl border-2 border-[#7c66bd]/45 bg-[#160f30]/58 px-3 py-2 text-[#fdf8ef] backdrop-blur-sm placeholder:text-[#c2b8de]/55 focus:border-[#fcd34d] focus:outline-none sm:px-4 sm:py-3"
          />
          <motion.button
            type="submit"
            disabled={submitting || !inputValue.trim()}
            aria-label={submitting ? copy.submittingBtn : copy.submitBtn}
            whileHover={submitting || !inputValue.trim() ? undefined : { y: -1 }}
            whileTap={submitting || !inputValue.trim() ? undefined : { y: 2 }}
            transition={{ type: 'spring', stiffness: 500, damping: 28 }}
            className={`pg-trigger tap-target font-mono-tech inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border-2 border-[#140c24] px-3.5 py-2 text-xs font-extrabold tracking-[0.08em] uppercase shadow-[0_3px_0_#140c24] transition-colors sm:px-5 sm:py-3 sm:text-sm ${
              overdriveArmed
                ? 'bg-[#fcd34d] text-[#140c24] hover:bg-[#fde073] disabled:bg-[#fcd34d]/40'
                : 'bg-[#fdf8ef] text-[#140c24] hover:bg-white disabled:bg-[#fdf8ef]/35'
            } disabled:cursor-not-allowed`}
          >
            {submitting ? (
              <PurgatorySpinner size={22} />
            ) : (
              <SubmitSealIcon size={28} className="shrink-0" />
            )}
            <span className="hidden sm:inline">
              {submitting ? copy.submittingBtn : copy.submitBtn}
            </span>
          </motion.button>
        </div>

        {errorMessage ? (
          <p
            id={helpId}
            role="status"
            aria-live="polite"
            className="mt-2 text-xs font-medium text-[#e13b45] sm:text-sm"
          >
            {errorMessage}
          </p>
        ) : null}
      </form>
    </section>
  );
}
