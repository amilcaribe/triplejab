/**
 * Fetches every feed in src/data/sources.json and writes src/data/feed-cache.json.
 * - Browser User-Agent, 10s timeout per feed, all feeds in parallel.
 * - A failing feed only logs a warning; its items from the previous cache are kept.
 * - 20 newest items per feed, HTML stripped + entities decoded, non-boxing filter,
 *   videos de-duplicated by YouTube ID, articles/audio by URL then title.
 * - Everything merged and sorted newest first.
 */
import Parser from 'rss-parser';
import { decodeHTML } from 'entities';
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { EXCLUDE_KEYWORDS, ALWAYS_KEEP_KEYWORDS, BLOCKED_KEYWORDS, BLOCKED_SOURCES } from '../src/data/filters.ts';
import type { FeedItem, FeedCache, FeedType } from '../src/data/types.ts';
import { detectLang } from '../src/data/lang.ts';

const SOURCES = new URL('../src/data/sources.json', import.meta.url);
const CACHE = new URL('../src/data/feed-cache.json', import.meta.url);
const HIGHLIGHTS = new URL('../src/data/highlights.json', import.meta.url);
const HIGHLIGHTS_MAX = 60;
const PER_FEED = 20;
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

type Source = { name: string; url: string; tag: string; lang?: string };
type Sources = { articles: Source[]; videos: Source[]; highlights?: Source[]; podcasts: Source[]; intl?: Record<string, Source[]> };

type RawItem = Record<string, any>;
const parser: Parser<Record<string, unknown>, RawItem> = new Parser({
  timeout: 10_000,
  headers: { 'User-Agent': UA, Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*' },
  customFields: {
    item: [
      ['yt:videoId', 'videoId'],
      ['media:group', 'mediaGroup'],
      ['media:thumbnail', 'mediaThumbnail'],
      ['media:content', 'mediaContent'],
      ['itunes:duration', 'itunesDuration'],
      ['itunes:image', 'itunesImage'],
    ],
  },
});

const clean = (s: unknown): string =>
  decodeHTML(String(s ?? '').replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();

const summarize = (s: string): string => {
  if (!s) return '';
  const first = s.match(/^(.{20,}?[.!?。])(\s|$)/)?.[1] ?? s;
  return first.length > 160 ? first.slice(0, 157).trimEnd() + '…' : first;
};

const normUrl = (u: string): string => {
  try {
    const x = new URL(u);
    x.search = '';
    x.hash = '';
    return (x.host + x.pathname).replace(/\/+$/, '').toLowerCase();
  } catch {
    return u.toLowerCase();
  }
};

const words = (list: string[]) => list.map((k) => new RegExp(`\\b${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i'));
const EXCLUDE = words(EXCLUDE_KEYWORDS);
const KEEP = words(ALWAYS_KEEP_KEYWORDS);
const BLOCKED = words(BLOCKED_KEYWORDS);
const isBlocked = (i: { title: string; summary?: string }) => BLOCKED.some((r) => r.test(i.title) || r.test(i.summary ?? ''));
const isBoxing = (title: string) => !EXCLUDE.some((r) => r.test(title)) || KEEP.some((r) => r.test(title));

const pickImage = (it: RawItem): string | undefined => {
  const mg = it.mediaGroup;
  const fromGroup = mg?.['media:thumbnail']?.[0]?.$?.url;
  return (
    fromGroup ||
    it.mediaThumbnail?.$?.url ||
    it.mediaContent?.$?.url ||
    it.itunesImage?.$?.href ||
    (/\.(jpe?g|png|webp)(\?|$)/i.test(it.enclosure?.url ?? '') ? it.enclosure.url : undefined)
  );
};

function normalize(raw: RawItem, src: Source, type: FeedType): FeedItem | null {
  const title = clean(raw.title);
  const url = String(raw.link ?? '');
  const date = new Date(raw.isoDate ?? raw.pubDate ?? '');
  if (!title || !url || isNaN(date.getTime())) return null;

  // Google News headlines end with " - Outlet"; show the outlet as the source and drop the duplicate summary.
  const isGoogle = /news\.google\./.test(src.url);
  const gm = isGoogle ? title.match(/^(.*\S)\s+-\s+([^-]{2,60})$/) : null;
  const base = {
    title: gm ? gm[1] : title,
    url,
    source: gm ? gm[2].trim() : src.name,
    tag: src.tag,
    publishedAt: date.toISOString(),
    ...(src.lang ? { lang: src.lang, feed: src.name } : {}),
  };

  if (type === 'video') {
    const videoId: string | undefined = raw.videoId || url.match(/[?&]v=([\w-]{11})/)?.[1];
    if (!videoId) return null;
    const desc = clean(raw.mediaGroup?.['media:description']?.[0] ?? raw.contentSnippet);
    return {
      ...base,
      id: `yt:${videoId}`,
      type,
      summary: summarize(desc),
      videoId,
      thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    };
  }

  if (type === 'audio') {
    // Podcast hosted on YouTube (playlist feed): no audio file, play the episode in an embedded player.
    const ytId: string | undefined = raw.videoId || url.match(/[?&]v=([\w-]{11})/)?.[1];
    if (ytId && /youtube\.com/.test(src.url)) {
      const desc = clean(raw.mediaGroup?.['media:description']?.[0] ?? raw.contentSnippet);
      return {
        ...base,
        id: `yt:${ytId}`,
        type,
        summary: summarize(desc),
        videoId: ytId,
        thumbnail: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
      };
    }
    const audioUrl: string | undefined = raw.enclosure?.url;
    if (!audioUrl) return null;
    return {
      ...base,
      id: `au:${normUrl(audioUrl)}`,
      type,
      summary: summarize(clean(raw.contentSnippet ?? raw.content ?? raw.summary)),
      audioUrl,
      duration: raw.itunesDuration ? String(raw.itunesDuration) : undefined,
      image: pickImage(raw),
    };
  }

  return {
    ...base,
    id: `ar:${normUrl(url)}`,
    type,
    summary: isGoogle ? '' : summarize(clean(raw.contentSnippet ?? raw.summary ?? raw.content)),
    image: pickImage(raw),
  };
}

async function fetchSource(src: Source, type: FeedType) {
  const feed = await parser.parseURL(src.url);
  const items = (feed.items ?? [])
    .map((r) => normalize(r, src, type))
    .filter((x): x is FeedItem => x !== null)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, PER_FEED);
  let filtered = 0;
  const unblocked = items.filter((i) => !isBlocked(i));
  const kept = type === 'article' ? unblocked.filter((i) => (isBoxing(i.title) ? true : (filtered++, false))) : unblocked;
  return { kept, filtered };
}

/**
 * Highlights: videos from the highlight channels whose title contains "highlight(s)".
 * A channel feed only holds its 15 newest uploads, so matches accumulate in highlights.json
 * (newest first, capped) instead of being replaced each run. A failing feed keeps the old list.
 */
async function refreshHighlights(sources: Source[]) {
  const previous: FeedCache = existsSync(HIGHLIGHTS)
    ? JSON.parse(await readFile(HIGHLIGHTS, 'utf8'))
    : { generatedAt: '', items: [] };
  const results = await Promise.allSettled(allowedSources(sources).map(async (src) => {
    const feed = await parser.parseURL(src.url);
    return (feed.items ?? [])
      .map((r) => normalize(r, src, 'video'))
      .filter((x): x is FeedItem => x !== null && /\bhighlights?\b/i.test(x.title) && !isBlocked(x));
  }));
  const fresh: FeedItem[] = [];
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') fresh.push(...r.value);
    else console.warn(`[highlights] WARN ${sources[i].name}: ${(r.reason as Error)?.message ?? r.reason}`);
  });
  const byId = new Map<string, FeedItem>();
  for (const it of [...fresh, ...previous.items]) if (!byId.has(it.id)) byId.set(it.id, it);
  const merged = [...byId.values()]
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, HIGHLIGHTS_MAX);
  const changed = JSON.stringify(previous.items) !== JSON.stringify(merged);
  if (changed) await writeFile(HIGHLIGHTS, JSON.stringify({ generatedAt: new Date().toISOString(), items: merged }, null, 2) + '\n');
  console.log(`[highlights] ${changed ? 'CHANGED' : 'unchanged'}: ${merged.length} items (${fresh.length} matched this run)`);
}

const allowedSources = <T extends Source>(list: T[]) => {
  const blocked = new Set(BLOCKED_SOURCES.map((n) => n.toLowerCase()));
  return list.filter((s) => !blocked.has(s.name.toLowerCase()));
};

async function main() {
  const sources: Sources = JSON.parse(await readFile(SOURCES, 'utf8'));
  const previous: FeedCache = existsSync(CACHE)
    ? JSON.parse(await readFile(CACHE, 'utf8'))
    : { generatedAt: '', items: [] };

  const blocked = new Set(BLOCKED_SOURCES.map((n) => n.toLowerCase()));
  const allowed = <T extends Source>(list: T[]) => list.filter((s) => !blocked.has(s.name.toLowerCase()));
  const jobs: { src: Source; type: FeedType }[] = [
    ...allowed(sources.articles).map((src) => ({ src, type: 'article' as const })),
    ...allowed(sources.videos).map((src) => ({ src, type: 'video' as const })),
    ...allowed(sources.podcasts).map((src) => ({ src, type: 'audio' as const })),
    ...Object.entries(sources.intl ?? {}).flatMap(([lang, list]) =>
      allowed(list).map((l) => ({ src: { ...l, lang }, type: 'article' as const })),
    ),
  ];

  const results = await Promise.allSettled(jobs.map((j) => fetchSource(j.src, j.type)));

  const all: FeedItem[] = [];
  const summary: string[] = [];
  let failures = 0;

  results.forEach((r, i) => {
    const { src, type } = jobs[i];
    if (r.status === 'fulfilled') {
      all.push(...r.value.kept);
      summary.push(`  ✓ ${src.name}: ${r.value.kept.length}${r.value.filtered ? ` (${r.value.filtered} non-boxing filtered)` : ''}`);
    } else {
      failures++;
      const reason = (r.reason as Error)?.message ?? String(r.reason);
      console.warn(`[feeds] WARN ${src.name}: ${reason}`);
      const kept = previous.items.filter((it) => (src.lang ? it.lang === src.lang && it.feed === src.name : !it.lang && it.source === src.name) && it.type === type);
      all.push(...kept);
      summary.push(`  ✗ ${src.name}: failed, kept ${kept.length} cached`);
    }
  });

  // Language guard: some English feeds mix in other languages (Fightnews posts Spanish stories).
  // Spanish ones move to the /es page; anything else non-English is dropped from the English pages.
  const guarded = all.flatMap((it): FeedItem[] => {
    if (it.type !== 'article' || it.lang) return [it];
    const l = detectLang(it.title);
    return l === 'en' ? [it] : l === 'es' ? [{ ...it, lang: 'es' }] : [];
  });

  // De-duplicate: videos by YouTube ID (first occurrence wins), others by URL then title.
  const seenIds = new Set<string>();
  const seenTitles = new Set<string>();
  const deduped = guarded.filter((it) => {
    if (seenIds.has(it.id)) return false;
    seenIds.add(it.id);
    if (it.type !== 'video') {
      const t = `${it.type}:${it.title.toLowerCase()}`;
      if (seenTitles.has(t)) return false;
      seenTitles.add(t);
    }
    return true;
  });

  deduped.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

  // Only rewrite the cache when the content actually changed. Running every 10 minutes,
  // a fresh timestamp each time would commit (and trigger a site rebuild) on every run.
  const changed = JSON.stringify(previous.items) !== JSON.stringify(deduped);
  if (changed || !previous.generatedAt) {
    const out: FeedCache = { generatedAt: new Date().toISOString(), items: deduped };
    await writeFile(CACHE, JSON.stringify(out, null, 2) + '\n');
  }

  console.log(`[feeds] ${changed ? 'CHANGED' : 'unchanged'}: ${deduped.length} items from ${jobs.length - failures}/${jobs.length} sources`);
  console.log(summary.join('\n'));

  await refreshHighlights(sources.highlights ?? []);
}

main()
  .catch((err) => {
    // Never fail the build because of feeds.
    console.warn('[feeds] WARN unexpected error, keeping existing cache:', err);
  })
  // Exit explicitly: lingering keep-alive sockets can otherwise keep the process (and CI) hanging.
  .finally(() => process.exit(0));
