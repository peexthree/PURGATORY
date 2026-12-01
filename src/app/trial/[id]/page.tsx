import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SEED_DAILY_CASES } from '@/db/seed-data';

interface TrialPageProps {
  params: Promise<{ id: string }>;
}

export async function generateStaticParams() {
  return SEED_DAILY_CASES.map((c) => ({ id: String(c.caseNumber) }));
}

export async function generateMetadata({ params }: TrialPageProps): Promise<Metadata> {
  const { id } = await params;
  const num = Number(id);
  const found = SEED_DAILY_CASES.find((c) => c.caseNumber === num);
  if (!found) {
    return { title: 'Trial Not Found — PURGATORY' };
  }
  const pad = String(found.caseNumber).padStart(3, '0');
  return {
    title: `PURGATORY Trial #${pad}: ${found.themeEn} / Суд #${pad} — purga.pro`,
    description: `Play Trial #${pad} (${found.themeEn} / ${found.themeRu}) in PURGATORY — 7 reverse-trivia rounds.`,
  };
}

export default async function TrialArchivePage({ params }: TrialPageProps) {
  const { id } = await params;
  const num = Number(id);
  const dailyCase = SEED_DAILY_CASES.find((c) => c.caseNumber === num);
  if (!dailyCase) {
    notFound();
  }

  const pad = String(dailyCase.caseNumber).padStart(3, '0');

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 text-[#fdf8ef]">
      <div className="rounded-3xl border-2 border-[#433470] bg-[#1b1433]/90 p-6 shadow-[0_6px_0_#140c24] sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono-tech rounded-lg border border-[#140c24] bg-[#67e8f9] px-3 py-1 text-xs font-extrabold text-[#140c24] uppercase">
            ARCHIVE // СУД #{pad}
          </span>
          <Link
            href="/"
            className="font-mono-tech text-xs font-bold text-[#c2b8de] hover:text-[#fcd34d]"
          >
            ← purga.pro
          </Link>
        </div>

        <h1 className="mt-4 text-2xl font-extrabold sm:text-3xl">
          {dailyCase.themeRu} / {dailyCase.themeEn}
        </h1>

        <ol className="mt-6 space-y-2.5">
          {dailyCase.questions.map((q) => (
            <li
              key={q.roundIndex}
              className="rounded-xl border border-[#433470] bg-[#160f30]/80 px-4 py-3 text-sm"
            >
              <div className="font-mono-tech text-[11px] font-bold text-[#fcd34d] uppercase">
                Round {q.roundIndex} · {q.categoryType}
              </div>
              <div className="mt-1 font-bold text-[#fdf8ef]">{q.promptRu}</div>
              <div className="text-xs text-[#c2b8de]">{q.promptEn}</div>
            </li>
          ))}
        </ol>

        <div className="mt-7 flex flex-wrap gap-3">
          <Link
            href={`/?case=${dailyCase.caseNumber}&lang=ru`}
            className="font-mono-tech inline-flex items-center justify-center rounded-xl border-2 border-[#140c24] bg-[#fcd34d] px-5 py-3 text-sm font-extrabold text-[#140c24] uppercase shadow-[0_4px_0_#140c24]"
          >
            ▶ Пройти Суд #{pad} (RU)
          </Link>
          <Link
            href={`/?case=${dailyCase.caseNumber}&lang=en`}
            className="font-mono-tech inline-flex items-center justify-center rounded-xl border-2 border-[#140c24] bg-[#67e8f9] px-5 py-3 text-sm font-extrabold text-[#140c24] uppercase shadow-[0_4px_0_#140c24]"
          >
            ▶ Play Trial #{pad} (EN)
          </Link>
        </div>
      </div>
    </main>
  );
}
