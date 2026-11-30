import type { Metadata } from 'next';
import { RedactedGame } from '@/components/RedactedGame';
import type { Locale } from '@/db/types';
import { loadPublicDailyPayload } from '@/lib/daily-loader';

type HomePageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export async function generateMetadata({
  searchParams,
}: HomePageProps): Promise<Metadata> {
  const params = await searchParams;
  const lang = firstParam(params.lang);
  const isRu = lang === 'ru';
  const duelRaw = firstParam(params.duel);
  const caseRaw = firstParam(params.case);
  const challengerRaw = firstParam(params.challenger);
  const roomRaw = firstParam(params.room);

  if (roomRaw && roomRaw.trim().length > 0) {
    const roomCode = roomRaw.trim().toUpperCase().slice(0, 12);
    const caseNumVal = Number(caseRaw);
    const caseStr = String(
      Number.isFinite(caseNumVal) && caseNumVal > 0 ? Math.round(caseNumVal) : 1,
    ).padStart(3, '0');

    const title = isRu
      ? `🚪 Комната #${roomCode} — ЧИСТИЛИЩЕ #${caseStr}`
      : `🚪 Room #${roomCode} — PURGATORY #${caseStr}`;
    const description = isRu
      ? `Приглашение в синхронную комнату на Суд #${caseStr}. Заходи в лобби и соревнуйся с друзьями в реальном времени!`
      : `You are invited to a live Purgatory room for Trial #${caseStr}. Join the lobby and compete together!`;
    const ogParams = new URLSearchParams({
      mode: 'room',
      room: roomCode,
      case: caseStr,
      lang: isRu ? 'ru' : 'en',
    });
    const ogImageUrl = `/api/og?${ogParams.toString()}`;

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        type: 'website',
        images: [{ url: ogImageUrl, width: 1200, height: 630, alt: title }],
      },
      twitter: {
        card: 'summary_large_image',
        title,
        description,
        images: [ogImageUrl],
      },
    };
  }

  const duelNum = duelRaw !== undefined ? Number(duelRaw) : Number.NaN;
  const hasDuel = duelRaw !== undefined && Number.isFinite(duelNum) && duelNum >= 0;

  if (hasDuel) {
    const duelScore = Math.round(duelNum);
    const caseNumVal = Number(caseRaw);
    const caseStr = String(
      Number.isFinite(caseNumVal) && caseNumVal > 0 ? Math.round(caseNumVal) : 1,
    ).padStart(3, '0');
    const challenger = challengerRaw ? challengerRaw.trim().slice(0, 40) : '';

    const title = isRu
      ? challenger
        ? `⚔️ ${challenger} бросает вызов! — ЧИСТИЛИЩЕ #${caseStr}`
        : `⚔️ Вызов на дуэль! — ЧИСТИЛИЩЕ #${caseStr}`
      : challenger
        ? `⚔️ ${challenger} challenges you! — PURGATORY #${caseStr}`
        : `⚔️ Duel Challenge! — PURGATORY #${caseStr}`;

    const description = isRu
      ? `Цель: побить ${duelScore.toLocaleString('ru-RU')} благодати в Суде #${caseStr}. 7 испытаний между Раем и Адом — сможешь ответить реже толпы?`
      : `Target: beat ${duelScore.toLocaleString('en-US')} grace in Trial #${caseStr}. 7 daily trials between Heaven and Hell — can you outthink the crowd?`;

    const ogParams = new URLSearchParams({
      mode: 'duel',
      case: caseStr,
      duel: String(duelScore),
      lang: isRu ? 'ru' : 'en',
    });
    if (challenger) {
      ogParams.set('challenger', challenger);
    }
    const ogImageUrl = `/api/og?${ogParams.toString()}`;

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        type: 'website',
        images: [
          {
            url: ogImageUrl,
            width: 1200,
            height: 630,
            alt: title,
          },
        ],
      },
      twitter: {
        card: 'summary_large_image',
        title,
        description,
        images: [ogImageUrl],
      },
    };
  }

  if (isRu) {
    const title = 'ЧИСТИЛИЩЕ // PURGATORY — Суд дня между Раем и Адом';
    const description =
      '7 ежедневных испытаний между 7-м Небом и Пеклом. Редкие ответы возносят душу, а очевидные ловушки толпы тянут вниз.';
    const ogImageUrl =
      '/api/og?case=001&rank=PHANTOM&score=8950&top=3&threat=12&pattern=G,S,C,G*,S,G,G&lang=ru';

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        type: 'website',
        images: [{ url: ogImageUrl, width: 1200, height: 630, alt: title }],
      },
      twitter: {
        card: 'summary_large_image',
        title,
        description,
        images: [ogImageUrl],
      },
    };
  }

  return {};
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const langParam = firstParam(params.lang);
  const caseParam = Number(firstParam(params.case));
  const initialLocale: Locale = langParam === 'ru' ? 'ru' : 'en';
  const requestedCase =
    Number.isInteger(caseParam) && caseParam > 0 ? caseParam : null;
  const initialDaily = await loadPublicDailyPayload(initialLocale, requestedCase);

  return (
    <RedactedGame
      initialDaily={initialDaily}
      initialLocale={langParam === 'ru' || langParam === 'en' ? initialLocale : undefined}
    />
  );
}
