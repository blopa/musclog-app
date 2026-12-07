#!/usr/bin/env node
/* eslint-disable no-undef */

const fs = require('fs');
const path = require('path');

const {
  MAX_REFERENCE_DENSITY,
  MIN_REFERENCE_DENSITY,
  buildOutputs,
  parseCsv,
} = require('./food-density/lib');

const ROOT = path.join(__dirname, '..');
const MATCHES_FILE = path.join(__dirname, 'food-density-matches.json');
const REFERENCES_FILE = path.join(ROOT, 'data', 'foodDensityReferences.json');
const FOUNDATION_FILE = path.join(ROOT, 'data', 'foundationFoodDensities.json');
const SEED_FILES = ['usda_foundation_foods.json', 'common_foundation_foods.json'];

function argValue(name) {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
}

function readSeedNames() {
  const names = new Map();
  for (const file of SEED_FILES) {
    for (const row of JSON.parse(fs.readFileSync(path.join(ROOT, 'data', file), 'utf8'))) {
      const id = String(row.external_id);
      if (!names.has(id)) {
        names.set(id, { name: row.name, description: row.description });
      }
    }
  }

  return names;
}

function main() {
  const srDir = argValue('--sr-dir');
  if (!srDir) {
    console.error(
      'Usage: node scripts/generate-food-densities.js --sr-dir <folder with food.csv and food_portion.csv from the FoodData Central SR Legacy CSV download> [--report]'
    );
    process.exit(1);
  }

  const matches = JSON.parse(fs.readFileSync(MATCHES_FILE, 'utf8'));
  const seedNames = readSeedNames();
  for (const entry of matches.foundationFoods) {
    if (!seedNames.has(String(entry.externalId))) {
      throw new Error(`Foundation food ${entry.externalId} is not in the seed files`);
    }
  }

  const portionRows = parseCsv(fs.readFileSync(path.join(srDir, 'food_portion.csv'), 'utf8'));
  const foodRows = parseCsv(fs.readFileSync(path.join(srDir, 'food.csv'), 'utf8'));
  const outputs = buildOutputs(matches, portionRows, foodRows);

  const everyValue = [
    ...outputs.references.references.map((reference) => [reference.key, reference.gramsPerMl]),
    ...Object.entries(outputs.foundationDensities).map(([id, value]) => [id, value.gramsPerMl]),
  ];
  for (const [label, value] of everyValue) {
    if (!(value >= MIN_REFERENCE_DENSITY && value <= MAX_REFERENCE_DENSITY)) {
      throw new Error(
        `${label}: ${value} g/ml is outside ${MIN_REFERENCE_DENSITY}-${MAX_REFERENCE_DENSITY}`
      );
    }
  }

  fs.writeFileSync(REFERENCES_FILE, `${JSON.stringify(outputs.references, null, 2)}\n`);
  fs.writeFileSync(FOUNDATION_FILE, `${JSON.stringify(outputs.foundationDensities, null, 2)}\n`);

  if (process.argv.includes('--report')) {
    const descriptions = new Map(foodRows.map((row) => [String(row.fdc_id), row.description]));
    for (const reference of outputs.references.references) {
      console.log(`reference ${reference.key}: ${reference.gramsPerMl} g/ml`);
    }

    for (const [id, value] of Object.entries(outputs.foundationDensities)) {
      const seed = seedNames.get(id);
      console.log(
        `${id} | ${seed.name} | seed says "${seed.description}" | SR ${value.srLegacyFdcId} "${descriptions.get(String(value.srLegacyFdcId))}" | ${value.gramsPerMl} g/ml`
      );
    }
  }

  console.log(
    `Wrote ${outputs.references.references.length} references and ${Object.keys(outputs.foundationDensities).length} foundation densities.`
  );
}

main();
