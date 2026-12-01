import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Games Like Krillion.io — Play PURGATORY Daily & Battle Royale (purga.pro)',
  description:
    'Looking for games like Krillion.io? Play PURGATORY: 7 everyday reverse-trivia rounds under a 25-second timer, an AI High Court Judge to argue with, and Cauldron Battle Royale.',
  alternates: {
    canonical: 'https://purga.pro/games-like-krillion',
  },
};

export default function GamesLikeKrillionEnPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 text-[#fdf8ef]">
      <div className="rounded-3xl border-2 border-[#433470] bg-[#1b1433]/90 p-6 shadow-[0_6px_0_#140c24] sm:p-8">
        <span className="font-mono-tech inline-block rounded-lg border border-[#140c24] bg-[#67e8f9] px-3 py-1 text-xs font-extrabold text-[#140c24] uppercase">
          PURGA.PRO // PURGATORY
        </span>
        <h1 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-4xl">
          Games Like Krillion.io — Outthink the Crowd in 25 Seconds
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#c2b8de]">
          Finished today&apos;s Krillion run and want more? <strong>PURGATORY</strong> takes the
          reverse-trivia formula between Heaven and Hell with everyday prompts, instant 1-click play,
          and unique streamer &amp; party modes.
        </p>

        <ul className="mt-6 space-y-2.5 text-sm text-[#e2dbf5]">
          <li>⚡ <strong>25-Second Everyday Prompts:</strong> Name something in a fridge, something with a lens, or an excuse for being late.</li>
          <li>⚖️ <strong>Argue with the AI Judge:</strong> Think your weird answer should count? Appeal to the High Court live.</li>
          <li>💣 <strong>Hell Cauldron Battle Royale:</strong> Hot-potato elimination mode with a shrinking timer (15s down to 6s).</li>
          <li>👻 <strong>Ghost Duels &amp; Streamer vs Chat:</strong> Challenge friends or your Twitch chat in 1 click, zero signup.</li>
        </ul>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/?lang=en"
            className="font-mono-tech inline-flex items-center justify-center rounded-xl border-2 border-[#140c24] bg-[#fcd34d] px-6 py-3 text-sm font-extrabold text-[#140c24] uppercase shadow-[0_4px_0_#140c24] transition-transform hover:-translate-y-0.5"
          >
            ▶ Play Today&apos;s Trial
          </Link>
          <Link
            href="/trial/1"
            className="font-mono-tech inline-flex items-center justify-center rounded-xl border-2 border-[#433470] bg-[#241b44] px-5 py-3 text-sm font-bold text-[#fdf8ef] uppercase hover:border-[#67e8f9]"
          >
            📜 Trial Archive
          </Link>
        </div>
      </div>
    </main>
  );
}
