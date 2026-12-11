import cache from './feed-cache.json';
import highlightsCache from './highlights.json';
import showsCache from './shows.json';
import type { FeedCache, FeedItem } from './types';
import { detectLang } from './lang';

export const SITE = {
  name: 'TripleJab',
  url: 'https://www.triplejab.com',
  shop: 'https://shop.triplejab.com',
  description:
    'Boxing news, fight breakdowns, video and podcasts from across the sport, plus gear guides for boxers.',
};

/**
 * Google AdSense publisher ID, e.g. 'ca-pub-1234567890123456'.
 * Leave empty until AdSense approves the site; ads and ads.txt switch on automatically once it is set.
 * Ads only load on gear guide pages (original content), never on the news listings.
 */
export const ADSENSE_CLIENT = 'ca-pub-8266307883402730';

export const NAV = [
  { label: 'The Wire', href: '/' },
  { label: 'Articles', href: '/articles' },
  { label: 'Video', href: '/video' },
  { label: 'Highlights', href: '/highlights' },
  { label: 'Shows', href: '/shows' },
  { label: 'Audio', href: '/audio' },
  { label: 'Schedule', href: '/schedule' },
  { label: 'Rankings', href: '/rankings' },
  { label: 'Gear Guides', href: '/gear-guides' },
];

/**
 * Featured original editorial slot ("Featured Breakdown").
 * Optional manual override: set an object to pin a story. Leave null and the homepage lead is picked automatically (see data/featured.ts).
 */
/** Spotify show ID for the podcast player (open.spotify.com/show/<id>). */
export const SPOTIFY_SHOW = '28xNYA1gQpqFVyfrkHoy6T';

export const FEATURED: null | {
  title: string;
  summary: string;
  url: string;
  image?: string;
  label?: string;
  /** ISO time. The pin switches itself off after this and the automatic pick takes over. */
  until?: string;
} = {
  title: 'Tyson Fury vs. Anthony Joshua: Big-fight preview and prediction',
  summary: 'Tyson Fury and Anthony Joshua are no longer the fighters they once were.',
  url: 'https://www.boxingscene.com/articles/tyson-fury-vs-anthony-joshua-big-fight-preview-and-prediction',
  image: 'https://photo2.boxingscene.com/uploads/tyson-fury-and-anthony-joshua-face-off-during-the-official-f2ze8w.jpg',
  label: 'Featured \u00b7 BoxingScene',
  until: '2026-12-11T23:00:00Z',
};

const feed = cache as FeedCache;
export const generatedAt = feed.generatedAt;
// Non-English stories live on their own pages (/es, /fr, ...). Items without a language tag are
// classified by headline, so stray foreign-language stories never reach the English pages.
const langOf = (i: FeedItem): string => {
  if (i.lang) return i.lang;
  if (i.type !== 'article') return 'en';
  const l = detectLang(i.title);
  return l === 'other' ? 'other' : l;
};
export const items: FeedItem[] = feed.items.filter((i) => langOf(i) === 'en');
export const intlByLang: Record<string, FeedItem[]> = {};
for (const i of feed.items) {
  const l = langOf(i);
  if (l === 'en' || l === 'other') continue;
  (intlByLang[l] ??= []).push(i);
}
export const articles = items.filter((i) => i.type === 'article');
export const videos = items.filter((i) => i.type === 'video');
export const audio = items.filter((i) => i.type === 'audio');
export const highlights: FeedItem[] = (highlightsCache as FeedCache).items;
export const shows: FeedItem[] = (showsCache as FeedCache).items;

/** Podcasts, played with Spotify's embedded player (always shows the newest episodes). */
export const SPOTIFY_SHOWS = [
  { name: 'The 3 Knockdown Rule', id: '6maaimE1pTKEvObTnFlPgv' },
  { name: 'Boxing with Mannix and Mora', id: '0gs6u1EGUGHsPFLQBofuCA' },
];
