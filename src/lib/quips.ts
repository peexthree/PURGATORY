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

const QUIPS: Record<QuipEvent, { ru: MascotQuip; en: MascotQuip }> = {
  overdrive_armed: {
    ru: { speaker: 'devil', text: 'Давай-давай, котёл уже кипит...' },
    en: { speaker: 'devil', text: 'Go on, the cauldron is boiling...' },
  },
  top1_trap: {
    ru: { speaker: 'devil', text: 'Классика! Так же ответили ещё сотни.' },
    en: { speaker: 'devil', text: 'Classic! Hundreds fell into that trap.' },
  },
  seraph: {
    ru: { speaker: 'angel', text: 'Даже я про это забыл. 7-е Небо!' },
    en: { speaker: 'angel', text: 'Even I forgot that. Pure 7th Heaven!' },
  },
  fuzzy: {
    ru: { speaker: 'angel', text: 'Прощу дрожащие пальцы. Это слово?' },
    en: { speaker: 'angel', text: 'Forgiving trembling fingers. This one?' },
  },
  burned: {
    ru: { speaker: 'devil', text: 'Мимо! Запахло жареной душой.' },
    en: { speaker: 'devil', text: 'Missed! Smells like toasted soul.' },
  },
  bargain: {
    ru: { speaker: 'devil', text: 'Сделка скреплена. Должок за тобой!' },
    en: { speaker: 'devil', text: 'Deal sealed. You owe me one!' },
  },
  blitz_fast: {
    ru: { speaker: 'angel', text: 'Молниеносная истина! +15% Благодати.' },
    en: { speaker: 'angel', text: 'Lightning truth! +15% Grace.' },
  },
};

export function getMascotQuip(event: QuipEvent, locale: Locale): MascotQuip {
  return QUIPS[event][locale];
}
