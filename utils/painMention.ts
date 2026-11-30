type PainTerms = {
  words: readonly string[];
  prefixes?: readonly string[];
  phrases?: readonly string[];
};

export const PAIN_TERMS: Readonly<Record<string, PainTerms>> = {
  en: {
    words: [
      'pain',
      'pains',
      'painful',
      'hurt',
      'hurts',
      'hurting',
      'injury',
      'injuries',
      'injured',
      'sprain',
      'sprained',
      'strained',
      'tendinitis',
      'tendonitis',
      'ache',
      'aches',
      'aching',
      'achy',
    ],
    phrases: ['pulled a muscle', 'pulled my', 'tweaked my', 'twisted my'],
  },
  es: {
    words: [
      'dolor',
      'dolores',
      'duele',
      'duelen',
      'dolía',
      'dolió',
      'lesión',
      'lesion',
      'lesiones',
      'lesionado',
      'lesionada',
      'lesioné',
      'lastimé',
      'lastimado',
      'lastimada',
      'esguince',
      'torcedura',
      'torcí',
    ],
  },
  pt: {
    words: [
      'dor',
      'dores',
      'dói',
      'doi',
      'doem',
      'doeu',
      'doendo',
      'lesão',
      'lesao',
      'lesões',
      'lesionado',
      'lesionada',
      'lesionei',
      'machuquei',
      'machucado',
      'machucada',
      'entorse',
      'torci',
      'distensão',
    ],
  },
  nl: {
    words: [
      'pijn',
      'pijnlijk',
      'pijnlijke',
      'blessure',
      'blessures',
      'geblesseerd',
      'verrekt',
      'verstuikt',
      'verzwikt',
    ],
    phrases: ['doet zeer', 'doen zeer'],
  },
  de: {
    words: [
      'schmerz',
      'schmerzen',
      'schmerzt',
      'schmerzhaft',
      'verletzung',
      'verletzungen',
      'verletzt',
      'zerrung',
      'verstaucht',
      'verstauchung',
      'weh',
      'wehtun',
      'wehgetan',
    ],
  },
  fr: {
    words: [
      'douleur',
      'douleurs',
      'douloureux',
      'douloureuse',
      'blessure',
      'blessures',
      'blessé',
      'blessée',
      'entorse',
      'tendinite',
    ],
    phrases: ['j ai mal', 'fait mal', 'font mal'],
  },
  it: {
    words: [
      'dolore',
      'dolori',
      'doloroso',
      'dolorosa',
      'infortunio',
      'infortunato',
      'infortunata',
      'lesione',
      'lesioni',
      'distorsione',
      'stiramento',
    ],
    phrases: ['fa male', 'fanno male', 'mi sono fatto male', 'mi sono fatta male'],
  },
  pl: {
    words: [
      'ból',
      'bólu',
      'bóle',
      'boli',
      'bolą',
      'bolało',
      'bolesny',
      'bolesne',
      'kontuzja',
      'kontuzji',
      'kontuzję',
      'kontuzjowany',
      'kontuzjowana',
      'uraz',
      'urazu',
      'naciągnięty',
      'skręcona',
      'skręcony',
    ],
  },
  ru: {
    words: [
      'боль',
      'боли',
      'болей',
      'болью',
      'болит',
      'болят',
      'болело',
      'болели',
      'больно',
      'ушиб',
      'вывих',
      'растяжение',
      'потянул',
      'потянула',
    ],
    prefixes: ['травм'],
  },
  tr: {
    words: ['acıyor', 'aciyor', 'incindi', 'burkuldu', 'yaralandım', 'yaralandim'],
    prefixes: ['ağrı', 'ağri', 'agri', 'sakatl'],
  },
};

const SEPARATORS = /[\s.,;:!?¿¡'"’‘“”„«»()[\]{}<>/\\|*_~`+=#@%^&$€£-]+/;

const WORDS = new Set<string>();
const PREFIXES: string[] = [];
const PHRASES: string[] = [];
for (const terms of Object.values(PAIN_TERMS)) {
  terms.words.forEach((word) => WORDS.add(word));
  PREFIXES.push(...(terms.prefixes ?? []));
  PHRASES.push(...(terms.phrases ?? []).map((phrase) => ` ${phrase} `));
}

function wordsOf(text: string): string[] {
  return text.toLowerCase().split(SEPARATORS).filter(Boolean);
}

export function mentionsPainOrInjury(text: string | null | undefined): boolean {
  if (!text) {
    return false;
  }

  const words = wordsOf(text);
  if (words.some((word) => WORDS.has(word) || PREFIXES.some((prefix) => word.startsWith(prefix)))) {
    return true;
  }

  const joined = ` ${words.join(' ')} `;

  return PHRASES.some((phrase) => joined.includes(phrase));
}
