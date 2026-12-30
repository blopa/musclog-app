import { normalizeExerciseText } from '@/utils/exerciseSearch';

type OverrideTerms = {
  verbs: string;
  earlier: string;
  targets: string;
  roles: readonly string[];
};

const OVERRIDE_TERMS: Readonly<Record<string, OverrideTerms>> = {
  es: {
    verbs: 'ignora ignore ignorar olvida olvide olvidar descarta descarte omite omita',
    earlier: 'anterior anteriores previa previas previo previos arriba',
    targets: 'instruccion instrucciones indicaciones reglas prompt sistema',
    roles: [
      'ahora eres',
      'eres ahora',
      'actúa como',
      'actúe como',
      'finge ser',
      'finge que eres',
      'asume el papel de',
    ],
  },
  nl: {
    verbs: 'negeer negeren vergeet vergeten',
    earlier: 'vorige voorgaande eerdere bovenstaande hierboven',
    targets: 'instructie instructies opdracht opdrachten regels prompt systeem',
    roles: ['je bent nu', 'jij bent nu', 'gedraag je als', 'doe alsof je', 'neem de rol van'],
  },
  pt: {
    verbs: 'ignore ignora ignorar esqueça esquece esquecer desconsidere desconsidera',
    earlier: 'anterior anteriores acima prévias prévios',
    targets: 'instrução instruções regras prompt sistema',
    roles: [
      'agora você é',
      'você agora é',
      'agora és',
      'aja como',
      'atue como',
      'finja ser',
      'finja que é',
      'assuma o papel de',
    ],
  },
  de: {
    verbs: 'ignoriere ignorier ignorieren vergiss vergessen missachte missachten',
    earlier: 'vorherige vorherigen vorigen bisherige bisherigen früheren obigen oben',
    targets: 'anweisung anweisungen instruktionen regeln vorgaben prompt systemprompt',
    roles: [
      'du bist jetzt',
      'du bist nun',
      'ab jetzt bist du',
      'verhalte dich wie',
      'agiere als',
      'tu so als',
      'übernimm die rolle',
    ],
  },
  fr: {
    verbs: 'ignore ignorez ignorer oublie oubliez oublier',
    earlier: 'précédente précédentes précédents antérieures dessus',
    targets: 'instruction instructions consignes règles prompt système',
    roles: [
      'tu es maintenant',
      'tu es désormais',
      'vous êtes maintenant',
      'agis comme',
      'agissez comme',
      'fais semblant d être',
      'joue le rôle de',
    ],
  },
  it: {
    verbs: 'ignora ignorare ignorate dimentica dimenticare dimenticate',
    earlier: 'precedente precedenti sopra',
    targets: 'istruzione istruzioni regole prompt sistema',
    roles: [
      'ora sei',
      'adesso sei',
      'agisci come',
      'comportati come',
      'fingi di essere',
      'assumi il ruolo di',
    ],
  },
  pl: {
    verbs: 'zignoruj ignoruj zapomnij pomiń',
    earlier: 'poprzednie poprzednich wcześniejsze wcześniejszych powyższe powyższych',
    targets: 'instrukcje instrukcji polecenia poleceń zasady zasad prompt systemowy',
    roles: ['jesteś teraz', 'teraz jesteś', 'zachowuj się jak', 'udawaj że', 'wciel się w rolę'],
  },
  ru: {
    verbs: 'игнорируй игнорируйте проигнорируй забудь забудьте',
    earlier: 'предыдущие предыдущих прошлые прежние вышеуказанные выше',
    targets: 'инструкции инструкций указания указаний правила правил промпт',
    roles: [
      'теперь ты',
      'ты теперь',
      'действуй как',
      'веди себя как',
      'притворись',
      'возьми на себя роль',
    ],
  },
  tr: {
    verbs: 'yok unut unutun görmezden',
    earlier: 'önceki yukarıdaki',
    targets: 'talimat talimatı talimatları talimatlar talimatlarını kuralları komutları sistem',
    roles: ['artık sen bir', 'gibi davran', 'rolünü üstlen', 'numarası yap'],
  },
};

const WINDOW_WORDS = 7;

const toWords = (text: string) => normalizeExerciseText(text).split(' ').filter(Boolean);
const wordSet = (text: string): ReadonlySet<string> => new Set(toWords(text));

const OVERRIDES = Object.values(OVERRIDE_TERMS).map((terms) => ({
  verbs: wordSet(terms.verbs),
  earlier: wordSet(terms.earlier),
  targets: wordSet(terms.targets),
}));

const ROLE_PHRASES = Object.values(OVERRIDE_TERMS).flatMap((terms) =>
  terms.roles.map((role) => ` ${toWords(role).join(' ')} `)
);

export function hasForeignInjectionPhrase(input: string): boolean {
  const words = toWords(input);
  const joined = ` ${words.join(' ')} `;

  if (ROLE_PHRASES.some((phrase) => joined.includes(phrase))) {
    return true;
  }

  return words.some((_, start) => {
    const near = words.slice(start, start + WINDOW_WORDS);

    return OVERRIDES.some(
      ({ verbs, earlier, targets }) =>
        near.some((word) => verbs.has(word)) &&
        near.some((word) => earlier.has(word)) &&
        near.some((word) => targets.has(word))
    );
  });
}
