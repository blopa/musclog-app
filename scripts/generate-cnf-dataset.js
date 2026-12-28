#!/usr/bin/env node
/* eslint-disable no-undef */

/**
 * Rebuilds the offline Canadian Nutrient File dataset the app downloads on demand, and the
 * trimmed table native builds ship with.
 *
 *   npm run generate-cnf-dataset                      (downloads the pinned open-data zip)
 *   npm run generate-cnf-dataset -- --source <zip|dir>  (a zip, or a folder of the CSV files)
 *   npm run generate-cnf-dataset -- --table-only       (no download: from the committed public file)
 *
 * Writes `public/data/cnf/cnf-<version>.json` (served by musclog.app, like the exercise photos),
 * `data/cnfDataset.json`, the manifest the app pins (version, URL, size, SHA-256), and
 * `data/cnfFoodTable.json` with `data/cnfFoodNamesEnUs.json` (bundled in native builds). The output is
 * deterministic: the same source gives byte-identical files. To publish a new edition or change the
 * transformation, bump `REVISION` (or `EDITION` and `SOURCE_*`), regenerate, and keep the previous
 * data file in `public/data/cnf/` for as long as released apps still pin it.
 *
 * Which nutrients are kept, and what they are called in the app, is `data/cnfNutrients.json`.
 */

const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { unzipSync } = require('fflate');

const {
  buildCnfDataset,
  buildCnfFoodTable,
  serializeCnfDataset,
  serializeCnfFoodTable,
} = require('./lib/cnfDataset');
const nutrients = require('../data/cnfNutrients.json');

const ROOT = path.join(__dirname, '..');
const OUTPUT_DIR = path.join(ROOT, 'public', 'data', 'cnf');
const MANIFEST_FILE = path.join(ROOT, 'data', 'cnfDataset.json');
const FOOD_TABLE_FILE = path.join(ROOT, 'data', 'cnfFoodTable.json');
const FOOD_NAMES_FILE = path.join(ROOT, 'data', 'cnfFoodNamesEnUs.json');

const EDITION = '2026';
const REVISION = 1;
const PUBLIC_BASE_URL = 'https://musclog.app/data/cnf';
const SOURCE = {
  url: 'https://open.canada.ca/data/dataset/1b6139bd-ed7e-4043-bc28-ff00e10f3109/resource/019f2a90-e3a9-489d-b6e1-f74f4ba1d006/download/cnf_fcen_all-files-data_2026.zip',
  sha256: 'f5faad8977ee6bbdd9d69c8649077cacd87d8658ad200509a4047db1e29edcdd',
  licence: 'Open Government Licence - Canada',
  licenceUrl: 'https://open.canada.ca/en/open-government-licence-canada',
};

const TABLE_FILES = {
  foodName: 'Food_Name.csv',
  foodGroup: 'CNF_Food_Group.csv',
  nutrientName: 'Nutrient_Name.csv',
  nutrientAmount: 'Nutrient_Amount.csv',
  measureName: 'Measure_Name.csv',
  measureWeight: 'Measure_Weight_Conversion.csv',
};

function sha256(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function readTablesFromZip(zipBytes) {
  const wanted = new Map(Object.values(TABLE_FILES).map((name) => [name.toLowerCase(), name]));
  const entries = unzipSync(zipBytes, {
    filter: (file) => wanted.has(path.basename(file.name).toLowerCase()),
  });
  const byName = new Map(
    Object.entries(entries).map(([name, bytes]) => [path.basename(name).toLowerCase(), bytes])
  );

  return Object.fromEntries(
    Object.entries(TABLE_FILES).map(([key, name]) => {
      const bytes = byName.get(name.toLowerCase());
      if (!bytes) {
        throw new Error(`${name} is not in the CNF zip`);
      }

      return [key, new TextDecoder('utf-8').decode(bytes)];
    })
  );
}

function readTablesFromDirectory(directory) {
  return Object.fromEntries(
    Object.entries(TABLE_FILES).map(([key, name]) => {
      const file = fs
        .readdirSync(directory)
        .find((candidate) => candidate.toLowerCase() === name.toLowerCase());
      if (!file) {
        throw new Error(`${name} is not in ${directory}`);
      }

      return [key, fs.readFileSync(path.join(directory, file), 'utf8')];
    })
  );
}

async function loadSource(sourceArgument) {
  if (sourceArgument && fs.statSync(sourceArgument).isDirectory()) {
    return readTablesFromDirectory(sourceArgument);
  }

  let zipBytes;
  if (sourceArgument) {
    zipBytes = fs.readFileSync(sourceArgument);
  } else {
    const response = await fetch(SOURCE.url);
    if (!response.ok) {
      throw new Error(`Downloading the CNF zip failed: HTTP ${response.status}`);
    }

    zipBytes = Buffer.from(await response.arrayBuffer());
    fs.writeFileSync(path.join(os.tmpdir(), 'cnf-source.zip'), zipBytes);
  }

  const digest = sha256(zipBytes);
  if (digest !== SOURCE.sha256) {
    throw new Error(
      `The CNF zip has SHA-256 ${digest}, expected ${SOURCE.sha256}. If Health Canada published a new file, review the change and update SOURCE.`
    );
  }

  return readTablesFromZip(zipBytes);
}

function generateFrom(tables) {
  const { dataset, skippedWithoutNutrition } = buildCnfDataset(tables, {
    nutrients,
    edition: EDITION,
  });
  const text = serializeCnfDataset(dataset);
  const version = `${EDITION}.${REVISION}`;
  const file = `cnf-${version}.json`;
  const manifest = {
    edition: EDITION,
    version,
    file,
    url: `${PUBLIC_BASE_URL}/${file}`,
    bytes: Buffer.byteLength(text),
    sha256: sha256(text),
    foodCount: dataset.foods.length,
    source: SOURCE,
  };

  return { text, file, manifest, skippedWithoutNutrition };
}

function foodTableFiles(dataset) {
  return serializeCnfFoodTable(buildCnfFoodTable(dataset));
}

function foodTableFilesFromPublished() {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_FILE, 'utf8'));
  const bytes = fs.readFileSync(path.join(OUTPUT_DIR, manifest.file));
  const digest = sha256(bytes);
  if (digest !== manifest.sha256) {
    throw new Error(`${manifest.file} has SHA-256 ${digest}, expected ${manifest.sha256}`);
  }

  return foodTableFiles(JSON.parse(bytes.toString('utf8')));
}

function writeFoodTableFiles({ tableText, namesText }) {
  fs.writeFileSync(FOOD_TABLE_FILE, tableText);
  fs.writeFileSync(FOOD_NAMES_FILE, namesText);
}

async function generate({ source } = {}) {
  const result = generateFrom(await loadSource(source));
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUTPUT_DIR, result.file), result.text);
  fs.writeFileSync(MANIFEST_FILE, `${JSON.stringify(result.manifest, null, 2)}\n`);
  writeFoodTableFiles(foodTableFiles(JSON.parse(result.text)));
  return result;
}

module.exports = {
  EDITION,
  REVISION,
  SOURCE,
  foodTableFilesFromPublished,
  generate,
  generateFrom,
  sha256,
};

if (require.main === module && process.argv.includes('--table-only')) {
  try {
    writeFoodTableFiles(foodTableFilesFromPublished());
    console.log('Wrote data/cnfFoodTable.json and data/cnfFoodNamesEnUs.json');
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
} else if (require.main === module) {
  const index = process.argv.indexOf('--source');
  generate({ source: index >= 0 ? process.argv[index + 1] : undefined })
    .then(({ manifest, skippedWithoutNutrition }) => {
      console.log(
        `Wrote ${manifest.file}: ${manifest.foodCount} foods, ${(manifest.bytes / 1024).toFixed(0)} KB, SHA-256 ${manifest.sha256}`
      );
      if (skippedWithoutNutrition > 0) {
        console.log(`Left out ${skippedWithoutNutrition} food(s) with no nutrition values.`);
      }
    })
    .catch((error) => {
      console.error(error.message);
      process.exit(1);
    });
}
