import type { Locale } from '@/db/types';

export type QuipSpeaker = 'angel' | 'devil';

export type QuipEvent =
  | 'overdrive_armed'
  | 'top1_trap'
  | 'seraph'
  | 'fuzzy'
  | 'burned'
  | 'bargain'
  | 'blitz_fast';

export interface MascotQuip {
  speaker: QuipSpeaker;
  text: string;
}

export type MascotQuipPool = Partial<Record<QuipEvent, { ru: string[]; en: string[] }>>;

export const QUIP_EVENTS: QuipEvent[] = [
  'overdrive_armed',
  'top1_trap',
  'seraph',
  'fuzzy',
  'burned',
  'bargain',
  'blitz_fast',
];

const QUIP_SPEAKER: Record<QuipEvent, QuipSpeaker> = {
  overdrive_armed: 'devil',
  top1_trap: 'devil',
  seraph: 'angel',
  fuzzy: 'angel',
  burned: 'devil',
  bargain: 'devil',
  blitz_fast: 'angel',
};

const BUILTIN_QUIPS: Record<QuipEvent, { ru: string[]; en: string[] }> = {
  overdrive_armed: {
    ru: [
      'Давай-давай, котёл уже кипит...',
      'Ставка удвоена! Или триумф, или пепел.',
      'Смело. Надеюсь, ты уверен в этом слове.',
      'Ого, пошла жара! Посмотрим, кто кого.',
      'Вера ×2 заряжена — не подведи меня!',
    ],
    en: [
      'Go on, the cauldron is boiling...',
      'Double stakes! Pure glory or pure ash.',
      'Bold move. Hope you trust that word.',
      'Turning up the heat! Let us see what you have.',
      'Faith ×2 armed — do not let me down!',
    ],
  },
  top1_trap: {
    ru: [
      'Классика! Так же ответили ещё сотни.',
      'Толпа аплодирует — ты угодил прямо в сеть!',
      'Самый очевидный выбор. Именно этого мы и ждали!',
      'О да, стадный инстинкт сработал безупречно.',
      'Первое место в топе банальности. Вкуснятина!',
    ],
    en: [
      'Classic! Hundreds fell into that trap.',
      'The crowd cheers — you walked straight into the net!',
      'Most obvious pick possible. Just what we wanted!',
      'Ah yes, herd instinct working at full power.',
      'Number one in banality. Delicious!',
    ],
  },
  seraph: {
    ru: [
      'Даже я про это забыл. 7-е Небо!',
      'Чистое озарение! Толпа туда даже не смотрела.',
      'Редчайший выбор — ангелы записывают в свиток.',
      'Тонко, точно и почти никто не догадался!',
      'Вот это полёт мысли. Благодать льётся рекой!',
    ],
    en: [
      'Even I forgot that. Pure 7th Heaven!',
      'Pure insight! The crowd never even looked there.',
      'A rare gem — the angels are taking notes.',
      'Sharp, precise, and almost nobody thought of it!',
      'What a flight of thought. Grace overflows!',
    ],
  },
  fuzzy: {
    ru: [
      'Прощу дрожащие пальцы. Это слово?',
      'Опечатка? Не страшно, уточним перед приговором.',
      'Вижу, куда ты целился. Подтверждаешь?',
      'Рука дрогнула на клавиатуре — даю шанс поправить.',
      'Похоже на правду, но назови точно.',
    ],
    en: [
      'Forgiving trembling fingers. This one?',
      'Typo? No worries, let us confirm before judgment.',
      'I see what you aimed for. Lock it in?',
      'Finger slipped on the keys — giving you a second look.',
      'Close enough to ask: did you mean this?',
    ],
  },
  burned: {
    ru: [
      'Мимо! Запахло жареной душой.',
      'Ни в какие ворота. Грех записан!',
      'Упс... кажется, ты только что подкинул угля в топку.',
      'Толпа в недоумении, а мне — весело!',
      'Промах! Но можешь рискнуть и подать апелляцию.',
    ],
    en: [
      'Missed! Smells like toasted soul.',
      'Nowhere near the mark. Sin recorded!',
      'Oops... looks like you just fed the furnace.',
      'The crowd is confused, and I am entertained!',
      'Whiffed! Though you could try an appeal.',
    ],
  },
  bargain: {
    ru: [
      'Сделка скреплена. Должок за тобой!',
      'Три ловушки вскрыты. Пользуйся с умом!',
      'Знание стоит греха... но сегодня оно твоё.',
      'Шёпот из бездны: вот чего точно стоит избегать.',
      'Подсказка куплена. Посмотрим, спасёт ли она тебя.',
    ],
    en: [
      'Deal sealed. You owe me one!',
      'Three traps exposed. Use the sight wisely!',
      'Knowledge costs sin... yet today it is yours.',
      'Whisper from the abyss: avoid these at all costs.',
      'Insight bought. Let us see if it saves you.',
    ],
  },
  blitz_fast: {
    ru: [
      'Молниеносная истина! +15% Благодати.',
      'Быстрее тени! Небеса ценят решительность.',
      'Секунды не прошло — и прямо в цель!',
      'Скорость света, чистота мысли. +15%!',
      'Блиц-рефлекс сработал идеально!',
    ],
    en: [
      'Lightning truth! +15% Grace.',
      'Faster than a shadow! Heaven rewards decisiveness.',
      'Barely a heartbeat — and straight on target!',
      'Speed of light, clarity of mind. +15%!',
      'Blitz reflex nailed it!',
    ],
  },
};

export function getMascotQuip(
  event: QuipEvent,
  locale: Locale,
  dynamicPool?: MascotQuipPool | null,
  excludeText?: string,
): MascotQuip {
  const speaker = QUIP_SPEAKER[event];
  const dynamicList = dynamicPool?.[event]?.[locale] ?? [];
  const builtinList = BUILTIN_QUIPS[event][locale];
  const combined = Array.from(
    new Set(
      [...dynamicList, ...builtinList]
        .map((line) => line.trim())
        .filter((line) => line.length > 0),
    ),
  );

  const candidates =
    excludeText && combined.length > 1
      ? combined.filter((line) => line !== excludeText)
      : combined;

  const index = Math.floor(Math.random() * candidates.length);
  return {
    speaker,
    text: candidates[index] ?? builtinList[0],
  };
}

export function parseMascotQuipPool(raw: string | null): MascotQuipPool | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const result: MascotQuipPool = {};
    for (const event of QUIP_EVENTS) {
      const entry = parsed[event] as { ru?: unknown; en?: unknown } | undefined;
      if (!entry || typeof entry !== 'object') continue;
      const ru = Array.isArray(entry.ru)
        ? entry.ru.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
        : [];
      const en = Array.isArray(entry.en)
        ? entry.en.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
        : [];
      if (ru.length > 0 || en.length > 0) {
        result[event] = { ru, en };
      }
    }
    return Object.keys(result).length > 0 ? result : null;
  } catch {
    return null;
  }
}

export function mergeMascotQuipPool(
  existing: MascotQuipPool | null,
  incoming: MascotQuipPool,
  maxPerEvent = 16,
): MascotQuipPool {
  const merged: MascotQuipPool = {};
  for (const event of QUIP_EVENTS) {
    const prevRu = existing?.[event]?.ru ?? [];
    const prevEn = existing?.[event]?.en ?? [];
    const nextRu = incoming[event]?.ru ?? [];
    const nextEn = incoming[event]?.en ?? [];

    const ru = Array.from(new Set([...nextRu, ...prevRu].map((s) => s.trim()).filter(Boolean))).slice(
      0,
      maxPerEvent,
    );
    const en = Array.from(new Set([...nextEn, ...prevEn].map((s) => s.trim()).filter(Boolean))).slice(
      0,
      maxPerEvent,
    );

    if (ru.length > 0 || en.length > 0) {
      merged[event] = { ru, en };
    }
  }
  return merged;
}
