#!/usr/bin/env node
/* eslint-disable no-undef */

/**
 * Writes the names the bundled Canadian Nutrient File table is searched by, one file per language:
 * `data/cnfFoodNames<Xx><Xx>.json`, keyed by CNF food code.
 *
 * Usage:
 *   npm run generate-cnf-food-names
 *   npm run generate-cnf-food-names -- fr de
 *
 * English and French come from the published dataset (`public/data/cnf/`), so no download is needed.
 * The other languages come from `scripts/cnf-food-name-segments/<lang>.json`, a translation of every
 * English descriptor. A descriptor missing there (a new CNF edition) is machine translated and saved;
 * an existing translation is never replaced.
 *
 * A file holds `names` (full descriptions) and `aliases` (other names, matched only whole). A
 * translated language's file holds `segments` instead of the names, which the app composes from the
 * English ones (`utils/foodTable/composeFoodName.js`).
 *
 * Hand corrections live in `scripts/cnf-food-name-overrides.json`, per language:
 *   drop      other names of Health Canada's to leave out (en, fr)
 *   words     a word and what else it is called; every name holding it gets one more name (en, fr)
 *   segments  a better translation of a descriptor (translated languages); `"Egg|white"` applies to the
 *             foods whose first descriptor is `Egg` only
 *   foods     `{ code: { name?, also? } }` to replace a food's name or add aliases to it
 *
 * Never hand-edit the generated files: add an override and run this again. The app reads them
 * through `utils/foodTable/cnfFoodNames.ts`.
 */

const fs = require('fs');
const path = require('path');

const { serializeOneEntryPerLine } = require('./lib/cnfDataset');
const { PUBLISHED_COLUMNS, buildCnfFoodNames, descriptorsOf } = require('./lib/cnfFoodNames');
const { LOCALE_SUFFIXES, translateEntries, writeJson } = require('./lib/machineTranslate');

const ROOT = path.join(__dirname, '..');
const MANIFEST_FILE = path.join(ROOT, 'data', 'cnfDataset.json');
const SEGMENTS_DIR = path.join(__dirname, 'cnf-food-name-segments');
const OVERRIDES_FILE = path.join(__dirname, 'cnf-food-name-overrides.json');
const LOCALES = {
  en: 'en-us',
  es: 'es-es',
  nl: 'nl-nl',
  pt: 'pt-br',
  ru: 'ru-ru',
  de: 'de-de',
  fr: 'fr-fr',
  it: 'it-it',
  pl: 'pl-pl',
  tr: 'tr-tr',
};
const SUFFIXES = { en: 'EnUs', ...LOCALE_SUFFIXES };

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

const namesFile = (language) => path.join(ROOT, 'data', `cnfFoodNames${SUFFIXES[language]}.json`);

const segmentsFile = (language) => path.join(SEGMENTS_DIR, `${language}.json`);

function publishedDataset() {
  return readJson(path.join(ROOT, 'public', 'data', 'cnf', readJson(MANIFEST_FILE).file));
}

function namesText(dataset, language, translations) {
  const overrides = readJson(OVERRIDES_FILE)[language];
  const built = buildCnfFoodNames(dataset, language, { overrides, translations });

  return serializeOneEntryPerLine(
    { edition: dataset.edition, language: LOCALES[language], ...built },
    ...Object.keys(built)
  );
}

/** The committed files' contents for one language, without touching the network. */
function namesTextFromCommitted(language) {
  return namesText(
    publishedDataset(),
    language,
    PUBLISHED_COLUMNS[language] ? undefined : readJson(segmentsFile(language))
  );
}

async function completeTranslations(dataset, language) {
  const file = segmentsFile(language);
  const known = fs.existsSync(file) ? readJson(file) : {};
  const missing = [...descriptorsOf(dataset).keys()].filter((descriptor) => !known[descriptor]);
  if (missing.length === 0) {
    return known;
  }

  const translated = await translateEntries(
    missing.map((descriptor) => ({ id: descriptor, text: descriptor })),
    { target: language, fields: ['text'], idKey: 'id' }
  );
  const complete = { ...known };
  for (const { id, text } of translated) {
    complete[id] = text;
  }

  fs.mkdirSync(SEGMENTS_DIR, { recursive: true });
  await writeJson(file, complete);
  console.log(`Machine translated ${missing.length} ${language} descriptor(s)`);

  return complete;
}

async function main() {
  const args = process.argv.slice(2);
  const targets = args.length > 0 ? args : Object.keys(LOCALES);
  const unknown = targets.filter((target) => !LOCALES[target]);
  if (unknown.length > 0) {
    throw new Error(`unsupported language(s): ${unknown.join(', ')}`);
  }

  const dataset = publishedDataset();
  for (const language of targets) {
    const translations = PUBLISHED_COLUMNS[language]
      ? undefined
      : await completeTranslations(dataset, language);
    fs.writeFileSync(namesFile(language), namesText(dataset, language, translations));
    console.log(`Wrote ${path.relative(ROOT, namesFile(language))}`);
  }
}

module.exports = { LOCALES, namesFile, namesTextFromCommitted };

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
