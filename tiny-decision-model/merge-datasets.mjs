import fs from 'node:fs';
import path from 'node:path';

const tool = process.argv[2];

if (!tool) {
  console.error('Usage: node merge.mjs <tool>');
  process.exit(1);
}

const files = fs.readdirSync(tool)
    .filter(file => file.endsWith('.jsonl'))
    .sort();

const seen = new Map();
let total = 0;

function normalize(text) {
  return text
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, '')
      .replace(/\s+/g, ' ')
      .trim();
}

for (const file of files) {
  const entries = fs.readFileSync(path.join(tool, file), 'utf8')
      .replace(/^\uFEFF/, '')
      .split(/\r?\n/)
      .filter(line => line.trim())
      .map(line => JSON.parse(line));

  console.log(`${file}: ${entries.length} sentences`);
  total += entries.length;

  for (const entry of entries) {
    const key = normalize(entry.text);

    if (!seen.has(key)) {
      seen.set(key, entry);
    }
  }
}

const merged = [...seen.values()];
const output = `${tool}.json`;

fs.writeFileSync(output, JSON.stringify(merged, null, 2));

console.log(`\nTotal:      ${total}`);
console.log(`Duplicates: ${total - merged.length}`);
console.log(`Unique:     ${merged.length}`);
console.log(`Saved to:   ${output}`);