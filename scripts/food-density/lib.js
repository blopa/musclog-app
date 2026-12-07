const ML_PER_MEASURE = {
  cup: 236.588,
  tbsp: 14.7868,
  tsp: 4.92892,
  'fl oz': 29.5735,
};

const MEASURE_ALIASES = {
  cup: 'cup',
  cups: 'cup',
  tbsp: 'tbsp',
  tablespoon: 'tbsp',
  tablespoons: 'tbsp',
  tsp: 'tsp',
  teaspoon: 'tsp',
  teaspoons: 'tsp',
  'fl oz': 'fl oz',
};

const PLAIN_MODIFIERS = new Set(['cup', 'tbsp', 'tablespoon', 'tsp', 'teaspoon', 'fl oz']);
const MEASURE_PATTERN = /^(cups|cup|tablespoons|tablespoon|tbsp|teaspoons|teaspoon|tsp|fl oz)\b/;

const MIN_REFERENCE_DENSITY = 0.05;
const MAX_REFERENCE_DENSITY = 2;

function parseCsvLine(line) {
  const fields = [];
  let current = '';
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (quoted) {
      if (char === '"' && line[index + 1] === '"') {
        current += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        current += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      fields.push(current);
      current = '';
    } else {
      current += char;
    }
  }

  fields.push(current);
  return fields;
}

function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter((line) => line.length > 0);
  if (lines.length === 0) {
    return [];
  }

  const header = parseCsvLine(lines[0]);
  return lines.slice(1).map((line) => {
    const values = parseCsvLine(line);
    return Object.fromEntries(header.map((name, index) => [name, values[index] ?? '']));
  });
}

function normalizeModifier(modifier) {
  return String(modifier ?? '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+,/g, ',')
    .trim();
}

function parsePortion(row) {
  const normalized = normalizeModifier(row.modifier);
  const match = MEASURE_PATTERN.exec(normalized);
  if (!match) {
    return null;
  }

  const measure = MEASURE_ALIASES[match[1]];
  const amount = Number.parseFloat(row.amount);
  const grams = Number.parseFloat(row.gram_weight);
  if (!measure || !(amount > 0) || !(grams > 0)) {
    return null;
  }

  return {
    fdcId: String(row.fdc_id),
    modifier: normalized,
    measure,
    amount,
    grams,
    gramsPerMl: grams / (amount * ML_PER_MEASURE[measure]),
  };
}

function groupPortionsByFood(portionRows) {
  const byFood = new Map();
  for (const row of portionRows) {
    const portion = parsePortion(row);
    if (!portion) {
      continue;
    }

    byFood.set(portion.fdcId, [...(byFood.get(portion.fdcId) ?? []), portion]);
  }

  return byFood;
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function round3(value) {
  return Math.round(value * 1000) / 1000;
}

function selectPortions(portions, modifiers) {
  if (modifiers && modifiers.length > 0) {
    const wanted = new Set(modifiers.map(normalizeModifier));
    return portions.filter((portion) => wanted.has(portion.modifier));
  }

  return portions.filter((portion) => PLAIN_MODIFIERS.has(portion.modifier));
}

function densityForFood(portions, modifiers) {
  const chosen = selectPortions(portions ?? [], modifiers);
  if (chosen.length === 0) {
    return null;
  }

  return {
    gramsPerMl: round3(median(chosen.map((portion) => portion.gramsPerMl))),
    portions: chosen.map(
      (portion) =>
        `${portion.amount} ${portion.measure}${portion.modifier === portion.measure ? '' : ` (${portion.modifier})`} = ${portion.grams} g`
    ),
  };
}

function buildReference(entry, portionsByFood, descriptions) {
  const sources = [];
  for (const fdcId of entry.fdcIds) {
    const found = densityForFood(portionsByFood.get(String(fdcId)), entry.modifiers);
    if (!found) {
      throw new Error(`Reference "${entry.key}": SR Legacy food ${fdcId} has no usable measure`);
    }

    sources.push({
      fdcId,
      description: descriptions.get(String(fdcId)) ?? '',
      gramsPerMl: found.gramsPerMl,
      portions: found.portions,
    });
  }

  return {
    key: entry.key,
    gramsPerMl: round3(median(sources.map((source) => source.gramsPerMl))),
    sources,
  };
}

function buildFoundationDensity(entry, portionsByFood) {
  const found = densityForFood(portionsByFood.get(String(entry.fdcId)), entry.modifiers);
  if (!found) {
    throw new Error(
      `Foundation food ${entry.externalId}: SR Legacy food ${entry.fdcId} has no usable measure`
    );
  }

  return { gramsPerMl: found.gramsPerMl, srLegacyFdcId: entry.fdcId };
}

function buildOutputs(matches, portionRows, foodRows) {
  const portionsByFood = groupPortionsByFood(portionRows);
  const descriptions = new Map(foodRows.map((row) => [String(row.fdc_id), row.description]));

  const references = matches.references.map((entry) =>
    buildReference(entry, portionsByFood, descriptions)
  );
  const foundationDensities = {};
  for (const entry of matches.foundationFoods) {
    foundationDensities[entry.externalId] = buildFoundationDensity(entry, portionsByFood);
  }

  return {
    references: {
      source:
        'USDA FoodData Central, SR Legacy (April 2018), public domain (CC0). g/ml is the median of gram weight divided by the measure volume of each household measure named in scripts/food-density-matches.json.',
      references,
    },
    foundationDensities,
  };
}

module.exports = {
  MAX_REFERENCE_DENSITY,
  MIN_REFERENCE_DENSITY,
  ML_PER_MEASURE,
  buildOutputs,
  densityForFood,
  groupPortionsByFood,
  normalizeModifier,
  parseCsv,
  parseCsvLine,
  parsePortion,
};
