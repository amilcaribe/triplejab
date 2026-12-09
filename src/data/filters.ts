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
