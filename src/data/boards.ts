// Types and loaders for the Rankings and Schedule pages.
// The JSON files are refreshed by scripts/fetch-boards.ts (runs with the feed refresh in GitHub Actions).
import rankingsJson from './rankings.json';
import scheduleJson from './schedule.json';

export const BODIES = ['The Ring', 'WBC', 'WBA', 'IBF', 'WBO'] as const;
export type Body = (typeof BODIES)[number];

export interface Holder {
  bodies: string[];
  name: string;
}
export interface RankingList {
  body: string;
  updated: string; // e.g. "30 Nov"
  fighters: (string | null)[]; // null = "Not rated"
}
export interface Division {
  id: string;
  name: string;
  weight: string;
  updated: string;
  holders: Holder[];
  lists: RankingList[];
}
export interface RankingsData {
  generatedAt: string;
  updated: string; // e.g. "December 3, 2026"
  divisions: Division[];
}

export interface Bout {
  a: string;
  b: string;
  rounds: string; // "12 rounds" | "rounds TBA"
  detail: string; // weight class, or "for ... titles"
  title: boolean;
}
export interface FightCard {
  date: string; // YYYY-MM-DD
  venue: string;
  network: string;
  bouts: Bout[];
}
export interface ScheduleData {
  generatedAt: string;
  events: FightCard[];
}

export const rankings = rankingsJson as RankingsData;
export const schedule = scheduleJson as ScheduleData;

export const RANKINGS_SOURCE = 'https://www.ringmagazine.com/fighters/rankings';
export const SCHEDULE_SOURCE = 'https://www.espn.com/boxing/story/_/id/12508267/boxing-schedule';
