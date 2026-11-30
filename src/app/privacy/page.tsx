import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Privacy Policy — PURGATORY // ЧИСТИЛИЩЕ',
  description: 'Privacy Policy for PURGATORY daily word trial game.',
};

const CONTACT_EMAIL =
  process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? 'support@purga.pro';

export default function PrivacyPage() {
  return (
    <div className="min-h-dvh bg-[#160f30] px-4 py-8 text-[#fdf8ef] sm:px-6">
      <div className="mx-auto flex max-w-3xl flex-col gap-6">
        <header className="cel-card flex items-center justify-between rounded-2xl px-4 py-3">
          <Link
            href="/"
            className="font-mono-tech text-sm font-extrabold tracking-[0.08em] text-[#fcd34d] uppercase hover:underline"
          >
            PURGATORY // ЧИСТИЛИЩЕ
          </Link>
          <nav aria-label="Legal navigation" className="flex items-center gap-4 text-xs">
            <Link href="/" className="text-[#c2b8de] hover:text-[#fdf8ef]">
              Play
            </Link>
            <Link href="/terms" className="text-[#c2b8de] hover:text-[#fdf8ef]">
              Terms
            </Link>
          </nav>
        </header>

        <main className="cel-card space-y-5 rounded-2xl p-6 text-sm leading-relaxed text-[#e6dff5]">
          <h1 className="font-mono-tech text-xl font-extrabold tracking-[0.06em] text-[#fdf8ef] uppercase">
            Privacy Policy
          </h1>
          <p className="text-xs text-[#c2b8de]">Last updated: November 29, 2026</p>

          <section className="space-y-2">
            <h2 className="font-mono-tech text-sm font-bold text-[#fcd34d] uppercase">
              1. Data We Collect
            </h2>
            <p>
              PURGATORY stores an anonymous player identifier in your browser&apos;s local
              storage to preserve your daily trial progress, streaks, and nickname. If you
              choose to sign in with Google via Supabase Authentication, we receive your
              public display name, avatar URL, and account identifier solely to sync your
              profile and leaderboard entries.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-mono-tech text-sm font-bold text-[#fcd34d] uppercase">
              2. Gameplay &amp; Telemetry
            </h2>
            <p>
              Submitted word answers are aggregated anonymously to compute crowd
              rarity statistics and leaderboard rankings. When you use the optional
              AI Judge Appeal feature, your submitted answer text is sent to the
              Google Gemini API solely to evaluate the in-game verdict. We do not
              sell personal data or share it with third-party advertisers.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-mono-tech text-sm font-bold text-[#fcd34d] uppercase">
              3. Your Rights &amp; Contact
            </h2>
            <p>
              You may clear your local storage at any time or sign out to disconnect your
              account. For data deletion requests or privacy questions, contact us at{' '}
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="text-[#67e8f9] underline hover:text-[#a7f3d0]"
              >
                {CONTACT_EMAIL}
              </a>
              .
            </p>
          </section>
        </main>

        <footer className="flex flex-wrap items-center justify-between gap-3 px-2 text-xs text-[#c2b8de]">
          <span>PURGATORY // ЧИСТИЛИЩЕ</span>
          <div className="flex items-center gap-4">
            <Link href="/privacy" className="hover:text-[#fdf8ef]">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-[#fdf8ef]">
              Terms of Use
            </Link>
            <a href={`mailto:${CONTACT_EMAIL}`} className="hover:text-[#fdf8ef]">
              Contact
            </a>
          </div>
        </footer>
      </div>
    </div>
  );
}
