// Pure HTML parsers for the BoxingScene rankings page and the ESPN boxing schedule.
// No network access here so the logic can be tested on its own.
import { decodeHTML } from 'entities';
import type { Division, FightCard, Bout } from '../../src/data/boards.ts';

const text = (html: string): string =>
  decodeHTML(html.replace(/<!--.*?-->/g, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

const first = (s: string, re: RegExp): string => (s.match(re)?.[1] ? text(s.match(re)![1]) : '');

/** BoxingScene: one <article class="rk4-div"> per division, with holders and per-body top-15 lists. */
export function parseRankings(html: string): { updated: string; divisions: Division[] } {
  const head = html.split('<article class="rk4-div"')[0];
  const updated = text(head).match(/Updated\s+([A-Z][a-z]+ \d{1,2}, \d{4})/)?.[1] ?? '';
  const chunks = html.split('<article class="rk4-div"').slice(1);
  const divisions: Division[] = chunks.map((chunk) => {
    const id = chunk.match(/id="([^"]+)"/)?.[1] ?? '';
    const header = chunk.slice(0, chunk.indexOf('</header>'));
    const name = first(header, /<h2[^>]*>([\s\S]*?)<\/h2>/);
    const weight = first(header, /<span class="rk4-wt">([\s\S]*?)<\/span>/);
    const upd = first(header, /<span class="rk4-d">([\s\S]*?)<\/span>/).replace(/^Updated\s*/i, '');

    const holdersHtml = chunk.slice(chunk.indexOf('</header>'), chunk.indexOf('class="rk4-lists"') > 0 ? chunk.indexOf('class="rk4-lists"') : undefined);
    const holders = holdersHtml
      .split('<div class="rk4-card"')
      .slice(1)
      .map((c) => ({
        bodies: [...c.matchAll(/<span class="rk4-fl">([\s\S]*?)<\/span>/g)].map((m) => text(m[1])),
        name: first(c, /<strong[^>]*>([\s\S]*?)<\/strong>/),
      }))
      .filter((h) => h.name);

    const lists = chunk
      .split('<section class="rk4-list"')
      .slice(1)
      .map((s) => {
        const h3 = s.match(/<h3[^>]*>([\s\S]*?)<\/h3>/)?.[1] ?? '';
        const body = text(h3.replace(/<span[\s\S]*$/, ''));
        const date = first(h3, /<span[^>]*>([\s\S]*?)<\/span>/).replace(/^list:\s*/i, '');
        const ol = s.match(/<ol[^>]*>([\s\S]*?)<\/ol>/)?.[1] ?? '';
        const fighters = [...ol.matchAll(/<li([^>]*)>([\s\S]*?)<\/li>/g)].map((m) =>
          /rk4-nr/.test(m[1]) ? null : text(m[2]),
        );
        return { body, updated: date, fighters };
      })
      .filter((l) => l.body && l.fighters.length);

    return { id, name, weight, updated: upd, holders, lists };
  });
  return { updated, divisions: divisions.filter((d) => d.name && d.lists.length) };
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** ESPN schedule: "Full schedule" has month <h2>s, one <h3> per card ("Dec. 5: City (TV)") and a <li> per bout. */
export function parseSchedule(html: string, now = new Date()): FightCard[] {
  const start = html.search(/Full schedule:?\s*<\/h2>/i);
  const body = start >= 0 ? html.slice(start) : html;
  const events: FightCard[] = [];
  let current: FightCard | null = null;

  for (const m of body.matchAll(/<(h2|h3|li)\b[^>]*>([\s\S]*?)<\/\1>/g)) {
    const tag = m[1];
    const t = text(m[2]);
    if (tag === 'h3') {
      const dm = t.match(/^([A-Za-z]+)\.?\s+(\d{1,2})\s*:\s*(.*)$/);
      const mi = dm ? MONTHS.indexOf(dm[1].slice(0, 3).toLowerCase()) : -1;
      if (!dm || mi < 0) {
        current = null;
        continue;
      }
      // The page omits the year. Treat dates more than ~2 months in the past as next year.
      let year = now.getUTCFullYear();
      const candidate = Date.UTC(year, mi, Number(dm[2]));
      if (candidate < now.getTime() - 60 * 864e5) year += 1;
      const venueNet = dm[3].match(/^(.*?)\s*\(([^)]*)\)\s*$/);
      current = {
        date: `${year}-${String(mi + 1).padStart(2, '0')}-${String(Number(dm[2])).padStart(2, '0')}`,
        venue: (venueNet ? venueNet[1] : dm[3]).trim(),
        network: venueNet ? venueNet[2].trim() : '',
        bouts: [],
      };
      events.push(current);
    } else if (tag === 'h2') {
      if (!/^(January|February|March|April|May|June|July|August|September|October|November|December)$/i.test(t)) current = null;
    } else if (tag === 'li' && current) {
      const bout = parseBout(t);
      if (bout) current.bouts.push(bout);
    }
  }
  return events.filter((e) => e.bouts.length);
}

function parseBout(raw: string): Bout | null {
  const title = /^Title fight:/i.test(raw);
  const s = raw.replace(/^Title fight:\s*/i, '');
  const m = s.match(/^(.+?) vs\.? (.+?),\s*((?:\d+ rounds?)|(?:rounds TBA))(?:,\s*(.*))?$/i);
  if (!m) return null;
  return { a: m[1].trim(), b: m[2].trim(), rounds: m[3].trim(), detail: (m[4] ?? '').trim(), title };
}
