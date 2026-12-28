// Ports the bundled food datasets into hardcoded, ROM-banked C tables.
//
// Two datasets are emitted, each into its own 16 KB ROM bank because neither the
// combined set nor the common set on its own fits a single bank:
//   - data/usda_foundation_foods.json -> foundation_foods.{c,h}  (bank 2, ~10 KB)
//   - data/common_foundation_foods.json -> common_foods.{c,h}    (bank 3, ~8 KB)
//
// For every food only the fields the tracker needs are kept, all per 100 g:
//   - name (USDA uses the generic `description`, e.g. "Lettuce, leaf, green, raw";
//     the common set uses `name`, e.g. "Pizza Margherita", as its `description`
//     is a verbose sentence)
//   - energy (kcal)
//   - protein, total fat, carbohydrate, fiber (grams)
//
// Macros are stored as decigrams (0.1 g resolution) in uint16 to keep the tables
// compact while preserving one decimal of precision; energy is stored as whole kcal
// in uint16. Both tables share the foundation_food_t struct (defined in
// foundation_foods.h); common_foods.h includes it for the type.
//
// food_db.c reads both tables behind a single global index space: USDA occupies
// indices 0..FOUNDATION_FOOD_COUNT-1 and the common set is appended after it, so
// existing food-log references into the USDA range stay stable.
//
// The generated files are committed so the ROM build does not depend on the app
// seed JSON. Re-run with `npm run gb:gen-foods` if a dataset changes.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = join(fileURLToPath(import.meta.url), '..', '..', '..');
const dataDir = join(repoRoot, 'data');
const outDir = join(repoRoot, 'gameboy', 'src', 'generated');
mkdirSync(outDir, { recursive: true });

// Escape a name for a C string literal.
function cString(name) {
  return name.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

// These USDA rows had no usable numbers when the cartridge's food positions were frozen. The common
// foods follow the USDA table in one index space, so adding one now would shift every common index
// that save files and optical shares already store.
const LEFT_OUT_WHEN_FROZEN = new Set([
  '569064',
  '2375018',
  '2423541',
  '2460077',
  '2274736',
  '2466144',
  '2452675',
  '2369392',
  '2291370',
]);

const MAX_KCAL_PER_100G = 950;
const MAX_GRAMS_PER_100G = 100;

const numberFromField = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
};
const decigrams = (g) => Math.max(0, Math.round((g ?? 0) * 10));

function validFoodRow(food, nameField) {
  const name = food[nameField];
  const kcal = numberFromField(food.kcal);
  const protein = numberFromField(food.protein);
  const fat = numberFromField(food.fat);
  const carbs = numberFromField(food.carbs);
  const fiber = numberFromField(food.fiber);
  const reasons = [];

  if (LEFT_OUT_WHEN_FROZEN.has(String(food.external_id))) {
    reasons.push('left out of the frozen food list');
  }

  if (typeof name !== 'string' || name.trim().length === 0) reasons.push('missing name');
  for (const [field, value] of [
    ['kcal', kcal],
    ['protein', protein],
    ['fat', fat],
    ['carbs', carbs],
    ['fiber', fiber],
  ]) {
    if (value === undefined) reasons.push(`missing ${field}`);
    else if (value < 0) reasons.push(`negative ${field}`);
  }

  if (reasons.length === 0) {
    if (kcal > MAX_KCAL_PER_100G) reasons.push(`kcal > ${MAX_KCAL_PER_100G}`);
    for (const [field, value] of [
      ['protein', protein],
      ['fat', fat],
      ['carbs', carbs],
      ['fiber', fiber],
    ]) {
      if (value > MAX_GRAMS_PER_100G) reasons.push(`${field} > ${MAX_GRAMS_PER_100G}g`);
    }
    if (fiber > carbs) reasons.push('fiber > carbs');
    if (kcal === 0 && protein === 0 && fat === 0 && carbs === 0 && fiber === 0) {
      reasons.push('empty macro row');
    }
  }

  return {
    ok: reasons.length === 0,
    reasons,
    row: {
      name: cString(String(name ?? '')),
      externalId: String(food.external_id ?? ''),
      kcal: Math.round(kcal ?? 0),
      protein: decigrams(protein),
      fat: decigrams(fat),
      carbs: decigrams(carbs),
      fiber: decigrams(fiber),
    },
  };
}

function toRows(foods, nameField, srcName) {
  const rows = [];
  const skipped = [];

  foods.forEach((food, index) => {
    const result = validFoodRow(food, nameField);
    if (result.ok) rows.push(result.row);
    else
      skipped.push({
        index,
        name: food[nameField] || food.description || food.name || '<unnamed>',
        reasons: result.reasons,
      });
  });

  if (skipped.length > 0) {
    console.warn(`Quarantined ${skipped.length} invalid rows from ${srcName}:`);
    for (const item of skipped) {
      console.warn(`  [${item.index}] ${item.name}: ${item.reasons.join(', ')}`);
    }
  }

  return rows;
}

function rowLiterals(rows) {
  return rows
    .map(
      (r) => `    { "${r.name}", ${r.kcal}u, ${r.protein}u, ${r.fat}u, ${r.carbs}u, ${r.fiber}u },`
    )
    .join('\n');
}

// Emit a .{c,h} pair for one dataset.
//   srcName     basename of the source JSON (for provenance comments)
//   nameField   JSON field used as the displayed name
//   array       C array symbol name
//   countMacro  preprocessor count macro (e.g. FOUNDATION_FOOD_COUNT)
//   bankMacro   preprocessor bank macro (e.g. FOUNDATION_FOODS_BANK)
//   bank        ROM bank number
//   guard       header include guard
//   base        output basename (e.g. "foundation_foods")
//   defineStruct  true for the file that owns the foundation_food_t typedef
function emitDataset({
  srcName,
  nameField,
  array,
  countMacro,
  bankMacro,
  bank,
  guard,
  base,
  defineStruct,
}) {
  const srcJson = join(dataDir, srcName);
  console.log(`Reading ${srcJson} ...`);
  const rows = toRows(JSON.parse(readFileSync(srcJson, 'utf8')), nameField, srcName);
  const count = rows.length;

  const structBlock = defineStruct
    ? `/* One bundled food, all values per 100 g.
 * Macros are decigrams (0.1 g resolution); energy is whole kcal. */
typedef struct {
    const char *name;
    uint16_t kcal;        /* energy, kcal */
    uint16_t protein_dg;  /* protein, decigrams (0.1 g) */
    uint16_t fat_dg;      /* total fat, decigrams (0.1 g) */
    uint16_t carbs_dg;    /* carbohydrate by difference, decigrams (0.1 g) */
    uint16_t fiber_dg;    /* dietary fiber, decigrams (0.1 g) */
} foundation_food_t;
`
    : `#include "foundation_foods.h" /* for foundation_food_t */
`;

  const header = `/* Auto-generated by gameboy/tools/gen-foundation-foods.mjs — do not edit by hand. */
/* Source: data/${srcName}. */
#ifndef ${guard}
#define ${guard}

#include <stdint.h>

${structBlock}
#define ${countMacro} ${count}u

/* The table and its name strings live in this ROM bank. Callers must
 * SWITCH_ROM(${bankMacro}) before dereferencing the array. */
#define ${bankMacro} ${bank}

extern const foundation_food_t ${array}[${countMacro}];

#endif /* ${guard} */
`;

  const body = `/* Auto-generated by gameboy/tools/gen-foundation-foods.mjs — do not edit by hand. */
/* Source: data/${srcName}. */
#pragma bank ${bank}
#include "${base}.h"

const foundation_food_t ${array}[${countMacro}] = {
${rowLiterals(rows)}
};
`;

  writeFileSync(join(outDir, `${base}.h`), header);
  writeFileSync(join(outDir, `${base}.c`), body);
  console.log(`Wrote ${base}.{c,h} (${count} foods, bank ${bank}).`);
  return rows;
}

/**
 * Reconcile the frozen `foodExternalIds` wire contract with the tables just emitted.
 *
 * A food's position in the global index space is its IDENTITY on two wires at once: a cartridge
 * `.sav` stores a logged food as that index, and `SHARE DAY` sends the same index. So the list is
 * append-only — changing an existing entry re-points every save file and every past share at a
 * different food. Appending is fine (a receiver that has never heard of an index falls back to the
 * food tuple the cartridge sends alongside it).
 *
 * The app reads this list in `utils/optical/gameBoyFoodMapping.ts` to resolve an index back to the
 * seed row it already owns, which is what makes a shared day dedupe against the receiver's own
 * catalogue instead of creating near-duplicates from 16-char truncated names.
 */
function reconcileFoodIdentities(rows) {
  const externalIds = rows.map((row) => row.externalId);

  // Only "every index names something" is required. Two indices MAY carry the same external_id —
  // the USDA set ships a few rows that differ in `description` but describe one underlying food
  // (e.g. 578455, "Egg, whole, raw, frozen, pasteurized" and "Eggs, Grade A, Large") — and both
  // resolving to the receiver's single copy of that food is the wanted outcome, not a collision.
  const missing = externalIds.filter((id) => !id).length;
  if (missing > 0) {
    throw new Error(
      `${missing} bundled foods have no external_id; the wire contract needs one per food.`
    );
  }

  const protocolPath = join(dataDir, 'gameBoyOpticalProtocol.json');
  const protocol = JSON.parse(readFileSync(protocolPath, 'utf8'));
  const frozen = protocol.foodExternalIds ?? [];
  if (!Array.isArray(frozen)) {
    throw new Error('data/gameBoyOpticalProtocol.json has an invalid foodExternalIds list.');
  }

  const changed = frozen
    .map((id, index) =>
      externalIds[index] === id
        ? undefined
        : `#${index}: ${id} -> ${externalIds[index] ?? '<removed>'}`
    )
    .filter(Boolean);
  if (changed.length > 0) {
    throw new Error(
      'The bundled food tables changed an index that data/gameBoyOpticalProtocol.json has frozen. ' +
        'Cartridge save files and past optical shares reference these positions, so entries may only ' +
        `be appended, never reordered or removed:\n  ${changed.join('\n  ')}`
    );
  }

  if (frozen.length === externalIds.length) {
    console.log(`Food identity contract unchanged (${externalIds.length} entries).`);
    return;
  }

  protocol.foodExternalIds = externalIds;
  writeFileSync(protocolPath, `${JSON.stringify(protocol, null, 2)}\n`);
  console.log(
    `Appended ${externalIds.length - frozen.length} food identities to data/gameBoyOpticalProtocol.json.`
  );
}

const usdaRows = emitDataset({
  srcName: 'usda_foundation_foods.json',
  nameField: 'description',
  array: 'foundation_foods',
  countMacro: 'FOUNDATION_FOOD_COUNT',
  bankMacro: 'FOUNDATION_FOODS_BANK',
  bank: 2,
  guard: 'FOUNDATION_FOODS_H',
  base: 'foundation_foods',
  defineStruct: true,
});

const commonRows = emitDataset({
  srcName: 'common_foundation_foods.json',
  nameField: 'name',
  array: 'common_foods',
  countMacro: 'COMMON_FOOD_COUNT',
  bankMacro: 'COMMON_FOODS_BANK',
  bank: 3,
  guard: 'COMMON_FOODS_H',
  base: 'common_foods',
  defineStruct: false,
});
// food_db.c reads both tables behind one global index space: USDA first, the common set appended
// after it. The identity contract has to be built in exactly that order.
reconcileFoodIdentities([...usdaRows, ...commonRows]);
console.log(
  `Done: ${usdaRows.length + commonRows.length} foods total (USDA ${usdaRows.length} + common ${commonRows.length}).`
);
