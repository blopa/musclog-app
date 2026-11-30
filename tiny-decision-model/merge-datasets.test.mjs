import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const script = fileURLToPath(new URL('./merge-datasets.mjs', import.meta.url));

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'merge-datasets-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.copyFileSync(script, path.join(root, 'merge-datasets.mjs'));
  for (const [dir, files] of Object.entries({
    'add_note/en': {
      'a.jsonl': '{"text":"Hello!","id":1}\n',
      'b.jsonl': '{"text":"hello","id":2}\n',
    },
    'add_note/es': { 'a.jsonl': '{"text":"Hola"}\n' },
    'ask_coach/en': { 'a.jsonl': '{"text":"Help"}\n' },
  })) {
    fs.mkdirSync(path.join(root, dir), { recursive: true });
    for (const [name, contents] of Object.entries(files)) {
      fs.writeFileSync(path.join(root, dir, name), contents);
    }
  }

  fs.mkdirSync(path.join(root, 'empty'));
  // Code beside the datasets, not a tool: merge-datasets must skip the 'training' folder.
  fs.mkdirSync(path.join(root, 'training/eval'), { recursive: true });
  fs.mkdirSync(path.join(root, 'training/work'), { recursive: true });
  fs.writeFileSync(path.join(root, 'training/eval/cases.json'), '[]');
  fs.writeFileSync(path.join(root, 'training/work/x.jsonl'), '{"text":"x"}\n');
  return root;
}

const execFileAsync = promisify(execFile);

function run(root, ...args) {
  return execFileAsync(process.execPath, [path.join(root, 'merge-datasets.mjs'), ...args], {
    cwd: os.tmpdir(),
  });
}

function read(root, file) {
  return JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
}

test('no argument merges every action and language separately from any cwd', async (t) => {
  const root = fixture(t);
  await run(root);
  assert.deepEqual(read(root, 'add_note/en.json'), [{ text: 'Hello!', id: 1 }]);
  assert.deepEqual(read(root, 'add_note/es.json'), [{ text: 'Hola' }]);
  assert.deepEqual(read(root, 'ask_coach/en.json'), [{ text: 'Help' }]);
  await run(root);
  assert.deepEqual(read(root, 'add_note/en.json'), [{ text: 'Hello!', id: 1 }]);
});

test('an action argument only merges that action', async (t) => {
  const root = fixture(t);
  await run(root, 'add_note');
  assert.ok(fs.existsSync(path.join(root, 'add_note/en.json')));
  assert.ok(fs.existsSync(path.join(root, 'add_note/es.json')));
  assert.ok(!fs.existsSync(path.join(root, 'ask_coach/en.json')));
});

test('an invalid action fails', async (t) => {
  const root = fixture(t);
  await assert.rejects(run(root, 'missing'));
});

test('the training folder is code, not a tool, so it is never merged', async (t) => {
  const root = fixture(t);
  await run(root);
  assert.ok(!fs.existsSync(path.join(root, 'training/eval.json')));
  assert.ok(!fs.existsSync(path.join(root, 'training/work.json')));
  assert.ok(!fs.existsSync(path.join(root, 'training.json')));
  await assert.rejects(run(root, 'training'));
});
