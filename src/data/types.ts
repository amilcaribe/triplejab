export type FeedType = 'article' | 'video' | 'audio';

export interface FeedItem {
  id: string;
  type: FeedType;
  title: string;
  summary: string;
  url: string;
  source: string;
  tag: string;
  publishedAt: string; // ISO
  videoId?: string;
  thumbnail?: string;
  image?: string;
  audioUrl?: string;
  duration?: string;
  lang?: string; // set for non-English stories (es, fr, ru, jp, pt, de)
  feed?: string; // name of the feed it came from (non-English items only)
}

export interface FeedCache {
  generatedAt: string;
  items: FeedItem[];
}

export const TAGS = ['All', 'Fight News', 'Technical', 'International', 'Training'] as const;
