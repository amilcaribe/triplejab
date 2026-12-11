import type { FeedItem } from './types';

/**
 * Automatic lead-story scoring. The homepage lead (and the fetch script, when it decides which
 * stories are worth looking up a picture for) both use this, so nobody has to pick a featured story by hand.
 *
 * Score = freshness (0-40, fades over 48h) + star power (15 per recognised name, up to 3)
 *       + big-fight / analysis wording + a strong picture (+20) - promo, betting and stream-guide filler.
 */
const STAR_PATTERNS = [
  'Fury', 'Joshua', 'Usyk', 'Canelo', 'Alvarez', '\u00c1lvarez', 'Crawford', 'Inoue', 'Haney', 'Beterbiev', 'Bivol',
  'Wilder', 'Dubois', 'Tszyu', 'Charlo', 'Fundora', 'Spence', 'Benavidez', 'Lomachenko', 'Pacquiao', 'Mayweather',
  'Whyte', 'Parker', 'Stevenson', 'Shakur', 'Serrano', 'Wardley', 'Warrington', 'Nakatani', 'Gervonta', 'Tank Davis',
  'Ryan Garcia', 'Jake Paul', 'Mike Tyson', 'Katie Taylor', 'Zhang', 'Hrgovic', 'Makhmudov', 'Bakole',
];
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const STARS = STAR_PATTERNS.map((n) => new RegExp('\\b' + esc(n) + '\\b', 'i'));

const BIG_FIGHT = /\bvs\.?(?=\s)|\bv\b|\bfight\b|\bbout\b|undisputed|heavyweight|\btitle\b|\bchampion/i;
const ANALYSIS = /preview|prediction|breakdown|analysis|takeaways|what we learned|reaction|exclusive|interview/i;
const FILLER = /live results|live updates|live blog|live stream|fight stream|where to watch|how to watch|start time|ppv price|card and ppv/i;
const PROMO = /promo code|bonus bets?|betting|\bodds\b|parlay|sportsbook|fanduel|draftkings|\bbet\b/i;

const HOUR = 36e5;

export function leadScore(item: FeedItem, now: number = Date.now()): number {
  const hours = Math.max(0, (now - Date.parse(item.publishedAt)) / HOUR);
  let score = Math.max(0, 1 - hours / 48) * 40;
  const stars = STARS.filter((r) => r.test(item.title)).length;
  score += Math.min(stars, 3) * 15;
  if (BIG_FIGHT.test(item.title)) score += 6;
  if (ANALYSIS.test(item.title)) score += 10;
  if (FILLER.test(item.title)) score -= 12;
  if (PROMO.test(item.title)) score -= 60;
  if (item.image) score += 20;
  return score;
}

/** Best lead among stories from the last 72 hours (all stories if nothing is that recent). Newest wins ties. */
export function pickLead(list: FeedItem[], now: number = Date.now()): FeedItem | undefined {
  const recent = list.filter((i) => now - Date.parse(i.publishedAt) < 72 * HOUR);
  const pool = recent.length > 0 ? recent : list;
  let best: FeedItem | undefined;
  let bestScore = -Infinity;
  for (const i of pool) {
    const s = leadScore(i, now);
    if (s > bestScore || (s === bestScore && best && i.publishedAt > best.publishedAt)) {
      best = i;
      bestScore = s;
    }
  }
  return best;
}
