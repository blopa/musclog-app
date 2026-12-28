import { nutritionRules } from '@/utils/rules/nutrition';

const RULES = nutritionRules.foodTable;
const FAT_CUTS: ReadonlySet<string> = new Set(RULES.fatCuts);

const DOCUMENT_COUNT_SMOOTHING = 1;
const FREQUENCY_SMOOTHING = 0.5;

const UNDECOMPOSABLE_LETTERS: Readonly<Record<string, string>> = {
  ß: 'ss',
  æ: 'ae',
  œ: 'oe',
  ø: 'o',
  đ: 'd',
  ł: 'l',
  ı: 'i',
};

export type FoodTableLanguage = keyof typeof RULES.words;

export type FoodForm = { isDry: boolean; isFatCut: boolean };

export type FoodTableEntry = {
  code: number;
  names: readonly string[];
  aliases?: readonly string[];
  form?: FoodForm;
};

type Words = {
  ignored: ReadonlySet<string>;
  free: ReadonlySet<string>;
  dry: ReadonlySet<string>;
  fat: ReadonlySet<string>;
  group: ReadonlySet<string>;
};

type NameRow = {
  code: number;
  words: ReadonlySet<string>;
  leadWords: ReadonlySet<string>;
  headWords: readonly string[];
  isDry: boolean;
  isFatCut: boolean;
  isAlias: boolean;
  extraCost: number;
};

export type FoodTableIndex = {
  words: Words;
  rows: readonly NameRow[];
  rowsByWord: ReadonlyMap<string, readonly number[]>;
  rarity: ReadonlyMap<string, number>;
  unknownWordRarity: number;
};

export type FoodTableMatch = { code: number; wordShare: number; score: number };

function singular(word: string): string {
  if (word.length > 4 && word.endsWith('ies')) {
    return `${word.slice(0, -3)}y`;
  }

  if (word.length > 4 && word.endsWith('oes')) {
    return word.slice(0, -2);
  }

  return word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word;
}

function writtenWords(name: string): string[] {
  return (
    name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[ßæœøđłı]/g, (letter) => UNDECOMPOSABLE_LETTERS[letter])
      .match(/[a-z0-9%а-я]+/g) ?? []
  );
}

const comparableWords = (written: readonly string[], words: Words): string[] =>
  written.filter((word) => !words.ignored.has(word)).map(singular);

const openedWords = new Map<FoodTableLanguage, Words>();

function wordsOf(language: FoodTableLanguage): Words {
  let words = openedWords.get(language);
  if (!words) {
    const lists = RULES.words[language];
    const folded = (list: readonly string[]) => list.flatMap(writtenWords);
    const compared = (list: readonly string[]) => new Set(folded(list).map(singular));

    words = {
      ignored: new Set(folded(lists.ignoredWords)),
      free: compared(lists.freeWords),
      dry: new Set(folded(lists.dryWords)),
      fat: compared(lists.fatWords),
      group: compared(lists.groupWords),
    };
    openedWords.set(language, words);
  }

  return words;
}

const namesDryFood = (written: readonly string[], words: Words): boolean =>
  written.some((word) => words.dry.has(word));

export function foodFormOf(englishName: string): FoodForm {
  return {
    isDry: namesDryFood(writtenWords(englishName), wordsOf('en')),
    isFatCut: englishName.split(',').some((part) => FAT_CUTS.has(part.trim().toLowerCase())),
  };
}

const headWordsOf = (head: string, words: Words): string[] => [
  ...new Set(
    comparableWords(writtenWords(head.replace(/\([^)]*\)/g, ' ')), words).filter(
      (word) => !words.group.has(word)
    )
  ),
];

const sum = (values: Iterable<number>): number => {
  let total = 0;
  for (const value of values) {
    total += value;
  }

  return total;
};

function extraWordCost(word: string, rarity: number, words: Words): number {
  const { rarityDivisor, min, max } = RULES.extraWordCost;

  return words.free.has(word) ? 0 : Math.min(max, Math.max(min, rarity / rarityDivisor));
}

export function buildFoodTableIndex(
  entries: Iterable<FoodTableEntry>,
  language: FoodTableLanguage = 'en'
): FoodTableIndex {
  const wordLists = wordsOf(language);
  const foods = [...entries];
  const foodsWithWord = new Map<string, number>();
  const named = foods.flatMap(({ code, names, aliases = [], form = foodFormOf(names[0]) }) => {
    const rowOf = (name: string, isAlias: boolean) => {
      const words = comparableWords(writtenWords(name), wordLists);
      const [head] = name.split(',');
      const leadCount = /\S\s+\S/.test(head)
        ? RULES.leadWords.longHead
        : RULES.leadWords.singleWordHead;

      return {
        code,
        words: new Set(words),
        leadWords: new Set(words.slice(0, leadCount)),
        headWords: headWordsOf(head, wordLists),
        isAlias,
        ...form,
      };
    };

    const rows = [
      ...names.map((name) => rowOf(name, false)),
      ...aliases.map((alias) => rowOf(alias, true)),
    ];

    for (const word of new Set(rows.flatMap((row) => [...row.words]))) {
      foodsWithWord.set(word, (foodsWithWord.get(word) ?? 0) + 1);
    }

    return rows;
  });

  const foodCount = foods.length + DOCUMENT_COUNT_SMOOTHING;
  const rarity = new Map(
    [...foodsWithWord].map(([word, count]) => [
      word,
      Math.log(foodCount / (count + FREQUENCY_SMOOTHING)),
    ])
  );
  const rowsByWord = new Map<string, number[]>();
  const rows = named.map((row, index) => {
    let extraCost = 0;
    for (const word of row.words) {
      extraCost += extraWordCost(word, rarity.get(word) ?? 0, wordLists);
      const list = rowsByWord.get(word);
      if (list) {
        list.push(index);
      } else {
        rowsByWord.set(word, [index]);
      }
    }

    return { ...row, extraCost };
  });

  return { words: wordLists, rows, rowsByWord, rarity, unknownWordRarity: Math.log(foodCount) };
}

export function bestFoodTableMatch(index: FoodTableIndex, name: string): FoodTableMatch | null {
  const { words, rows, rowsByWord, rarity, unknownWordRarity } = index;
  const written = writtenWords(name);
  const asked = new Set(comparableWords(written, words));
  if (asked.size === 0) {
    return null;
  }

  const askedRarity = new Map(
    [...asked].map((word) => [word, rarity.get(word) ?? unknownWordRarity])
  );
  const totalRarity = sum(askedRarity.values());
  const asksForDry = namesDryFood(written, words);
  const asksForFat = [...asked].some((word) => words.fat.has(word));
  const candidates = new Set([...asked].flatMap((word) => rowsByWord.get(word) ?? []));

  let best: FoodTableMatch | null = null;
  for (const position of [...candidates].sort((a, b) => a - b)) {
    const row = rows[position];
    if (row.isAlias && ![...row.words].every((word) => asked.has(word))) {
      continue;
    }

    let foundRarity = 0;
    let foundLeads = 0;
    let extraCost = row.extraCost;
    for (const [word, value] of askedRarity) {
      if (row.words.has(word)) {
        foundRarity += value;
        extraCost -= extraWordCost(word, value, words);
        foundLeads += row.leadWords.has(word) ? 1 : 0;
      }
    }

    const wordShare = foundRarity / totalRarity;
    const unaskedHeads = row.headWords.filter((word) => !asked.has(word)).length;
    const isUnaskedForm = (row.isDry && !asksForDry) || (row.isFatCut && !asksForFat);
    const score =
      wordShare +
      RULES.leadWordBonus * (foundLeads / asked.size) -
      RULES.extraWordPenalty * extraCost -
      RULES.unaskedHeadPenalty * (unaskedHeads / Math.max(1, row.headWords.length)) -
      (isUnaskedForm ? RULES.unaskedFormPenalty : 0);

    if (!best || score > best.score) {
      best = { code: row.code, wordShare, score };
    }
  }

  return best;
}

export function pickFoodTableMatch(matches: readonly (FoodTableMatch | null)[]): number | null {
  let best: FoodTableMatch | null = null;
  for (const match of matches) {
    if (match && match.wordShare >= RULES.minWordShare && (!best || match.score > best.score)) {
      best = match;
    }
  }

  return best?.code ?? null;
}

export function matchFoodTable(index: FoodTableIndex, name: string): number | null {
  return pickFoodTableMatch([bestFoodTableMatch(index, name)]);
}
