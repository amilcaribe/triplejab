/**
 * Refreshes src/data/rankings.json (The Ring) and src/data/schedule.json (ESPN).
 * Each source is independent: if one fails or parses to nothing, its previous JSON is kept.
 * Files are only rewritten when the content actually changed, so unchanged runs don't commit or redeploy.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { parseSchedule } from './lib/parse-boards.ts';
import { fetchRingRankings } from './lib/ring-rankings.ts';

const SCHEDULE_API = 'https://content.core.api.espn.com/v1/sports/news/12508267';
const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
  Accept: 'application/json,text/html;q=0.9',
  'Accept-Language': 'en-US,en;q=0.9',
};

async function get(url: string): Promise<string> {
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(25_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

async function save(path: string, key: string, next: Record<string, unknown>) {
  const prev = existsSync(path) ? JSON.parse(await readFile(path, 'utf8')) : {};
  const strip = (o: Record<string, unknown>) => JSON.stringify({ ...o, generatedAt: '' });
  if (prev.generatedAt && strip(prev) === strip(next)) {
    console.log(`[boards] ${key}: unchanged`);
    return;
  }
  await writeFile(path, JSON.stringify({ ...next, generatedAt: new Date().toISOString() }, null, 1) + '\n');
  console.log(`[boards] ${key}: CHANGED`);
}

async function main() {
  try {
    const divisions = await fetchRingRankings();
    const lists = divisions.reduce((n, d) => n + d.lists.length, 0);
    // 17 divisions x 5 lists = 85 normally. A much lower count means part of the fetch failed; keep the old data.
    if (divisions.length < 15 || lists < 80) throw new Error(`incomplete fetch: ${divisions.length} divisions, ${lists} lists`);
    const updated = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'America/New_York' });
    await save('src/data/rankings.json', 'rankings', { updated, divisions });
  } catch (e) {
    console.warn(`[boards] WARN rankings: ${(e as Error).message}; keeping previous data`);
  }
  try {
    // ESPN builds the article page in the browser, so a plain fetch of the page sees nothing.
    // The same story is served as JSON; its "story" field is the HTML that parseSchedule reads.
    const json = JSON.parse(await get(SCHEDULE_API)) as { headlines?: { story?: string }[] };
    const story = json.headlines?.[0]?.story;
    if (!story) throw new Error('ESPN story missing from API response');
    const events = parseSchedule(story);
    if (events.length < 3) throw new Error(`only ${events.length} cards parsed`);
    await save('src/data/schedule.json', 'schedule', { events });
  } catch (e) {
    console.warn(`[boards] WARN schedule: ${(e as Error).message}; keeping previous data`);
  }
}

main().finally(() => process.exit(0));
