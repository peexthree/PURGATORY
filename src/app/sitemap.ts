import type { MetadataRoute } from 'next';
import { SEED_DAILY_CASES } from '@/db/seed-data';

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : 'https://purga.pro');

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const trialEntries: MetadataRoute.Sitemap = SEED_DAILY_CASES.map((c) => ({
    url: `${siteUrl}/trial/${c.caseNumber}`,
    lastModified: now,
    changeFrequency: 'weekly',
    priority: 0.7,
  }));

  return [
    {
      url: siteUrl,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: `${siteUrl}/igry-pohozhie-na-krillion`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: `${siteUrl}/games-like-krillion`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    ...trialEntries,
    {
      url: `${siteUrl}/privacy`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.3,
    },
    {
      url: `${siteUrl}/terms`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.3,
    },
  ];
}
