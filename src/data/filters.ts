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
