// Language helpers: the per-language pages (/es, /fr, /ru, /jp, /pt, /de) and a simple
// title-based detector that keeps non-English stories out of the English pages.

export type LangCode = 'es' | 'fr' | 'ru' | 'jp' | 'pt' | 'de';

export interface LangInfo {
  code: LangCode;
  html: string; // <html lang> value
  native: string; // name shown in the switcher
  title: string;
  kicker: string;
  intro: string;
  read: string; // "Read on"
  empty: string;
  all: string; // label for the "other languages" switcher
}

export const LANGS: LangInfo[] = [
  { code: 'es', html: 'es', native: 'Español', title: 'Boxeo: noticias', kicker: 'En español',
    intro: 'Las últimas noticias de boxeo de medios en español. Cada historia enlaza con la fuente original.',
    read: 'Leer en', empty: 'Las noticias aparecerán aquí tras la próxima actualización.', all: 'Boxeo en otros idiomas' },
  { code: 'fr', html: 'fr', native: 'Français', title: 'Boxe : actualités', kicker: 'En français',
    intro: 'Les dernières actualités de la boxe issues de médias francophones. Chaque article renvoie à la source d’origine.',
    read: 'Lire sur', empty: 'Les articles apparaîtront ici après la prochaine mise à jour.', all: 'La boxe dans d’autres langues' },
  { code: 'ru', html: 'ru', native: 'Русский', title: 'Бокс: новости', kicker: 'На русском',
    intro: 'Последние новости бокса из русскоязычных СМИ. Каждая статья ведёт на оригинальный источник.',
    read: 'Читать на', empty: 'Новости появятся здесь после следующего обновления.', all: 'Бокс на других языках' },
  { code: 'jp', html: 'ja', native: '日本語', title: 'ボクシングニュース', kicker: '日本語',
    intro: '日本のメディアによる最新のボクシングニュース。各記事は元のサイトにリンクします。',
    read: '続きを読む：', empty: '次回の更新後にニュースが表示されます。', all: '他の言語のボクシングニュース' },
  { code: 'pt', html: 'pt', native: 'Português', title: 'Boxe: notícias', kicker: 'Em português',
    intro: 'As últimas notícias de boxe de veículos de língua portuguesa. Cada matéria leva à fonte original.',
    read: 'Ler em', empty: 'As notícias aparecerão aqui após a próxima atualização.', all: 'Boxe em outros idiomas' },
  { code: 'de', html: 'de', native: 'Deutsch', title: 'Boxen: Nachrichten', kicker: 'Auf Deutsch',
    intro: 'Die neuesten Boxnachrichten aus deutschsprachigen Medien. Jeder Beitrag verlinkt zur Originalquelle.',
    read: 'Weiterlesen bei', empty: 'Die Beiträge erscheinen hier nach dem nächsten Update.', all: 'Boxen in anderen Sprachen' },
];

const WORDS: Record<'es' | 'fr' | 'pt' | 'de', RegExp> = {
  es: /\b(el|del|para|por|con|que|una|sus|su|los|las|la|al|de|y|en|pero|más|tras|ante|como|contra|sobre|entre|será|está|años|pelea|peleas|campeón|nuevo|nueva|antes|después|incluida|incluido|defensa|campamento|entrenamiento|lista|firma|contrato|futuro|depara|celebran|horario|cartelera|dónde)\b/gi,
  fr: /\b(les|des|du|une|pour|dans|avec|qui|mais|après|contre|sera|être|entre|sans|aux|boxeur|combat)\b/gi,
  pt: /\b(não|uma|também|você|são|até|está|após|pelo|pela|dos|das|para|mais|seu|sua|luta|boxe|lutador)\b/gi,
  de: /\b(der|die|das|und|nicht|mit|für|ist|von|auf|den|dem|ein|eine|zum|zur|nach|bei|über|wird)\b/gi,
};

const EN = /\b(the|and|to|of|is|are|was|why|who|what|will|for|with|on|his|her|their|vs|after|before|from|about|not|has|have|says|at|by|as|it|be|that|this)\b/gi;

/** Best guess at a headline's language: 'en' unless it clearly looks like something else. */
export function detectLang(title: string): 'en' | 'es' | 'fr' | 'pt' | 'de' | 'other' {
  if (/[぀-ヿ㐀-鿿Ѐ-ӿ]/.test(title)) return 'other';
  // Plainly English headlines win outright (some English titles use ¿ ¡ or names like De La Hoya).
  if ((title.match(EN) ?? []).length >= 2) return 'en';
  let best: 'es' | 'fr' | 'pt' | 'de' | null = null;
  let bestScore = 0;
  for (const k of Object.keys(WORDS) as (keyof typeof WORDS)[]) {
    let s = (title.match(WORDS[k]) ?? []).length;
    if (k === 'es') s += (/[¿¡]/.test(title) ? 1 : 0) + (/ñ/i.test(title) ? 0.5 : 0);
    if (s > bestScore) { bestScore = s; best = k; }
  }
  return best && bestScore >= 2 ? best : 'en';
}
