/**
 * Pure half of `scripts/generate-cnf-food-names.js`: the names a food of the bundled Canadian
 * Nutrient File table answers to, per language. Nothing here reads a file or the network.
 *
 * English and French names are Health Canada's. Every other language is composed from translations
 * of the English descriptors, the comma-separated parts a CNF name is made of. Health Canada's
 * "alternate descriptions" are search tags as much as names, so most of them are filtered out.
 */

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

function splitDescriptors(name) {
  const parts = [''];
  let depth = 0;
  for (const char of name) {
    if (char === '(') {
      depth += 1;
    } else if (char === ')') {
      depth = Math.max(0, depth - 1);
    }

    if (char === ',' && depth === 0) {
      parts.push('');
    } else {
      parts[parts.length - 1] += char;
    }
  }

  return parts.map((part) => part.trim()).filter(Boolean);
}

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

// A descriptor keyed `head|descriptor` wins for the foods of that head: "white" is egg white after
// "Egg" and a colour everywhere else.
function translatedName(englishName, translations) {
  const descriptors = splitDescriptors(englishName);

  return descriptors
    .map(
      (descriptor) => translations[`${descriptors[0]}|${descriptor}`] ?? translations[descriptor]
    )
    .join(', ');
}

function assertKnownFoods(overrides, codes, language) {
  const unknown = Object.keys(overrides.foods ?? {}).filter((code) => !codes.has(code));
  if (unknown.length > 0) {
    throw new Error(`${language} overrides for unknown food(s): ${unknown.join(', ')}`);
  }
}

const oneOrMany = (list) => (list.length === 1 ? list[0] : list);

/**
 * One language's `names` (a full description each, matched like any other) and `aliases` (another
 * name for the food, matched only when all of its words were asked for), both keyed by food code.
 * `translations` maps every English descriptor to that language and is only read for the languages
 * Health Canada does not publish.
 */
function buildCnfFoodNames(dataset, language, { overrides = {}, translations } = {}) {
  const foods = tableFoods(dataset);
  assertKnownFoods(overrides, new Set(foods.map((row) => String(row[0]))), language);

  const column = PUBLISHED_COLUMNS[language];
  const others = column ? otherNames(foods, language, overrides.drop) : [];
  if (!column) {
    const missing = [...descriptorsOf(dataset).keys()].filter((key) => !translations?.[key]);
    if (missing.length > 0) {
      throw new Error(`${language} lacks ${missing.length} descriptor(s), e.g. "${missing[0]}"`);
    }
  }

  const merged = column ? undefined : { ...translations, ...overrides.segments };

  const names = {};
  const aliases = {};
  for (const [index, row] of foods.entries()) {
    const code = String(row[0]);
    const { name, also = [] } = overrides.foods?.[code] ?? {};
    const primary =
      name ?? (column ? row[column.name] : translatedName(row[PUBLISHED_COLUMNS.en.name], merged));
    const full = [...new Set(withSynonyms([primary], overrides.words))];
    const other = [...new Set(withSynonyms([...(others[index] ?? []), ...also], overrides.words))];

    names[code] = oneOrMany(full);
    if (other.length > 0) {
      aliases[code] = oneOrMany(other);
    }
  }

  return { names, aliases };
}

module.exports = {
  PUBLISHED_COLUMNS,
  buildCnfFoodNames,
  descriptorsOf,
  otherNames,
  splitDescriptors,
  tableFoods,
  withSynonyms,
};
