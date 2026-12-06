import type { Metadata, Viewport } from 'next';
import { JetBrains_Mono, Manrope, Unbounded } from 'next/font/google';
import { connection } from 'next/server';
import './globals.css';
import { MotionProvider } from '@/components/MotionProvider';

// Priority 1: Display / Trial prompts / Verdict titles (Cyrillic + Latin)
const unbounded = Unbounded({
  subsets: ['latin', 'cyrillic'],
  weight: ['600', '700', '800'],
  variable: '--font-display',
  display: 'swap',
});

// Priority 2: Primary UI & body copy (Cyrillic + Latin)
const manrope = Manrope({
  subsets: ['latin', 'cyrillic'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-sans',
  display: 'swap',
});

// Priority 3: Telemetry, timers, PTS counters & dossier codes (Cyrillic + Latin)
const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin', 'cyrillic'],
  weight: ['400', '500', '700', '800'],
  variable: '--font-mono',
  display: 'swap',
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : 'https://purga.pro');

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: 'PURGATORY // ЧИСТИЛИЩЕ — Heaven or Hell Daily Word Trial',
  description:
    '7 daily trials between 7th Heaven and Inferno. Rare answers lift your soul; obvious crowd traps drag you down.',
  icons: {
    icon: [
      { url: '/art/icon.ico', sizes: '32x32' },
      { url: '/art/icon.png', type: 'image/png', sizes: '512x512' },
    ],
    apple: [{ url: '/art/icon.png', sizes: '512x512', type: 'image/png' }],
  },
  openGraph: {
    title: 'PURGATORY // ЧИСТИЛИЩЕ',
    description:
      '7 daily trials between Heaven and Hell. Outthink the mortal crowd.',
    type: 'website',
    images: [
      {
        url: '/art/og.jpg',
        width: 1200,
        height: 630,
        alt: 'PURGATORY // ЧИСТИЛИЩЕ',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'PURGATORY // ЧИСТИЛИЩЕ',
    description:
      '7 daily trials between Heaven and Hell. Outthink the mortal crowd.',
    images: ['/art/og.jpg'],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#1b1433',
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await connection();

  return (
    <html lang="en" className={`${unbounded.variable} ${manrope.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-dvh antialiased selection:bg-[#22e59b]/30 selection:text-[#f2efe9]">
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
