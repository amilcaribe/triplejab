/**
 * Refreshes src/data/rankings.json (The Ring) and src/data/schedule.json (ESPN).
 * Each source is independent: if one fails or parses to nothing, its previous JSON is kept.
 * Files are only rewritten when the content actually changed, so unchanged runs don't commit or redeploy.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { parseSchedule } from './lib/parse-boards.ts';
import { fetchRingRankings } from './lib/ring-rankings.ts';
import { SCHEDULE_SOURCE } from '../src/data/boards.ts';

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml',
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
    if (divisions.length < 10) throw new Error(`only ${divisions.length} divisions fetched`);
    const updated = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'America/New_York' });
    await save('src/data/rankings.json', 'rankings', { updated, divisions });
  } catch (e) {
    console.warn(`[boards] WARN rankings: ${(e as Error).message}; keeping previous data`);
  }
  try {
    const events = parseSchedule(await get(SCHEDULE_SOURCE));
    if (events.length < 3) throw new Error(`only ${events.length} cards parsed`);
    await save('src/data/schedule.json', 'schedule', { events });
  } catch (e) {
    console.warn(`[boards] WARN schedule: ${(e as Error).message}; keeping previous data`);
  }
}

main().finally(() => process.exit(0));
