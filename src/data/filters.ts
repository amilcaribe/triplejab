// Keyword filter for general-sports feeds that sometimes include non-boxing stories.
// An article is dropped if its title contains an EXCLUDE keyword,
// unless it also contains an ALWAYS_KEEP keyword. Edit freely.

export const EXCLUDE_KEYWORDS = [
  'UFC', 'MMA', 'Bellator', 'PFL', 'darts', 'Littler', 'Premier League',
  'F1', 'snooker', 'NFL', 'NBA', 'cricket', 'rugby',
];

export const ALWAYS_KEEP_KEYWORDS = [
  'boxing', 'boxer', 'bout', 'title fight', 'undisputed', 'WBC', 'WBA', 'IBF', 'WBO',
];

// Hard blocks. Anything matching these in the title or summary is dropped, even if it also
// contains a keep word like "boxing" (so "bare-knuckle boxing" stories never get through).
export const BLOCKED_KEYWORDS = [
  'bare knuckle', 'bare-knuckle', 'bareknuckle', 'bare knuckles', 'BKFC', 'BKB',
  'Jackie Willoughby',
];

// Sources that are never shown (matched against the source name in sources.json).
export const BLOCKED_SOURCES = ['Boxing Social', 'Boxing News 24'];

// ---------------------------------------------------------------------------------------------
// Boxing-only outlets
// General-sports outlets (talkSPORT) cover football, NFL, darts, racing and more, and their Google News
// feed does not stay on boxing. For these outlets an article is shown ONLY if its headline positively
// looks like boxing. The exclude-list above is not enough here, because most off-topic headlines
// ("Chelsea can fix major issue...") contain no excluded word at all.
// Matched case-insensitively against the source name: exact, or followed by a bracket (so "talkSPORT (Google News)" counts too).
// "Boxing Day" is ignored when looking for boxing words.
// ---------------------------------------------------------------------------------------------
export const BOXING_ONLY_SOURCES = ['talkSPORT', 'The Sun'];

// The headline must contain at least one of these (whole words).
export const BOXING_ONLY_REQUIRED_KEYWORDS = [
  // sport vocabulary
  'boxing', 'boxer', 'boxers', 'bout', 'KO', 'TKO', 'knockout', 'knocked out', 'heavyweight', 'cruiserweight',
  'middleweight', 'welterweight', 'sparring', 'ring walk', 'undisputed', 'WBC', 'WBA', 'IBF', 'WBO', 'Ring Magazine',
  'Ali Act',
  // promoters and promotions
  'Matchroom', 'Queensberry', 'Frank Warren', 'Eddie Hearn', 'Hearn', 'Riyadh Season', 'Jake Paul',
  // fighters (surnames that rarely mean anything else in a headline)
  // "Fury" alone is also the everyday word ("Fury as fans face tax"), so it only counts in these forms
  'Tyson Fury', 'Tommy Fury', 'John Fury', 'Paris Fury', 'Gypsy King', 'Fury vs', 'vs Fury', 'Fury v', 'Fury fight', 'AJ',
  'Joshua', 'Usyk', 'Wilder', 'Canelo', 'Itauma', 'Dubois', 'Bakole', 'Benavidez', 'Lomachenko',
  'Cacace', 'Crawford', 'Inoue', 'Beterbiev', 'Bivol', 'Whyte', 'Chisora', 'Eubank', 'Haney', 'Tszyu', 'Charlo',
  'Khelif', 'Mayweather', 'Pacquiao', 'Tyson', 'Cordina', 'Huni', 'Atang', 'Teofimo', 'Ryan Garcia',
  'Naseem', 'Lennox Lewis', 'Calzaghe', 'Klitschko', 'Haye', 'Benn', 'Ricky Hatton', 'Mauricio Lara', 'Joe Joyce', 'Nick Ball', 'Callum Smith',
];

// If the headline also contains an EXCLUDE keyword (UFC, darts, NFL...), it must contain one of these
// to survive. A bare "bout" is not enough here: UFC and MMA stories use it too.
export const BOXING_ONLY_STRONG_KEYWORDS = [
  'boxing', 'boxer', 'boxers', 'undisputed', 'WBC', 'WBA', 'IBF', 'WBO',
];

// Index, tag and sitemap pages that Google News sometimes returns instead of articles.
export const BOXING_ONLY_JUNK_TITLES: RegExp[] = [
  /\bPage \d+\b/i,
  /sitemap\.xml/i,
  /\bAll their articles\b/i,
  /\bNews, Record\b/i,
];
