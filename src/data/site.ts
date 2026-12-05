import cache from './feed-cache.json';
import highlightsCache from './highlights.json';
import type { FeedCache, FeedItem } from './types';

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
  { label: 'Audio', href: '/audio' },
  { label: 'Schedule', href: '/schedule' },
  { label: 'Rankings', href: '/rankings' },
  { label: 'Gear Guides', href: '/gear-guides' },
];

/**
 * Featured original editorial slot ("Featured Breakdown").
 * Set to an object to pin your own essay above the wire; leave null to lead with the newest headline.
 */
export const FEATURED: null | {
  title: string;
  summary: string;
  url: string;
  image?: string;
  label?: string;
} = null;

const feed = cache as FeedCache;
export const generatedAt = feed.generatedAt;
export const items: FeedItem[] = feed.items;
export const articles = items.filter((i) => i.type === 'article');
export const videos = items.filter((i) => i.type === 'video');
export const audio = items.filter((i) => i.type === 'audio');
export const highlights: FeedItem[] = (highlightsCache as FeedCache).items;
