/**
 * Pure half of `scripts/generate-cnf-dataset.js`: turns the Canadian Nutrient File's relational
 * CSV files into the compact dataset the app downloads (`public/data/cnf/`). Nothing here reads a
 * file or the network, so a test can feed it fixtures.
 *
 * Nutrient values are carried over exactly as published (no rounding): the CNF's terms allow
 * expressing a value per serving but not changing it.
 */

const DATASET_FORMAT = 1;
const SOURCE_CREDIT = 'Canadian Nutrient File, Health Canada';
const LICENCE = 'Open Government Licence - Canada';
const LICENCE_URL = 'https://open.canada.ca/en/open-government-licence-canada';
const MODIFICATION_NOTICE =
  'Converted by Musclog from the official CSV files: food names, 37 of the 173 nutrients and the user-defined serving weights, with nutrient values unchanged. Not an official version; not affiliated with or endorsed by Health Canada.';
const FOOD_TABLE_NOTICE =
  'Shortened by Musclog from the official CSV files for estimates made on the phone: 21 of the 173 nutrients, rounded to 3 significant digits, without baby food. Not an official version; not affiliated with or endorsed by Health Canada.';
const FOOD_TABLE_NUTRIENTS = [
  208, 203, 205, 204, 291, 606, 269, 307, 306, 301, 303, 304, 309, 401, 323, 320, 328, 430, 418,
  431, 432,
];
const BABY_FOOD_GROUP = 3;
const USER_DEFINED_MEASURE = '6';
const HUNDRED_GRAMS = /^100\s*g$/i;

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  const source = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;

  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];

    if (quoted) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[i + 1] === '\n') {
        i += 1;
      }

      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }

  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.length > 1 || r[0] !== '');
}

function readTable(text, requiredColumns) {
  const [header, ...rows] = parseCsv(text);
  const missing = requiredColumns.filter((column) => !header.includes(column));
  if (missing.length > 0) {
    throw new Error(`CNF file is missing column(s): ${missing.join(', ')}`);
  }

  return rows.map((cells) =>
    Object.fromEntries(header.map((column, index) => [column, (cells[index] ?? '').trim()]))
  );
}

function numberOrNull(text) {
  if (text === '') {
    return null;
  }

  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

function compareText(a, b) {
  if (a === b) {
    return 0;
  }

  return a < b ? -1 : 1;
}

function buildMeasures(foodMeasures, measureNames) {
  const seen = new Set();
  const measures = [];

  for (const row of foodMeasures) {
    const weight = numberOrNull(row.Measure_Weight_Conversion);
    const name = measureNames.get(row.Measure_Code);
    if (row.Measure_Type_Code !== USER_DEFINED_MEASURE || weight === null || weight <= 0 || !name) {
      continue;
    }

    if (HUNDRED_GRAMS.test(name.en) && weight === 100) {
      continue;
    }

    const key = `${name.en}|${weight}`;
    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    measures.push([name.en, name.fr, weight]);
  }

  return measures.sort((a, b) => a[2] - b[2] || compareText(a[0], b[0]));
}

function buildCnfDataset(tables, { nutrients, edition }) {
  const foodRows = readTable(tables.foodName, [
    'Food_Code',
    'Food_Description_EN',
    'Food_Description_FR',
    'Alternate_Description_EN',
    'Alternate_Description_FR',
    'CNF_Food_Group_Code',
    'Comment_EN',
    'Comment_FR',
  ]);
  const groupRows = readTable(tables.foodGroup, [
    'CNF_Food_Group_Code',
    'CNF_Food_Group_Description_EN',
    'CNF_Food_Group_Description_FR',
  ]);
  const nutrientNameRows = readTable(tables.nutrientName, ['Nutrient_Code', 'Nutrient_Unit']);
  const amountRows = readTable(tables.nutrientAmount, [
    'Food_Code',
    'Nutrient_Code',
    'Nutrient_Amount',
  ]);
  const measureNameRows = readTable(tables.measureName, [
    'Measure_Code',
    'Measure_Description_and_Unit_EN',
    'Measure_Description_and_Unit_FR',
  ]);
  const measureRows = readTable(tables.measureWeight, [
    'Food_Code',
    'Measure_Type_Code',
    'Measure_Code',
    'Measure_Weight_Conversion',
  ]);

  const unitByCode = new Map(nutrientNameRows.map((r) => [r.Nutrient_Code, r.Nutrient_Unit]));
  for (const { code, unit } of nutrients) {
    if (unitByCode.get(String(code)) !== unit) {
      throw new Error(
        `CNF nutrient ${code} is published in "${unitByCode.get(String(code))}", expected "${unit}"`
      );
    }
  }

  const columnByCode = new Map(nutrients.map(({ code }, index) => [String(code), index]));
  const valuesByFood = new Map();
  for (const row of amountRows) {
    const column = columnByCode.get(row.Nutrient_Code);
    const value = numberOrNull(row.Nutrient_Amount);
    if (column === undefined || value === null) {
      continue;
    }

    let values = valuesByFood.get(row.Food_Code);
    if (!values) {
      values = nutrients.map(() => null);
      valuesByFood.set(row.Food_Code, values);
    }

    values[column] = value;
  }

  const measureNames = new Map(
    measureNameRows.map((r) => [
      r.Measure_Code,
      { en: r.Measure_Description_and_Unit_EN, fr: r.Measure_Description_and_Unit_FR },
    ])
  );
  const measuresByFood = new Map();
  for (const row of measureRows) {
    const list = measuresByFood.get(row.Food_Code) ?? [];
    list.push(row);
    measuresByFood.set(row.Food_Code, list);
  }

  const coreColumns = ['calories', 'protein', 'fat', 'carbs']
    .map((field) => nutrients.findIndex((n) => n.field === field))
    .filter((index) => index >= 0);
  const groups = groupRows
    .map((r) => [
      Number(r.CNF_Food_Group_Code),
      r.CNF_Food_Group_Description_EN,
      r.CNF_Food_Group_Description_FR,
    ])
    .sort((a, b) => a[0] - b[0]);

  const foods = [];
  let skippedWithoutNutrition = 0;
  for (const row of foodRows) {
    const values = valuesByFood.get(row.Food_Code);
    if (!values || coreColumns.every((index) => values[index] === null)) {
      skippedWithoutNutrition += 1;
      continue;
    }

    foods.push([
      Number(row.Food_Code),
      row.Food_Description_EN,
      row.Food_Description_FR,
      row.Alternate_Description_EN,
      row.Alternate_Description_FR,
      Number(row.CNF_Food_Group_Code) || 0,
      row.Comment_EN,
      row.Comment_FR,
      values,
      buildMeasures(measuresByFood.get(row.Food_Code) ?? [], measureNames),
    ]);
  }

  foods.sort((a, b) => a[0] - b[0]);

  return {
    dataset: {
      format: DATASET_FORMAT,
      edition,
      source: `${SOURCE_CREDIT}, ${edition}`,
      licence: LICENCE,
      licenceUrl: LICENCE_URL,
      notice: MODIFICATION_NOTICE,
      nutrients: nutrients.map(({ code }) => code),
      groups,
      foods,
    },
    skippedWithoutNutrition,
  };
}

function serializeCnfDataset(dataset) {
  const { foods, ...rest } = dataset;
  const head = JSON.stringify(rest).slice(0, -1);
  return `${head},"foods":[\n${foods.map((food) => JSON.stringify(food)).join(',\n')}\n]}\n`;
}

function buildCnfFoodTable(dataset) {
  const columns = FOOD_TABLE_NUTRIENTS.map((code) => {
    const column = dataset.nutrients.indexOf(code);
    if (column < 0) {
      throw new Error(`The CNF dataset has no nutrient ${code}`);
    }

    return column;
  });
  const foods = {};

  for (const [code, , , , , group, , , values] of dataset.foods) {
    if (group === BABY_FOOD_GROUP) {
      continue;
    }

    foods[code] = columns.map((column) =>
      values[column] === null ? null : Number(values[column].toPrecision(3))
    );
  }

  const { edition, source, licence, licenceUrl } = dataset;

  return {
    edition,
    source,
    licence,
    licenceUrl,
    notice: FOOD_TABLE_NOTICE,
    nutrients: FOOD_TABLE_NUTRIENTS,
    foods,
  };
}

/** JSON with one line per entry in each of `keys`, so a regenerated file diffs entry by entry. */
function serializeOneEntryPerLine(document, ...keys) {
  const rest = Object.entries(document).filter(([key]) => !keys.includes(key));
  const head = JSON.stringify(Object.fromEntries(rest)).slice(0, -1);
  const sections = keys.map((key) => {
    const lines = Object.entries(document[key]).map(
      ([entry, value]) => `${JSON.stringify(entry)}:${JSON.stringify(value)}`
    );
    const body = lines.length > 0 ? `\n${lines.join(',\n')}\n` : '';

    return `${JSON.stringify(key)}:{${body}}`;
  });

  return `${head},${sections.join(',\n')}}\n`;
}

function serializeCnfFoodTable(table) {
  return serializeOneEntryPerLine(table, 'foods');
}

module.exports = {
  BABY_FOOD_GROUP,
  DATASET_FORMAT,
  FOOD_TABLE_NUTRIENTS,
  SOURCE_CREDIT,
  buildCnfDataset,
  buildCnfFoodTable,
  parseCsv,
  serializeOneEntryPerLine,
  serializeCnfDataset,
  serializeCnfFoodTable,
};
