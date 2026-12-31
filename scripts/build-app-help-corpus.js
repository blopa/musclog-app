'use strict';

const fs = require('fs');
const path = require('path');

// eslint-disable-next-line no-undef
const ROOT = path.resolve(__dirname, '..');
const LOCALES_DIR = path.join(ROOT, 'lang', 'locales');
const LOCALE_DIR = path.join(LOCALES_DIR, 'en-us');
const DATA_DIR = path.join(ROOT, 'coach-context-model', 'data');
const EXTRA_FILE = path.join(DATA_DIR, 'appHelpExtra.json');
const OUTPUT_FILE = path.join(DATA_DIR, 'appHelpSnippets.json');

const TRANSLATED_LANGUAGES = [
  'de-DE',
  'es-ES',
  'fr-FR',
  'it-IT',
  'nl-NL',
  'pl-PL',
  'pt-BR',
  'ru-RU',
  'tr-TR',
  'zh-CN',
];

const MAX_LENGTH = 400;
const MAX_SENTENCES = 3;
const SLUG = /^[a-z0-9][a-z0-9-]*$/;

const SOURCES = [
  'website.hero.subheading',
  'website.featureGrid.description',
  'website.featureGrid.items.aiCoach.description',
  'website.featureGrid.items.barcode.description',
  'website.featureGrid.items.checkins.description',
  'website.featureGrid.items.analytics.description',
  'website.featureGrid.items.templates.description',
  'website.featureGrid.items.healthConnect.description',
  'website.featureGrid.items.encryption.description',
  'website.loggy.description',
  'website.loggy.setting',
  'website.download.subtitle',
  'website.open.descriptionWorkout',
  'website.open.descriptionFood',
  'website.open.forwarded',
  'website.faq.categories.general.items.0.answer',
  'website.faq.categories.general.items.1.answer',
  'website.faq.categories.general.items.3.answer',
  'website.faq.categories.general.items.4.answer',
  'website.faq.categories.general.items.5.answer',
  'whatsNew.releases.v2_15_2.view.description',
  'whatsNew.releases.v2_15_2.workoutView.inline.description',
  'whatsNew.releases.v2_15_2.workoutView.guided.description',
  'whatsNew.releases.v2_15_2.targets.description',
  'whatsNew.releases.v2_15_2.workoutAutonomy.suggest.description',
  'whatsNew.releases.v2_15_2.workoutAutonomy.manual.description',
  'whatsNew.releases.v2_15_2.review.description',
  'whatsNew.releases.v2_15_2.workoutMore.plans.description',
  'whatsNew.releases.v2_15_2.workoutMore.cardio.description',
  'whatsNew.releases.v2_15_2.workoutMore.swaps.description',
  'whatsNew.releases.v2_15_2.workoutMore.restrictions.description',
  'whatsNew.releases.v2_15_2.workoutMore.warmups.description',
  'whatsNew.releases.v2_15_2.workoutMore.restTimer.description',
  'whatsNew.releases.v2_15_2.heatmaps.description',
  'whatsNew.releases.v2_15_2.coachPersona.description',
  'whatsNew.releases.v2_15_2.appWide.widgets.description',
  'whatsNew.releases.v2_16_0.loggy.description',
  'whatsNew.releases.v2_16_0.loggy.show.description',
  'whatsNew.releases.v2_16_0.loggy.animated.description',
  'whatsNew.releases.v2_16_0.importHistory.description',
  'whatsNew.releases.v2_16_0.importHistory.items.apps.description',
  'whatsNew.releases.v2_16_0.importHistory.items.twice.description',
  'whatsNew.releases.v2_16_0.importHistory.items.undo.description',
  'whatsNew.releases.v2_16_0.importHistory.action.description',
  'whatsNew.releases.v2_16_0.yearInReview.description',
  'whatsNew.releases.v2_16_0.yearInReview.items.private.description',
  'whatsNew.releases.v2_16_0.strengthLevels.description',
  'whatsNew.releases.v2_16_0.trainingLoad.description',
  'whatsNew.releases.v2_16_0.trainingLoad.items.map.description',
  'whatsNew.releases.v2_17_5.premium.description',
  'whatsNew.releases.v2_17_5.premium.items.free.description',
  'whatsNew.releases.v2_17_5.premium.action.description',
  'whatsNew.releases.v2_18_0.onDeviceAi.description',
  'whatsNew.releases.v2_18_0.onDeviceAi.items.private.description',
  'whatsNew.releases.v2_18_0.honest.description',
  'whatsNew.releases.v2_18_0.photos.description',
  'whatsNew.releases.v2_18_0.photos.items.review.description',
  'whatsNew.releases.v2_18_0.photos.items.where.description',
  'whatsNew.releases.v2_18_0.mealCamera.description',
  'whatsNew.releases.v2_18_0.mealCamera.items.photos.description',
  'whatsNew.releases.v2_18_0.mealCamera.items.details.description',
  'whatsNew.releases.v2_18_0.mealCamera.flow.description',
  'whatsNew.releases.v2_18_0.thinking.description',
  'whatsNew.releases.v2_18_0.thinking.items.levels.description',
  'whatsNew.releases.v2_18_15.intro.description',
  'whatsNew.releases.v2_18_15.phrases.description',
  'whatsNew.releases.v2_18_15.phrases.items.logMeal.description',
  'whatsNew.releases.v2_18_15.phrases.items.copyMeal.description',
  'whatsNew.releases.v2_18_15.phrases.items.searchFood.description',
  'whatsNew.releases.v2_18_15.phrases.items.logWeight.description',
  'whatsNew.releases.v2_18_15.phrases.items.startWorkout.description',
  'whatsNew.releases.v2_18_15.phrases.items.logCardio.description',
  'whatsNew.releases.v2_18_15.phrases.items.openCamera.description',
  'whatsNew.releases.v2_18_15.phrases.items.addNote.description',
  'whatsNew.releases.v2_18_15.phrases.items.goTo.description',
  'whatsNew.releases.v2_18_15.phrases.items.askCoach.description',
  'whatsNew.releases.v2_18_15.hold.description',
  'whatsNew.releases.v2_18_15.notes.items.ai.description',
  'whatsNew.releases.v2_18_15.notes.items.privacy.description',
  'whatsNew.releases.v2_18_15.notes.items.button.description',
  'whatsNew.releases.v2_19_0.supporter.description',
  'whatsNew.releases.v2_19_0.supporter.action.description',
];

const CYCLE_WORDS = /\b(cycles?|cycling|periods?|menstrua\w*|ovulat\w*|fertil\w*)\b/i;

function compareCodeUnits(a, b) {
  if (a === b) {
    return 0;
  }

  return a < b ? -1 : 1;
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function localeFileFor(sourceKey, localeDir = LOCALE_DIR) {
  const top = sourceKey.split('.')[0];
  if (top === 'website') {
    return path.join(localeDir, 'website.json');
  }

  if (top === 'whatsNew') {
    return path.join(localeDir, 'whatsNew.json');
  }

  throw new Error(`app help corpus: unknown source file for "${sourceKey}"`);
}

function valueAt(document, sourceKey) {
  let node = document;
  for (const segment of sourceKey.split('.')) {
    if (node === null || typeof node !== 'object' || !(segment in node)) {
      return undefined;
    }

    node = node[segment];
  }

  return node;
}

function cleanText(raw) {
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`#]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitSentences(text) {
  return text.split(/(?<=[.!?])\s+(?=[A-Z0-9"'(])/).filter(Boolean);
}

function fitSentence(sentence) {
  const pieces = [];
  let rest = sentence;
  while (rest.length > MAX_LENGTH) {
    const cut = rest.lastIndexOf(' ', MAX_LENGTH);
    const at = cut > 0 ? cut : MAX_LENGTH;
    pieces.push(rest.slice(0, at).trim());
    rest = rest.slice(at).trim();
  }

  if (rest) {
    pieces.push(rest);
  }

  return pieces;
}

function chunk(text) {
  const sentences = splitSentences(text).flatMap(fitSentence);
  const chunks = [];
  let current = [];
  for (const sentence of sentences) {
    const candidate = [...current, sentence].join(' ');
    if (current.length === MAX_SENTENCES || candidate.length > MAX_LENGTH) {
      chunks.push(current.join(' '));
      current = [sentence];
    } else {
      current.push(sentence);
    }
  }

  if (current.length > 0) {
    chunks.push(current.join(' '));
  }

  return chunks;
}

function slugify(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function assertNoCycleWording(text, source) {
  if (CYCLE_WORDS.test(text)) {
    throw new Error(
      `app help corpus: "${source}" mentions menstrual cycle tracking; drop or rewrite it`
    );
  }
}

function collectFromSources(sourceKeys = SOURCES) {
  const documents = new Map();
  const entries = [];
  for (const sourceKey of sourceKeys) {
    const file = localeFileFor(sourceKey);
    if (!documents.has(file)) {
      documents.set(file, readJson(file));
    }

    const value = valueAt(documents.get(file), sourceKey);
    if (typeof value !== 'string' || value.trim() === '') {
      throw new Error(
        `app help corpus: missing source key "${sourceKey}" in ${path.relative(ROOT, file)}`
      );
    }

    const text = cleanText(value);
    chunk(text).forEach((part, index) => {
      const base = slugify(sourceKey);
      entries.push({
        id: index === 0 ? base : `${base}-${index + 1}`,
        text: part,
        source: sourceKey,
      });
    });
  }

  return entries;
}

function collectExtras(extraFile = EXTRA_FILE) {
  const extras = readJson(extraFile);
  if (!Array.isArray(extras)) {
    throw new Error('app help corpus: appHelpExtra.json must be a list');
  }

  const entries = [];
  for (const item of extras) {
    if (
      !item ||
      typeof item.id !== 'string' ||
      !SLUG.test(item.id) ||
      typeof item.text !== 'string'
    ) {
      throw new Error(`app help corpus: bad extra snippet ${JSON.stringify(item)}`);
    }

    const text = cleanText(item.text);
    chunk(text).forEach((part, index) => {
      const base = `extra-${item.id}`;
      entries.push({
        id: index === 0 ? base : `${base}-${index + 1}`,
        text: part,
        source: 'extra',
      });
    });
  }

  return entries;
}

function buildAppHelpSnippets({ sourceKeys, extraFile } = {}) {
  const combined = [...collectFromSources(sourceKeys), ...collectExtras(extraFile)];
  const seenIds = new Set();
  const seenTexts = new Set();
  const snippets = [];
  for (const entry of combined) {
    const key = entry.text.toLowerCase();
    if (seenIds.has(entry.id) || seenTexts.has(key)) {
      continue;
    }

    assertNoCycleWording(entry.text, entry.source);
    seenIds.add(entry.id);
    seenTexts.add(key);
    snippets.push(entry);
  }

  snippets.sort((a, b) => compareCodeUnits(a.id, b.id));
  return snippets;
}

function renderAppHelpSnippets(options) {
  return `${JSON.stringify({ snippets: buildAppHelpSnippets(options) }, null, 2)}\n`;
}

function splitInto(text, count) {
  const sentences = text.split(/(?<=[.!?]\s)|(?<=[。！？])/).filter(Boolean);

  return Array.from({ length: count }, (_, index) =>
    sentences
      .slice(
        Math.round((index * sentences.length) / count),
        Math.round(((index + 1) * sentences.length) / count)
      )
      .join('')
      .trim()
  );
}

function translationFor(language) {
  const localeDir = path.join(LOCALES_DIR, language.toLowerCase());
  const extras = readJson(path.join(DATA_DIR, `appHelpExtra.${language}.json`));
  const groups = new Map();
  for (const { id, source } of buildAppHelpSnippets()) {
    const base = id.replace(/-(\d+)$/, (suffix, part) => (Number(part) > 1 ? '' : suffix));
    const key = source === 'extra' ? base : source;
    groups.set(key, [...(groups.get(key) ?? []), id]);
  }

  const texts = {};
  for (const [key, ids] of groups) {
    const value = key.startsWith('extra-')
      ? extras[key.slice('extra-'.length)]
      : valueAt(readJson(localeFileFor(key, localeDir)), key);
    if (typeof value !== 'string' || value.trim() === '') {
      throw new Error(`app help corpus: missing ${language} text for "${key}"`);
    }

    splitInto(cleanText(value), ids.length).forEach((part, index) => {
      texts[ids.sort(compareCodeUnits)[index]] = part;
    });
  }

  return Object.fromEntries(Object.entries(texts).sort(([a], [b]) => compareCodeUnits(a, b)));
}

function renderTranslatedAppHelp(language) {
  return `${JSON.stringify(translationFor(language), null, 2)}\n`;
}

function translatedFile(language) {
  return path.join(ROOT, 'data', language, 'appHelp.json');
}

function main() {
  const outputs = [
    [OUTPUT_FILE, renderAppHelpSnippets()],
    ...TRANSLATED_LANGUAGES.map((language) => [
      translatedFile(language),
      renderTranslatedAppHelp(language),
    ]),
  ];
  for (const [file, content] of outputs) {
    fs.writeFileSync(file, content);
    process.stdout.write(`Wrote ${path.relative(ROOT, file)}\n`);
  }
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exit(1);
  }
}

module.exports = {
  MAX_LENGTH,
  MAX_SENTENCES,
  SOURCES,
  TRANSLATED_LANGUAGES,
  buildAppHelpSnippets,
  chunk,
  cleanText,
  renderAppHelpSnippets,
  renderTranslatedAppHelp,
  translatedFile,
};
