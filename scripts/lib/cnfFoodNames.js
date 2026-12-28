/**
 * Pure half of `scripts/generate-cnf-food-names.js`: the names a food of the bundled Canadian
 * Nutrient File table answers to, per language. Nothing here reads a file or the network.
 *
 * English and French names are Health Canada's. Every other language is a translation of each
 * English descriptor, the comma-separated parts a CNF name is made of, which the app composes names
 * from. Health Canada's "alternate descriptions" are search tags as much as names, so most of them
 * are filtered out.
 */

const { splitDescriptors } = require('../../utils/foodTable/composeFoodName');
const { BABY_FOOD_GROUP } = require('./cnfDataset');

const PUBLISHED_COLUMNS = { en: { name: 1, others: 3 }, fr: { name: 2, others: 4 } };
const MAX_FOODS_PER_OTHER_NAME = 4;
const MAX_UNLISTED_FOODS_CALLED_BY_IT = 2;
const CLAIMS = {
  en: /(^|\s)(free|low|lower|less|reduced|added|without|contains?|zero|unsalted|sweetened|unsweetened|sugarless|little|source)(\s|$)|^(no|0|with) |-(free|reduced)(\s|$)/i,
  fr: /(^|\s)(sans|faibles?|pauvres?|peu|aucune?s?|zéro|non|ajoutée?s?|addition|additionné|contient|teneur|moins|réduite?|avec)(\s|$)|^(0 |non-)/i,
};

function plainWords(text) {
  const folded = text
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  return (folded.match(/[a-z0-9%]+/g) ?? []).map((word) => {
    if (word.length > 4 && word.endsWith('oes')) {
      return word.slice(0, -2);
    }

    return word.length > 3 && /[sx]$/.test(word) && !word.endsWith('ss') ? word.slice(0, -1) : word;
  });
}

const plainName = (text) => plainWords(text).join(' ');

function tableFoods(dataset) {
  return dataset.foods.filter((row) => row[5] !== BABY_FOOD_GROUP);
}

function descriptorsOf(dataset) {
  const firstSeenIn = new Map();
  for (const row of tableFoods(dataset)) {
    for (const descriptor of splitDescriptors(row[PUBLISHED_COLUMNS.en.name])) {
      if (!firstSeenIn.has(descriptor)) {
        firstSeenIn.set(descriptor, row[PUBLISHED_COLUMNS.en.name]);
      }
    }
  }

  return firstSeenIn;
}

const listedNames = (text) =>
  text
    .split(',')
    .map((item) =>
      item
        .replace(/["«»“”]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
    )
    .filter(Boolean);

function otherNames(foods, language, dropped = []) {
  const { name, others } = PUBLISHED_COLUMNS[language];
  const droppedNames = new Set(dropped.map(plainName));
  const primaryWords = foods.map((row) => new Set(plainWords(row[name])));
  const candidates = foods.map((row, index) => {
    const seen = new Set();

    return listedNames(row[others]).filter((item) => {
      const words = plainWords(item);
      const key = words.join(' ');
      const isName =
        !CLAIMS[language].test(item) &&
        !droppedNames.has(key) &&
        !seen.has(key) &&
        words.some((word) => !primaryWords[index].has(word));
      seen.add(key);

      return isName;
    });
  });
  const listedOn = new Map();
  for (const [index, items] of candidates.entries()) {
    for (const item of items) {
      const key = plainName(item);
      listedOn.set(key, (listedOn.get(key) ?? new Set()).add(index));
    }
  }

  const primaryNames = foods.map((row) => ` ${plainName(row[name])} `);
  const identifies = new Map(
    [...listedOn].map(([key, listed]) => {
      const alreadyCalledSo = primaryNames.filter(
        (primary, index) => !listed.has(index) && primary.includes(` ${key} `)
      );

      return [
        key,
        listed.size <= MAX_FOODS_PER_OTHER_NAME &&
          alreadyCalledSo.length <= MAX_UNLISTED_FOODS_CALLED_BY_IT,
      ];
    })
  );

  return candidates.map((items) => items.filter((item) => identifies.get(plainName(item))));
}

function withSynonyms(names, synonyms = {}) {
  const added = Object.entries(synonyms).flatMap(([word, replacements]) => {
    const whole = new RegExp(`(?<!\\p{L})${word}(s?)(?!\\p{L})`, 'giu');

    return names
      .filter((name) => name.search(whole) >= 0)
      .flatMap((name) =>
        replacements.map((replacement) =>
          name.replace(whole, (_, plural) => `${replacement}${plural}`)
        )
      );
  });

  return [...names, ...added];
}

function assertKnownFoods(overrides, codes, language) {
  const unknown = Object.keys(overrides.foods ?? {}).filter((code) => !codes.has(code));
  if (unknown.length > 0) {
    throw new Error(`${language} overrides for unknown food(s): ${unknown.join(', ')}`);
  }
}

function translatedSegments(dataset, language, overrides, translations) {
  if (overrides.words) {
    throw new Error(`${language} is composed from translations: use "segments", not "words"`);
  }

  const descriptors = [...descriptorsOf(dataset).keys()];
  const missing = descriptors.filter((key) => !translations?.[key]);
  if (missing.length > 0) {
    throw new Error(`${language} lacks ${missing.length} descriptor(s), e.g. "${missing[0]}"`);
  }

  return {
    ...Object.fromEntries(descriptors.map((key) => [key, translations[key]])),
    ...overrides.segments,
  };
}

const oneOrMany = (list) => (list.length === 1 ? list[0] : list);

const namesFor = (list, synonyms) => [...new Set(withSynonyms(list, synonyms))];

/**
 * One language's `names` (a full description each, matched like any other) and `aliases` (another
 * name for the food, matched only when all of its words were asked for), both keyed by food code.
 * A language Health Canada does not publish also gets `segments`, from `translations` of every
 * English descriptor, and its `names` hold only the replaced ones.
 */
function buildCnfFoodNames(dataset, language, { overrides = {}, translations } = {}) {
  const foods = tableFoods(dataset);
  assertKnownFoods(overrides, new Set(foods.map((row) => String(row[0]))), language);

  const column = PUBLISHED_COLUMNS[language];
  const segments = column
    ? undefined
    : translatedSegments(dataset, language, overrides, translations);
  const others = column ? otherNames(foods, language, overrides.drop) : [];

  const names = {};
  const aliases = {};
  for (const [index, row] of foods.entries()) {
    const code = String(row[0]);
    const { name, also = [] } = overrides.foods?.[code] ?? {};
    const primary = name ?? (column && row[column.name]);
    const other = namesFor([...(others[index] ?? []), ...also], overrides.words);

    if (primary) {
      names[code] = oneOrMany(namesFor([primary], overrides.words));
    }

    if (other.length > 0) {
      aliases[code] = oneOrMany(other);
    }
  }

  return segments ? { segments, names, aliases } : { names, aliases };
}

module.exports = {
  PUBLISHED_COLUMNS,
  buildCnfFoodNames,
  descriptorsOf,
  otherNames,
  tableFoods,
  withSynonyms,
};
