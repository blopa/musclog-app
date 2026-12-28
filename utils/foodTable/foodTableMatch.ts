import { nutritionRules } from '@/utils/rules/nutrition';

const RULES = nutritionRules.foodTable;
const FREE_WORDS: ReadonlySet<string> = new Set(RULES.freeWords);
const DRY_WORDS: ReadonlySet<string> = new Set(RULES.dryWords);
const FAT_CUTS: ReadonlySet<string> = new Set(RULES.fatCuts);
const IGNORED_WORDS: ReadonlySet<string> = new Set(RULES.ignoredWords);

const FAT_WORD = 'fat';

const DOCUMENT_COUNT_SMOOTHING = 1;
const FREQUENCY_SMOOTHING = 0.5;

export type FoodTableEntry = { code: number; names: readonly string[] };

type NameRow = {
  code: number;
  words: ReadonlySet<string>;
  leadWords: ReadonlySet<string>;
  headWords: readonly string[];
  isDry: boolean;
  isFatCut: boolean;
  extraCost: number;
};

export type FoodTableIndex = {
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
      .match(/[a-z0-9%]+/g) ?? []
  );
}

const comparableWords = (written: readonly string[]): string[] =>
  written.filter((word) => !IGNORED_WORDS.has(word)).map(singular);

const namesDryFood = (written: readonly string[]): boolean =>
  written.some((word) => DRY_WORDS.has(word));

const namesFatCut = (name: string): boolean =>
  name.split(',').some((part) => FAT_CUTS.has(part.trim().toLowerCase()));

const GROUP_WORDS: ReadonlySet<string> = new Set(comparableWords(RULES.groupWords));

const headWordsOf = (head: string): string[] => [
  ...new Set(
    comparableWords(writtenWords(head.replace(/\([^)]*\)/g, ' '))).filter(
      (word) => !GROUP_WORDS.has(word)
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

function extraWordCost(word: string, rarity: number): number {
  const { rarityDivisor, min, max } = RULES.extraWordCost;

  return FREE_WORDS.has(word) ? 0 : Math.min(max, Math.max(min, rarity / rarityDivisor));
}

export function buildFoodTableIndex(entries: Iterable<FoodTableEntry>): FoodTableIndex {
  const foods = [...entries];
  const foodsWithWord = new Map<string, number>();
  const named = foods.flatMap(({ code, names }) => {
    const rows = names.map((name) => {
      const written = writtenWords(name);
      const words = comparableWords(written);
      const [head] = name.split(',');
      const leadCount = /\S\s+\S/.test(head)
        ? RULES.leadWords.longHead
        : RULES.leadWords.singleWordHead;

      return {
        code,
        words: new Set(words),
        leadWords: new Set(words.slice(0, leadCount)),
        headWords: headWordsOf(head),
        isDry: namesDryFood(written),
        isFatCut: namesFatCut(name),
      };
    });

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
      extraCost += extraWordCost(word, rarity.get(word) ?? 0);
      const list = rowsByWord.get(word);
      if (list) {
        list.push(index);
      } else {
        rowsByWord.set(word, [index]);
      }
    }

    return { ...row, extraCost };
  });

  return { rows, rowsByWord, rarity, unknownWordRarity: Math.log(foodCount) };
}

export function bestFoodTableMatch(index: FoodTableIndex, name: string): FoodTableMatch | null {
  const { rows, rowsByWord, rarity, unknownWordRarity } = index;
  const written = writtenWords(name);
  const asked = new Set(comparableWords(written));
  if (asked.size === 0) {
    return null;
  }

  const askedRarity = new Map(
    [...asked].map((word) => [word, rarity.get(word) ?? unknownWordRarity])
  );
  const totalRarity = sum(askedRarity.values());
  const asksForDry = namesDryFood(written);
  const asksForFat = asked.has(FAT_WORD);
  const candidates = new Set([...asked].flatMap((word) => rowsByWord.get(word) ?? []));

  let best: FoodTableMatch | null = null;
  for (const position of [...candidates].sort((a, b) => a - b)) {
    const row = rows[position];
    let foundRarity = 0;
    let foundLeads = 0;
    let extraCost = row.extraCost;
    for (const [word, value] of askedRarity) {
      if (row.words.has(word)) {
        foundRarity += value;
        extraCost -= extraWordCost(word, value);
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

export function matchFoodTable(index: FoodTableIndex, name: string): number | null {
  const best = bestFoodTableMatch(index, name);

  return best && best.wordShare >= RULES.minWordShare ? best.code : null;
}
