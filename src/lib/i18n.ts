import type { AgentRank, ClearanceTier, Locale, RoundSubmission } from '@/db/types';
import { buildVerdictSummary } from './engine';

export interface UiStrings {
  brandPrimary: string;
  brandSub: string;
  tagline: string;
  dailyBadge: string;
  archiveBadge: string;
  caseLabel: string;
  roundLabel: string;
  stealthLabel: string;
  threatLabel: string;
  chainLabel: string;
  streakLabel: string;
  realmHell: string;
  realmMid: string;
  realmHeaven: string;
  inputLabel: string;
  inputPlaceholder: string;
  submitBtn: string;
  submittingBtn: string;
  interceptBtn: string;
  interceptUsed: string;
  interceptBannerTitle: string;
  interceptDesc: string;
  interceptShortDesc: string;
  overdriveBtn: string;
  overdriveActive: string;
  overdriveUsed: string;
  overdriveHint: string;
  overdriveShortHint: string;
  fuzzyCapWarning: string;
  doubleBonusLabel: string;
  doubleBackfireLabel: string;
  baseScoreLabel: string;
  signalsSuffix: string;
  auditLogTitle: string;
  roundsCountLabel: string;
  categories: Record<string, string>;
  hintToggle: string;
  didYouMeanTitle: string;
  confirmBtn: string;
  editBtn: string;
  yourAnswer: string;
  crowdMatch: string;
  invalidEntry: string;
  pointsEarned: string;
  crowdTrapsTitle: string;
  rarestGemTitle: string;
  nextCheckpoint: string;
  viewFinalDossier: string;
  missionDebrief: string;
  globalStanding: string;
  topPercentPrefix: string;
  maxChain: string;
  copyReport: string;
  copiedReport: string;
  shareImageBtn: string;
  challengeBtn: string;
  challengeCopied: string;
  duelBannerPrefix: string;
  duelWon: string;
  duelLost: string;
  duelTie: string;
  nextResetIn: string;
  practiceCasesBtn: string;
  returnToDaily: string;
  rulesTitle: string;
  statsTitle: string;
  archiveTitle: string;
  closeBtn: string;
  rulesIntro: string;
  rulesBullets: string[];
  tierNames: Record<ClearanceTier, string>;
  tierDescs: Record<ClearanceTier, string>;
  rankNames: Record<AgentRank, string>;
  rankDescs: Record<AgentRank, string>;
  statsLabels: {
    streak: string;
    bestStreak: string;
    casesCleared: string;
    bestStealth: string;
    recentHistory: string;
    noHistory: string;
  };
}

export const UI_COPY: Record<Locale, UiStrings> = {
  en: {
    brandPrimary: 'PURGATORY // 0',
    brandSub: 'SOUL JUDGMENT · HEAVEN OR HELL',
    tagline: '7 mortal trials. Rare answers lift your soul to Heaven; obvious ones drag you to Hell.',
    dailyBadge: 'DAILY TRIAL',
    archiveBadge: 'ARCHIVE',
    caseLabel: 'TRIAL',
    roundLabel: 'TRIAL',
    stealthLabel: 'GRACE',
    threatLabel: 'SIN',
    chainLabel: 'WINGS',
    streakLabel: 'STREAK',
    realmHell: 'INFERNO',
    realmMid: 'PURGATORY',
    realmHeaven: '7TH HEAVEN',
    inputLabel: 'SPEAK YOUR CONFESSION',
    inputPlaceholder: 'Rare, valid answer...',
    submitBtn: 'SEAL FATE',
    submittingBtn: 'WEIGHING...',
    interceptBtn: 'DIVINE SIGHT',
    interceptUsed: 'SIGHT SPENT',
    interceptBannerTitle: 'TOP-3 MORTAL TRAPS REVEALED',
    interceptDesc: '1x/trial · Masks Top-3 crowd temptations',
    interceptShortDesc: 'Top-3 traps',
    overdriveBtn: 'FAITH ×2',
    overdriveActive: 'FAITH PLEDGED ×2',
    overdriveUsed: 'FAITH SPENT',
    overdriveHint: '1x/trial · <10% = 2x grace; >=10% or miss = 0 pts + Sin',
    overdriveShortHint: '<10% = ×2',
    fuzzyCapWarning: 'Typo grace limit reached — final answer weighed.',
    doubleBonusLabel: '2× LEAP OF FAITH',
    doubleBackfireLabel: 'FAITH BROKEN',
    baseScoreLabel: 'Base',
    signalsSuffix: 'souls',
    auditLogTitle: 'BOOK OF 7 TRIALS',
    roundsCountLabel: '7 TRIALS',
    categories: {
      geography: 'GEOGRAPHY',
      science: 'SCIENCE',
      music: 'MUSIC',
      space: 'COSMOS',
      tech: 'ARCANA / TECH',
      economics: 'COIN',
      nature: 'CREATION',
      sports: 'GAMES',
      food: 'FEAST',
      games: 'PASTIME',
      mythology: 'MYTH',
      culture: 'CULTURE',
      brands: 'FORGE',
      visual: 'SPECTRUM',
      material: 'CLOTH',
      everyday: 'MORTAL',
    },
    hintToggle: 'Oracle Hint',
    didYouMeanTitle: 'WHISPER IN THE MIST — DID YOU MEAN:',
    confirmBtn: 'Confirm',
    editBtn: 'Edit answer',
    yourAnswer: 'SOUL CONFESSION',
    crowdMatch: 'MORTAL CROWD',
    invalidEntry: 'FALSEHOOD / FALLEN',
    pointsEarned: 'GRACE GAINED',
    crowdTrapsTitle: 'TOP CROWD TEMPTATIONS',
    rarestGemTitle: 'PUREST RARE SOUL',
    nextCheckpoint: 'NEXT TRIAL',
    viewFinalDossier: 'FACE FINAL JUDGMENT',
    missionDebrief: 'FINAL SOUL VERDICT',
    globalStanding: 'GLOBAL RANK',
    topPercentPrefix: 'TOP',
    maxChain: 'MAX WINGS',
    copyReport: 'COPY JUDGMENT SCROLL',
    copiedReport: 'SCROLL COPIED TO CLIPBOARD',
    shareImageBtn: 'OPEN VERDICT CARD',
    challengeBtn: 'CHALLENGE FRIEND',
    challengeCopied: 'CHALLENGE COPIED',
    duelBannerPrefix: 'DUEL CHALLENGE · BEAT',
    duelWon: 'DUEL WON!',
    duelLost: 'DUEL LOST',
    duelTie: 'DUEL TIED',
    nextResetIn: 'NEXT TRIAL IN',
    practiceCasesBtn: 'TRIAL ARCHIVE',
    returnToDaily: 'RETURN TO DAILY TRIAL',
    rulesTitle: 'LAWS OF PURGATORY',
    statsTitle: 'SOUL LEDGER',
    archiveTitle: 'ARCHIVE OF TRIALS',
    closeBtn: 'Close',
    rulesIntro:
      'Your soul begins in Purgatory between Heaven and Hell. Pass 7 trials by naming valid truths that the mortal crowd overlooks.',
    rulesBullets: [
      'Rarer answers lift you toward 7th Heaven (+Grace up to 1,500). Predictable or wrong answers pull you down into Inferno (+Sin).',
      'WINGS CHAIN: Consecutive answers under 10% crowd frequency build a Grace multiplier (up to 1.35x).',
      'DIVINE SIGHT (1x per trial): Pierces the veil and masks the Top-3 answers the crowd fell for.',
      'LEAP OF FAITH ×2 (1x per trial): Pledge before answering. Under 10% doubles Grace; 10%+ or invalid plunges into Sin.',
      'TYPO MERCY: Close misspellings trigger a confirmation prompt without penalty (max 2 per trial).',
    ],
    tierNames: {
      GHOST: 'SERAPH',
      SHADOW: 'ANGELIC',
      COVERT: 'PILGRIM',
      EXPOSED: 'TEMPTED',
      BURNED: 'DAMNED',
    },
    tierDescs: {
      GHOST: 'Pure Empyrean (<1.5%) · -12% Sin or +150 Purity',
      SHADOW: 'Celestial flight (1.5%–6%) · 0% Sin',
      COVERT: 'Steady ascent (6%–18%) · +6% Sin',
      EXPOSED: 'Crowd temptation (>=18%) · +18% Sin',
      BURNED: 'Falsehood or broken faith · +25% Sin',
    },
    rankNames: {
      PHANTOM: 'ARCHANGEL',
      OPERATIVE: 'ASCENDED',
      SLEEPER: 'WANDERER',
      COMPROMISED: 'SINNER',
      BURN_NOTICE: 'ABYSSAL',
    },
    rankDescs: {
      PHANTOM: 'Ascended to the 7th Heaven. Untouched by mortal predictability.',
      OPERATIVE: 'Entered the Celestial Spheres with pure original thought.',
      SLEEPER: 'Lingering in Purgatory — balanced between light and shadow.',
      COMPROMISED: 'Dragged toward Inferno by too many crowd temptations.',
      BURN_NOTICE: 'Cast into the 7th Circle of Hell. The crowd claimed your soul.',
    },
    statsLabels: {
      streak: 'Daily Streak',
      bestStreak: 'Best Streak',
      casesCleared: 'Trials Judged',
      bestStealth: 'Highest Grace',
      recentHistory: 'Past Verdicts',
      noHistory: 'Complete your first daily trial to record your soul ledger.',
    },
  },
  ru: {
    brandPrimary: 'ЧИСТИЛИЩЕ // 0',
    brandSub: 'ПУТЬ ДУШИ · РАЙ ИЛИ АД',
    tagline: '7 испытаний. Редкие ответы возносят к 7-му Небу; банальные и ошибки тянут в Пекло.',
    dailyBadge: 'СУД ДНЯ',
    archiveBadge: 'АРХИВ',
    caseLabel: 'СУД',
    roundLabel: 'ИСПЫТАНИЕ',
    stealthLabel: 'БЛАГОДАТЬ',
    threatLabel: 'ГРЕХ',
    chainLabel: 'КРЫЛЬЯ',
    streakLabel: 'СТРИК',
    realmHell: 'ПЕКЛО',
    realmMid: 'ЧИСТИЛИЩЕ',
    realmHeaven: '7-Е НЕБО',
    inputLabel: 'НАЗОВИТЕ ИСТИНУ',
    inputPlaceholder: 'Редкий, но точный ответ...',
    submitBtn: 'СКРЕПИТЬ',
    submittingBtn: 'СУД...',
    interceptBtn: 'ОКО ПРОРОКА',
    interceptUsed: 'ОКО ПОТРАЧЕНО',
    interceptBannerTitle: 'ВСКРЫТЫ ТОП-3 СОБЛАЗНА ТОЛПЫ',
    interceptDesc: '1 раз за суд · Маскирует Топ-3 ответа толпы',
    interceptShortDesc: 'Топ-3 толпы',
    overdriveBtn: 'ВЕРА ×2',
    overdriveActive: 'ВЕРА ×2 ВЗВЕДЕНА',
    overdriveUsed: 'ВЕРА ПОТРАЧЕНА',
    overdriveHint: '1 раз за суд · <10% = ×2; ≥10% или промах = 0 и Грех',
    overdriveShortHint: '<10% = ×2',
    fuzzyCapWarning: 'Лимит прощения опечаток исчерпан — ответ учтён.',
    doubleBonusLabel: '×2 ИСПЫТАНИЕ ВЕРОЙ',
    doubleBackfireLabel: 'ВЕРА СЛОМЛЕНА',
    baseScoreLabel: 'База',
    signalsSuffix: 'душ',
    auditLogTitle: 'КНИГА 7 ИСПЫТАНИЙ',
    roundsCountLabel: '7 ИСПЫТАНИЙ',
    categories: {
      geography: 'ЗЕМЛИ',
      science: 'ЗНАНИЕ',
      music: 'МУЗЫКА',
      space: 'КОСМОС',
      tech: 'РЕМЕСЛО',
      economics: 'ЗЛАТО',
      nature: 'ТВАРИ',
      sports: 'ИГРЫ',
      food: 'ЯСТВА',
      games: 'ЗАБАВЫ',
      mythology: 'МИФЫ',
      culture: 'КУЛЬТУРА',
      brands: 'КУЗНЯ',
      visual: 'ОТТЕНКИ',
      material: 'ТКАНИ',
      everyday: 'БЫТ',
    },
    hintToggle: 'Оракул',
    didYouMeanTitle: 'ГОЛОС В ТУМАНЕ — ВЫ ИМЕЛИ В ВИДУ:',
    confirmBtn: 'Подтвердить',
    editBtn: 'Исправить',
    yourAnswer: 'ОТВЕТ ДУШИ',
    crowdMatch: 'ДОЛЯ ТОЛПЫ',
    invalidEntry: 'ЛОЖЬ / ПАДЕНИЕ',
    pointsEarned: 'БЛАГОДАТЬ',
    crowdTrapsTitle: 'ТОП СОБЛАЗНОВ ТОЛПЫ',
    rarestGemTitle: 'ЧИСТЕЙШАЯ НАХОДКА',
    nextCheckpoint: 'СЛЕДУЮЩЕЕ ИСПЫТАНИЕ',
    viewFinalDossier: 'УЗНАТЬ ПРИГОВОР',
    missionDebrief: 'ИТОГОВЫЙ ПРИГОВОР ДУШЕ',
    globalStanding: 'МЕСТО В МИРЕ',
    topPercentPrefix: 'ТОП',
    maxChain: 'МАКС. КРЫЛЬЯ',
    copyReport: 'СКОПИРОВАТЬ СВИТОК',
    copiedReport: 'СВИТОК СКОПИРОВАН',
    shareImageBtn: 'КАРТА ПРИГОВОРА',
    challengeBtn: 'БРОСИТЬ ВЫЗОВ',
    challengeCopied: 'ВЫЗОВ СКОПИРОВАН',
    duelBannerPrefix: 'ВЫЗОВ НА ДУЭЛЬ · ПОБЕДИТЬ',
    duelWon: 'ВЫЗОВ ВЫИГРАН!',
    duelLost: 'ВЫЗОВ ПРОИГРАН',
    duelTie: 'НИЧЬЯ В ДУЭЛИ',
    nextResetIn: 'НОВЫЙ СУД ЧЕРЕЗ',
    practiceCasesBtn: 'АРХИВ СУДОВ',
    returnToDaily: 'К СУДУ ДНЯ',
    rulesTitle: 'ЗАКОНЫ ЧИСТИЛИЩА',
    statsTitle: 'КНИГА СУДЕБ',
    archiveTitle: 'АРХИВ ИСПЫТАНИЙ',
    closeBtn: 'Закрыть',
    rulesIntro:
      'Ваша душа стоит посередине между Раем и Адом. Пройдите 7 испытаний, называя точные факты, о которых забыла толпа смертных.',
    rulesBullets: [
      'Чем реже ваш ответ — тем выше душа взлетает к 7-му Небу (+Благодать до 1 500). Банальность и ошибки тянут вниз в Пекло (+Грех).',
      'КРЫЛЬЯ: цепочка ответов реже 10% разгоняет множитель Благодати (до ×1.35).',
      'ОКО ПРОРОКА (1 раз за суд): приоткрывает завесу и маскирует Топ-3 ответа толпы.',
      'ИСПЫТАНИЕ ВЕРОЙ ×2 (1 раз за суд): при редкости <10% удваивает Благодать; при ≥10% или ошибке сгорает в 0 и обрушивает в Грех.',
      'МИЛОСЕРДИЕ К ОПЕЧАТКАМ: при близком слове система переспросит без штрафа (до 2 раз за испытание).',
    ],
    tierNames: {
      GHOST: 'СЕРАФИМ',
      SHADOW: 'АНГЕЛ',
      COVERT: 'ПИЛИГРИМ',
      EXPOSED: 'СОБЛАЗН',
      BURNED: 'НИЗВЕРЖЕН',
    },
    tierDescs: {
      GHOST: 'Чистый Эмпирей (<1.5%) · -12% Греха или +150 Нимб',
      SHADOW: 'Крылатый взлёт (1.5%–6%) · 0% Греха',
      COVERT: 'Верный шаг (6%–18%) · +6% Греха',
      EXPOSED: 'Соблазн толпы (≥18%) · +18% Греха',
      BURNED: 'Ложь или крах веры · +25% Греха',
    },
    rankNames: {
      PHANTOM: 'АРХАНГЕЛ',
      OPERATIVE: 'ВОЗНЕСЁННЫЙ',
      SLEEPER: 'СТРАННИК',
      COMPROMISED: 'ГРЕШНИК',
      BURN_NOTICE: 'ПЕКЛО',
    },
    rankDescs: {
      PHANTOM: 'Вы достигли 7-го Неба. Ни один шаблон толпы не удержал вашу душу.',
      OPERATIVE: 'Чистое вознесение в Небесные Сферы силой нестандартной мысли.',
      SLEEPER: 'Душа осталась в Чистилище — между светом и тенью толпы.',
      COMPROMISED: 'Слишком много банальных соблазнов — душу потянуло к вратам Ада.',
      BURN_NOTICE: 'Низвержение в 7-й Круг Пекла. Толпа утянула вас за собой.',
    },
    statsLabels: {
      streak: 'Дней подряд',
      bestStreak: 'Лучший стрик',
      casesCleared: 'Судов пройдено',
      bestStealth: 'Рекорд благодати',
      recentHistory: 'Последние приговоры',
      noHistory: 'Пройдите первый Суд дня, чтобы открыть Книгу судеб.',
    },
  },
};

const TIER_EMOJI: Record<ClearanceTier, string> = {
  GHOST: '🪽',
  SHADOW: '✨',
  COVERT: '🕯️',
  EXPOSED: '⚠️',
  BURNED: '🔥',
};

const RANK_EMOJI: Record<AgentRank, string> = {
  PHANTOM: '👑',
  OPERATIVE: '🕊️',
  SLEEPER: '⚖️',
  COMPROMISED: '⛓️',
  BURN_NOTICE: '🔥',
};

export function formatShareText(params: {
  locale: Locale;
  caseNumber: number;
  totalStealth: number;
  threatLevel: number;
  percentile: number;
  rank: AgentRank;
  submissions: RoundSubmission[];
  originUrl?: string;
  blitzCompleted?: boolean;
  bargainUsed?: boolean;
}): string {
  const {
    locale,
    caseNumber,
    totalStealth,
    threatLevel,
    percentile,
    rank,
    submissions,
    originUrl,
    blitzCompleted = false,
    bargainUsed = false,
  } = params;
  const caseStr = String(caseNumber).padStart(3, '0');
  const verdict = buildVerdictSummary({
    submissions,
    totalGrace: totalStealth,
    threatLevel,
    locale,
  });
  const pips = verdict.emojiTrail;

  if (locale === 'ru') {
    const rankLabel = UI_COPY.ru.rankNames[rank];
    const memeStamp =
      rank === 'PHANTOM'
        ? '👑 СВЯТОЙ 0.1% // 7-Е НЕБО'
        : rank === 'BURN_NOTICE' || threatLevel >= 100
          ? '🔥 УЕХАЛ В КОТЁЛ'
          : '';
    const hookLine = verdict.rarestPctStr
      ? `💎 ${verdict.rarestPctStr} — почти никто не назвал`
      : '';
    const extraTags = [
      blitzCompleted ? '⚡ БЛИЦ' : '',
      bargainUsed ? '😈 Сделка с Бесом' : '',
    ]
      .filter(Boolean)
      .join(' · ');

    return [
      `${RANK_EMOJI[rank]} ЧИСТИЛИЩЕ // СУД #${caseStr}${blitzCompleted ? ' ⚡ БЛИЦ' : ''}`,
      memeStamp || `ПРИГОВОР: ${rankLabel} · ТОП ${percentile}%`,
      `БЛАГОДАТЬ: ${totalStealth.toLocaleString('ru-RU')} · ГРЕХ: ${threatLevel}%`,
      pips,
      hookLine,
      `📜 ${verdict.dramaLine}`,
      extraTags && !blitzCompleted ? extraTags : bargainUsed ? '😈 Сделка с Бесом' : '',
      originUrl ?? 'https://purga.pro',
    ]
      .filter(Boolean)
      .join('\n');
  }

  const rankLabel = UI_COPY.en.rankNames[rank];
  const memeStampEn =
    rank === 'PHANTOM'
      ? '👑 SAINT 0.1% // 7TH HEAVEN'
      : rank === 'BURN_NOTICE' || threatLevel >= 100
        ? '🔥 SENT TO THE CAULDRON'
        : '';
  const hookLine = verdict.rarestPctStr
    ? `💎 ${verdict.rarestPctStr} — almost no one named it`
    : '';
  return [
    `${RANK_EMOJI[rank]} PURGATORY // TRIAL #${caseStr}${blitzCompleted ? ' ⚡ BLITZ' : ''}`,
    memeStampEn || `VERDICT: ${rankLabel} · TOP ${percentile}%`,
    `GRACE: ${totalStealth.toLocaleString('en-US')} · SIN: ${threatLevel}%`,
    pips,
    hookLine,
    `📜 ${verdict.dramaLine}`,
    bargainUsed ? "😈 Devil's Bargain" : '',
    originUrl ?? 'https://purga.pro',
  ]
    .filter(Boolean)
    .join('\n');
}

export function formatChallengeText(params: {
  locale: Locale;
  caseNumber: number;
  totalStealth: number;
  percentile: number;
  heavenLevel?: number;
  challengerName?: string | null;
  challengeUrl: string;
}): string {
  const {
    locale,
    caseNumber,
    totalStealth,
    percentile,
    heavenLevel = 4,
    challengerName,
    challengeUrl,
  } = params;
  const caseStr = String(caseNumber).padStart(3, '0');
  const who = challengerName?.trim();

  if (locale === 'ru') {
    return [
      `👻 ПРИЗРАЧНАЯ ДУЭЛЬ В «ЧИСТИЛИЩЕ» // СУД #${caseStr}`,
      who
        ? `${who} дошёл до ${heavenLevel}-го Неба (${totalStealth.toLocaleString('ru-RU')} благодати · Топ ${percentile}%). Сможешь не сгореть на тех же вопросах?`
        : `Душа дошла до ${heavenLevel}-го Неба (${totalStealth.toLocaleString('ru-RU')} благодати). Сможешь не сгореть?`,
      challengeUrl,
    ].join('\n');
  }

  return [
    `👻 GHOST DUEL IN PURGATORY // TRIAL #${caseStr}`,
    who
      ? `${who} reached ${heavenLevel}th Heaven (${totalStealth.toLocaleString('en-US')} grace · Top ${percentile}%). Can you survive the same trials?`
      : `A soul reached ${heavenLevel}th Heaven (${totalStealth.toLocaleString('en-US')} grace). Can you beat it?`,
    challengeUrl,
  ].join('\n');
}
