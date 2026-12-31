#!/usr/bin/env node
/* global __dirname, __filename */
const fs = require('fs');
const path = require('path');
const createJiti = require('jiti');

const ROOT = path.join(__dirname, '..');
const OUTPUT = path.join(ROOT, 'data/databaseColumns.json');

function databaseColumns() {
  const { schema } = createJiti(__filename, { alias: { '@': ROOT } })(
    path.join(ROOT, 'database/schema.ts')
  );

  return Object.fromEntries(
    Object.keys(schema.tables)
      .sort()
      .map((table) => [
        table,
        Object.fromEntries(
          schema.tables[table].columnArray.map(({ name, type, isOptional }) => [
            name,
            isOptional ? `${type}?` : type,
          ])
        ),
      ])
  );
}

if (require.main === module) {
  fs.writeFileSync(OUTPUT, `${JSON.stringify(databaseColumns(), null, 2)}\n`);
  console.log(`[generate-database-columns] wrote ${path.relative(ROOT, OUTPUT)}`);
}

module.exports = { databaseColumns };
