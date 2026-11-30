import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Terms of Use — PURGATORY // ЧИСТИЛИЩЕ',
  description: 'Terms of Use for PURGATORY daily word trial game.',
};

const CONTACT_EMAIL =
  process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? 'support@purga.pro';

export default function TermsPage() {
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
            <Link href="/privacy" className="text-[#c2b8de] hover:text-[#fdf8ef]">
              Privacy
            </Link>
          </nav>
        </header>

        <main className="cel-card space-y-5 rounded-2xl p-6 text-sm leading-relaxed text-[#e6dff5]">
          <h1 className="font-mono-tech text-xl font-extrabold tracking-[0.06em] text-[#fdf8ef] uppercase">
            Terms of Use
          </h1>
          <p className="text-xs text-[#c2b8de]">Last updated: November 29, 2026</p>

          <section className="space-y-2">
            <h2 className="font-mono-tech text-sm font-bold text-[#fcd34d] uppercase">
              1. Acceptance of Terms
            </h2>
            <p>
              By accessing or playing PURGATORY, you agree to these Terms of Use and
              confirm that you are at least 13 years old (or meet the minimum digital
              consent age in your jurisdiction). The service is provided on an
              &ldquo;as is&rdquo; basis for entertainment purposes.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-mono-tech text-sm font-bold text-[#fcd34d] uppercase">
              2. Fair Play &amp; Conduct
            </h2>
            <p>
              Players must not automate submissions, abuse API endpoints, or submit
              offensive nicknames or bios to public leaderboards and rooms. We reserve
              the right to remove abusive entries or rate-limit automated traffic.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-mono-tech text-sm font-bold text-[#fcd34d] uppercase">
              3. Contact
            </h2>
            <p>
              Questions regarding these terms may be sent to{' '}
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
