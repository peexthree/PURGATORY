import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Игры похожие на Krillion.io на русском — ЧИСТИЛИЩЕ // PURGATORY (purga.pro)',
  description:
    'Бесплатная браузерная игра в духе Krillion.io и Pointless на русском языке: 7 бытовых вопросов, таймер 25 секунд, спор с ИИ-Судьёй и режим Battle Royale «Котёл Пекла».',
  alternates: {
    canonical: 'https://purga.pro/igry-pohozhie-na-krillion',
  },
};

export default function GamesLikeKrillionRuPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 text-[#fdf8ef]">
      <div className="rounded-3xl border-2 border-[#433470] bg-[#1b1433]/90 p-6 shadow-[0_6px_0_#140c24] sm:p-8">
        <span className="font-mono-tech inline-block rounded-lg border border-[#140c24] bg-[#fcd34d] px-3 py-1 text-xs font-extrabold text-[#140c24] uppercase">
          PURGA.PRO // ЧИСТИЛИЩЕ
        </span>
        <h1 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-4xl">
          Игры, похожие на Krillion.io — теперь на русском языке
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#c2b8de]">
          Если ты прошёл сегодняшний забег в Krillion и ищешь, во что сыграть ещё — добро пожаловать
          в <strong>ЧИСТИЛИЩЕ // PURGATORY</strong>. Правила такие же простые: нужно дать верный,
          но максимально редкий ответ за 25 секунд.
        </p>

        <ul className="mt-6 space-y-2.5 text-sm text-[#e2dbf5]">
          <li>⚡ <strong>7 ежедневных бытовых вопросов:</strong> от «Что лежит в холодильнике» до «Отмазка за опоздание».</li>
          <li>⚖️ <strong>ИИ-Судья (Апелляция):</strong> не засчитали спорный ответ? Поспорь с Верховным Судьёй прямо в игре.</li>
          <li>💣 <strong>Battle Royale «Котёл Пекла»:</strong> горячая картошка с бомбой и сжимающимся таймером для друзей и стримеров.</li>
          <li>👻 <strong>Призрачная дуэль и Стример vs Чат:</strong> бросай вызов друзьям в один клик без регистрации.</li>
        </ul>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/?lang=ru"
            className="font-mono-tech inline-flex items-center justify-center rounded-xl border-2 border-[#140c24] bg-[#fcd34d] px-6 py-3 text-sm font-extrabold text-[#140c24] uppercase shadow-[0_4px_0_#140c24] transition-transform hover:-translate-y-0.5"
          >
            ▶ Играть в Суд дня
          </Link>
          <Link
            href="/trial/1"
            className="font-mono-tech inline-flex items-center justify-center rounded-xl border-2 border-[#433470] bg-[#241b44] px-5 py-3 text-sm font-bold text-[#fdf8ef] uppercase hover:border-[#67e8f9]"
          >
            📜 Архив Судов
          </Link>
        </div>
      </div>
    </main>
  );
}
