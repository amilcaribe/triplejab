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
import {
  EXCLUDE_KEYWORDS, ALWAYS_KEEP_KEYWORDS, BLOCKED_KEYWORDS, BLOCKED_SOURCES,
  BOXING_ONLY_SOURCES, BOXING_ONLY_REQUIRED_KEYWORDS, BOXING_ONLY_STRONG_KEYWORDS, BOXING_ONLY_JUNK_TITLES,
} from '../src/data/filters.ts';
import type { FeedItem, FeedCache, FeedType } from '../src/data/types.ts';
import { detectLang } from '../src/data/lang.ts';
import { leadScore } from '../src/data/featured.ts';

const SOURCES = new URL('../src/data/sources.json', import.meta.url);
const CACHE = new URL('../src/data/feed-cache.json', import.meta.url);
const HIGHLIGHTS = new URL('../src/data/highlights.json', import.meta.url);
const HIGHLIGHTS_MAX = 60;
const SHOWS = new URL('../src/data/shows.json', import.meta.url);
const SHOWS_MAX = 200;
const PER_FEED = 20;
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

type Source = { name: string; url: string; tag: string; lang?: string; titleMatch?: string; minMinutes?: number };
type Sources = { articles: Source[]; videos: Source[]; highlights?: Source[]; shows?: Source[]; podcasts: Source[]; intl?: Record<string, Source[]> };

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
// "Boxing Day" is a holiday, not the sport ("Premier League Boxing Day fixtures").
const noBoxingDay = (s: string) => s.replace(/\bboxing day\b/gi, ' ');
const isBoxing = (title: string) => !EXCLUDE.some((r) => r.test(title)) || KEEP.some((r) => r.test(noBoxingDay(title)));

// Boxing-only outlets (talkSPORT): the headline must positively look like boxing, not merely avoid excluded words.
const BOXING_ONLY = BOXING_ONLY_SOURCES.map((n) => n.toLowerCase());
const REQUIRED = words(BOXING_ONLY_REQUIRED_KEYWORDS);
const STRONG = words(BOXING_ONLY_STRONG_KEYWORDS);
const passesBoxingOnly = (i: FeedItem): boolean => {
  if (i.type !== 'article' || i.lang) return true;
  const src = i.source.toLowerCase();
  if (!BOXING_ONLY.some((n) => src === n || src.startsWith(n + ' ('))) return true;
  if (BOXING_ONLY_JUNK_TITLES.some((r) => r.test(i.title))) return false;
  const t = noBoxingDay(i.title);
  if (!REQUIRED.some((r) => r.test(t))) return false;
  if (EXCLUDE.some((r) => r.test(t)) && !STRONG.some((r) => r.test(t))) return false;
  return true;
};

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
  const kept = type === 'article' ? unblocked.filter((i) => (isBoxing(i.title) && passesBoxingOnly(i) ? true : (filtered++, false))) : unblocked;
  return { kept, filtered };
}

/**
 * Accumulating video collections (Highlights, Featured Shows).
 * A channel feed only holds its 15 newest uploads, so matching videos accumulate in a JSON file
 * (newest first, capped) instead of being replaced each run. A failing feed keeps the old list.
 * `match` decides per source which titles qualify.
 */
async function refreshCollection(
  label: string,
  file: URL,
  max: number,
  sources: Source[],
  match: (src: Source, item: FeedItem, seen: Seen) => boolean | null | Promise<boolean | null>,
) {
  const previous: FeedCache & { seen?: Seen } = existsSync(file)
    ? JSON.parse(await readFile(file, 'utf8'))
    : { generatedAt: '', items: [] };
  const seen: Seen = { ...(previous.seen ?? {}) };
  const list = allowedSources(sources);
  const results = await Promise.allSettled(list.map(async (src) => {
    const feed = await parser.parseURL(src.url);
    const cands = (feed.items ?? [])
      .map((r) => normalize(r, src, 'video'))
      .filter((x): x is FeedItem => x !== null && !isBlocked(x));
    const kept: FeedItem[] = [];
    for (const c of cands) if ((await match(src, c, seen)) === true) kept.push(c);
    return kept;
  }));
  const fresh: FeedItem[] = [];
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') fresh.push(...r.value);
    else console.warn(`[${label}] WARN ${list[i].name}: ${(r.reason as Error)?.message ?? r.reason}`);
  });
  // Re-check saved items against the current rules (e.g. a newly added minimum length). Only a definite "no"
  // removes one; if the length can't be looked up right now (null) the item stays.
  const kept: FeedItem[] = [];
  for (const it of previous.items) {
    const src = list.find((l) => l.name === it.source);
    if (!src || !it.videoId || (await match(src, it, seen)) !== false) kept.push(it);
  }
  const byId = new Map<string, FeedItem>();
  for (const it of [...fresh, ...kept]) if (!byId.has(it.id)) byId.set(it.id, it);
  const merged = [...byId.values()]
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, max);
  const changed = JSON.stringify(previous.items) !== JSON.stringify(merged);
  const seenChanged = JSON.stringify(previous.seen ?? {}) !== JSON.stringify(seen);
  if (changed || seenChanged) await writeFile(file, JSON.stringify({ generatedAt: previous.generatedAt || new Date().toISOString(), ...(changed ? { generatedAt: new Date().toISOString() } : {}), items: merged, seen }, null, 2) + '\n');
  console.log(`[${label}] ${changed ? 'CHANGED' : 'unchanged'}: ${merged.length} items (${fresh.length} matched this run)`);
}

type Seen = Record<string, number>; // YouTube video id -> length in seconds (only real, non-zero lengths)

/** Length of a YouTube video in seconds, read from its watch page. null when it can't be determined (retried next run). */
async function videoSeconds(id: string): Promise<number | null> {
  // Preferred: YouTube's official Data API (set YOUTUBE_API_KEY as a GitHub Actions secret).
  const key = process.env.YOUTUBE_API_KEY;
  if (key) {
    try {
      const res = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=contentDetails&id=${id}&key=${key}`, { signal: AbortSignal.timeout(10_000) });
      const j: any = await res.json();
      const iso = j?.items?.[0]?.contentDetails?.duration?.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
      if (iso) {
        const n = Number(iso[1] ?? 0) * 3600 + Number(iso[2] ?? 0) * 60 + Number(iso[3] ?? 0);
        if (n > 0) return n;
      }
      console.warn(`[shows] Data API gave no length for ${id}: HTTP ${res.status} ${j?.error?.message ?? ''}`.trim());
    } catch (e) {
      console.warn(`[shows] Data API lookup ${id} failed: ${(e as Error).message}`);
    }
    return null;
  }
  try {
    const res = await fetch(`https://www.youtube.com/watch?v=${id}`, {
      headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9', Cookie: 'CONSENT=YES+1; SOCS=CAI' },
      signal: AbortSignal.timeout(10_000),
    });
    const html = await res.text();
    if (!html.includes('lengthSeconds')) console.warn(`[shows] length lookup ${id}: HTTP ${res.status}, ${html.length} bytes, ${/consent|captcha|unusual traffic/i.test(html) ? 'consent/bot wall' : 'no length field'}`);
    const secs = html.match(/"lengthSeconds":"(\d+)"/)?.[1];
    if (secs && Number(secs) > 0) return Number(secs);
    const iso = html.match(/itemprop="duration" content="PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?"/);
    if (iso) {
      const n = Number(iso[1] ?? 0) * 3600 + Number(iso[2] ?? 0) * 60 + Number(iso[3] ?? 0);
      if (n > 0) return n;
    }
  } catch (e) {
    console.warn(`[shows] length lookup ${id} failed: ${(e as Error).message}`);
  }
  return null;
}

const refreshHighlights = (sources: Source[]) =>
  refreshCollection('highlights', HIGHLIGHTS, HIGHLIGHTS_MAX, sources, (_s, i) => /\bhighlights?\b/i.test(i.title));

/**
 * Featured Shows. A source with no rules keeps the whole channel. Otherwise a video qualifies if its title
 * matches `titleMatch` (e.g. "Ep.") OR it runs longer than `minMinutes`. Lengths are looked up once per video
 * and remembered in shows.json (`seen`), so each run only checks new uploads.
 */
const refreshShows = (sources: Source[]) =>
  refreshCollection('shows', SHOWS, SHOWS_MAX, sources, async (s, i, seen) => {
    if (!s.titleMatch && !s.minMinutes) return true;
    if (s.titleMatch && new RegExp(s.titleMatch, 'i').test(i.title)) return true;
    if (!s.minMinutes || !i.videoId) return false;
    if (seen[i.videoId] === undefined) {
      const secs = await videoSeconds(i.videoId);
      if (secs === null) return null;
      seen[i.videoId] = secs;
    }
    if (seen[i.videoId] > s.minMinutes * 60) {
      const m = Math.floor(seen[i.videoId] / 60);
      i.duration = `${m}:${String(seen[i.videoId] % 60).padStart(2, '0')}`;
      return true;
    }
    return false;
  });

const allowedSources = <T extends Source>(list: T[]) => {
  const blocked = new Set(BLOCKED_SOURCES.map((n) => n.toLowerCase()));
  return list.filter((s) => !blocked.has(s.name.toLowerCase()));
};

// ---- Lead-story pictures -------------------------------------------------------------------
// Several feeds (BoxingScene, Bad Left Hook, Fightnews) ship no image. For the few stories most likely to
// lead the homepage we read the article page's og:image once and remember it in the cache.
// '' = the page has no usable picture (never retried); undefined = not looked up yet or lookup failed (retried).
const OG_PATTERNS = [
  /<meta[^>]+(?:property|name)=["']og:image(?::secure_url)?["'][^>]*content=["']([^"']+)["']/i,
  /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']og:image["']/i,
  /<meta[^>]+(?:property|name)=["']twitter:image["'][^>]*content=["']([^"']+)["']/i,
];

async function pageImage(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9' }, signal: AbortSignal.timeout(8_000) });
    if (!res.ok) {
      console.warn('[images] ' + url + ': HTTP ' + res.status);
      return null;
    }
    const html = (await res.text()).slice(0, 300_000);
    for (const re of OG_PATTERNS) {
      const m = html.match(re);
      if (!m) continue;
      try {
        const abs = new URL(decodeHTML(m[1]), url).href;
        if (/^https?:/.test(abs) && !/logo|placeholder|default|favicon|sprite/i.test(abs)) return abs;
      } catch {}
    }
    return '';
  } catch (e) {
    console.warn('[images] ' + url + ': ' + (e as Error).message);
    return null;
  }
}

async function attachLeadImages(list: FeedItem[], previous: FeedItem[]) {
  const prev = new Map(previous.map((i) => [i.id, i.image]));
  for (const it of list) {
    if (it.type === 'article' && it.image === undefined && prev.get(it.id) !== undefined) it.image = prev.get(it.id);
  }
  const now = Date.now();
  const todo = list
    .filter((i) => i.type === 'article' && !i.lang && i.image === undefined && !/news\.google\./.test(i.url) && now - Date.parse(i.publishedAt) < 72 * 36e5)
    .sort((a, b) => leadScore(b, now) - leadScore(a, now))
    .slice(0, 6);
  const found = await Promise.all(todo.map(async (it) => [it, await pageImage(it.url)] as const));
  let got = 0;
  for (const [it, img] of found) {
    if (img === null) continue;
    it.image = img;
    if (img) got++;
  }
  if (todo.length) console.log('[images] looked up ' + todo.length + ' stories, found ' + got + ' pictures');
}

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

  // Re-apply the boxing-only rule to everything, including items kept from the old cache when a feed failed
  // (otherwise a failing talkSPORT feed would keep re-adding off-topic stories saved earlier).
  const onTopic = all.filter(passesBoxingOnly);

  // Language guard: some English feeds mix in other languages (Fightnews posts Spanish stories).
  // Spanish ones move to the /es page; anything else non-English is dropped from the English pages.
  const guarded = onTopic.flatMap((it): FeedItem[] => {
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
await attachLeadImages(deduped, previous.items);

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
  await refreshShows(sources.shows ?? []);
}

main()
  .catch((err) => {
    // Never fail the build because of feeds.
    console.warn('[feeds] WARN unexpected error, keeping existing cache:', err);
  })
  // Exit explicitly: lingering keep-alive sockets can otherwise keep the process (and CI) hanging.
  .finally(() => process.exit(0));
