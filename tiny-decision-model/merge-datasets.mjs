import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const selectedTool = process.argv[2];

function directories(dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

// 'training' holds the code that builds the datasets, not a tool's sentences.
const NOT_TOOLS = new Set(['training']);
const availableTools = directories(root).filter((name) => !NOT_TOOLS.has(name));
if (selectedTool && !availableTools.includes(selectedTool)) {
  console.error(`Unknown tool: ${selectedTool}`);
  process.exit(1);
}

function normalize(text) {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

for (const tool of selectedTool ? [selectedTool] : availableTools) {
  const toolDir = path.join(root, tool);
  for (const language of directories(toolDir)) {
    const languageDir = path.join(toolDir, language);
    const files = fs
      .readdirSync(languageDir)
      .filter((file) => file.endsWith('.jsonl'))
      .sort();
    const seen = new Map();
    let total = 0;

    console.log(`\n${tool}/${language}:`);
    for (const file of files) {
      const entries = fs
        .readFileSync(path.join(languageDir, file), 'utf8')
        .replace(/^\uFEFF/, '')
        .split(/\r?\n/)
        .filter((line) => line.trim())
        .map((line) => JSON.parse(line));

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
    const output = path.join(toolDir, `${language}.json`);
    fs.writeFileSync(output, JSON.stringify(merged, null, 2));
    console.log(`Total:      ${total}`);
    console.log(`Duplicates: ${total - merged.length}`);
    console.log(`Unique:     ${merged.length}`);
    console.log(`Saved to:   ${output}`);
  }
}
