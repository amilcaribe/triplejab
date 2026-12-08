// The Ring's rankings come from the same JSON feed its own rankings page uses:
//   /api/fighter/division?orgId=<org>   -> list of divisions for one list (Ring, WBC, WBA, IBF, WBO)
//   /api/fighter/ranking?division=<id>  -> that division's ranked fighters
// In each ranking, the first entry is the champion slot ("Vacant" if empty). When
// useChampionAndInterimChampion is true, the second entry is the interim champion.
// The next ten are the ranked fighters.
import type { Division } from '../../src/data/boards.ts';

const BASE = 'https://www.ringmagazine.com';
const ORGS: [string, string, string][] = [
  // [org, label shown on the site, Ring's organisation id]
  ['RING', 'The Ring', '33bP8E0RHEReDkupQW8qEY'],
  ['WBC', 'WBC', '6FakL3F4PWq4KwiydvcFUh'],
  ['WBA', 'WBA', '5pYbMvGULBVxXwVjQcBbrG'],
  ['IBF', 'IBF', '5YhgKV4YVpT4HNw5gbozT3'],
  ['WBO', 'WBO', '5gqSxo4NYvWa52SUFxdwI8'],
];
const DIVISIONS: [string, string][] = [
  ['Heavyweight', 'Over 200 lbs'],
  ['Cruiserweight', 'Up to 200 lbs'],
  ['Light heavyweight', 'Up to 175 lbs'],
  ['Super middleweight', 'Up to 168 lbs'],
  ['Middleweight', 'Up to 160 lbs'],
  ['Junior middleweight', 'Up to 154 lbs'],
  ['Welterweight', 'Up to 147 lbs'],
  ['Junior welterweight', 'Up to 140 lbs'],
  ['Lightweight', 'Up to 135 lbs'],
  ['Junior lightweight', 'Up to 130 lbs'],
  ['Featherweight', 'Up to 126 lbs'],
  ['Junior featherweight', 'Up to 122 lbs'],
  ['Bantamweight', 'Up to 118 lbs'],
  ['Junior bantamweight', 'Up to 115 lbs'],
  ['Flyweight', 'Up to 112 lbs'],
  ['Junior flyweight', 'Up to 108 lbs'],
  ['Strawweight', 'Up to 105 lbs'],
];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
  Accept: 'application/json',
  Referer: `${BASE}/fighters/rankings`,
};

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(BASE + path, { headers: HEADERS, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${path.split('?')[0]}`);
  return (await res.json()) as T;
}

const none = (n?: string) => !n || /^(vacant|not rated)$/i.test(n.trim());
const title = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());

interface ApiDivision { id: string; gender: string; weightClass: { weightClassName: string } }
interface ApiRanking { updatedAt?: string; useChampionAndInterimChampion?: boolean; rankFighters?: { fighter: { name: string } }[] }

export async function fetchRingRankings(): Promise<Division[]> {
  // data[org][lowercase division name] = ranking. Requests run in parallel so a refresh takes seconds.
  const data: Record<string, Record<string, ApiRanking>> = {};
  await Promise.all(
    ORGS.map(async ([org, , id]) => {
      data[org] = {};
      const list = await getJson<ApiDivision[]>(`/api/fighter/division?orgId=${id}`);
      await Promise.all(
        list
          .filter((x) => x.gender === 'male')
          .map(async (d) => {
            try {
              data[org][d.weightClass.weightClassName.toLowerCase()] = await getJson<ApiRanking>(`/api/fighter/ranking?division=${d.id}`);
            } catch {
              // skip this one list; the others still publish
            }
          }),
      );
    }),
  );

  return DIVISIONS.map(([name, weight]) => {
    const holders: { bodies: string[]; name: string }[] = [];
    const addHolder = (who: string, body: string) => {
      const h = holders.find((x) => x.name === who);
      if (h) h.bodies.push(body);
      else holders.push({ bodies: [body], name: who });
    };
    const lists: Division['lists'] = [];
    for (const [org, label] of ORGS.map(([o, l]) => [o, l] as const)) {
      const r = data[org][name.toLowerCase()];
      const names = (r?.rankFighters ?? []).map((x) => x.fighter.name);
      if (!names.length) continue;
      if (!none(names[0])) addHolder(names[0], label);
      let start = 1;
      if (r?.useChampionAndInterimChampion) {
        if (!none(names[1])) addHolder(names[1], `${label} interim`);
        start = 2;
      }
      const fighters = names.slice(start, start + 10).map((n) => (none(n) ? null : n));
      while (fighters.length && fighters[fighters.length - 1] === null) fighters.pop();
      if (!fighters.length) continue;
      const d = r?.updatedAt ? new Date(r.updatedAt) : null;
      lists.push({ body: label, updated: d ? `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}` : '', fighters });
    }
    return { id: name.toLowerCase().replace(/\s+/g, '-'), name: title(name), weight, updated: '', holders, lists };
  }).filter((d) => d.lists.length);
}
