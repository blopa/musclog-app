'use strict';

const fs = require('fs');
const path = require('path');

const DEFAULT_ROOT = path.resolve(process.cwd(), 'coach-context-model');
const LEGACY_FILE = /^batch-(\d+)\.jsonl$/;
const LIST_MARKER = /^(?:[-*]|\d+[.)])\s+/;
const SLIP_TRAILING_COMMA = 'trailing comma';
const SLIP_LIST_MARKER = 'list marker';
const SLIP_ARRAY_ITEM = 'JSON array item';

class UsageError extends Error {}

function usage(message) {
  return new UsageError(message);
}

function readSpec(root) {
  const file = path.join(root, 'sentenceSpec.json');
  if (!fs.existsSync(file)) {
    throw usage(`Missing ${file}`);
  }

  return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
}

function groupIds(spec) {
  return Object.keys(spec.groups);
}

function requireLanguage(spec, language) {
  if (!spec.languages[language]) {
    throw usage(`Unknown language "${language}". Known: ${Object.keys(spec.languages).join(', ')}`);
  }

  return language;
}

function requireGroup(spec, groupId) {
  if (!spec.groups[groupId]) {
    throw usage(`Unknown group "${groupId}". Known: ${groupIds(spec).join(', ')}`);
  }

  return groupId;
}

function planTarget(spec, language, kind, groupId) {
  const block = kind === 'test' ? spec.plan.test : spec.plan.train;
  const config = block[language] || block.other;
  if (!config) {
    return 0;
  }

  const base = kind === 'test' ? config.count : config.target;
  const byGroup = (kind === 'test' ? config.countByGroup : config.targetByGroup) || {};
  return Object.prototype.hasOwnProperty.call(byGroup, groupId) ? byGroup[groupId] : base;
}

function trainFolder(root, language, groupId) {
  return path.join(root, 'data', language, groupId);
}

function testFilePath(root, language, groupId) {
  return path.join(root, 'eval', language, `${groupId}.jsonl`);
}

function normalizeText(text) {
  return String(text)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function readLines(file) {
  const text = fs.readFileSync(file, 'utf8').replace(/^﻿/, '');
  return { text, lines: text.split(/\r?\n/).map((raw, index) => ({ lineNo: index + 1, raw })) };
}

function parseObject(text) {
  try {
    const value = JSON.parse(text);
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

function jsonlRows(file) {
  const rows = [];
  for (const { lineNo, raw } of readLines(file).lines) {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith('```')) {
      continue;
    }

    try {
      rows.push({ lineNo, row: JSON.parse(trimmed) });
    } catch {
      continue;
    }
  }

  return rows;
}

function labelsOf(row) {
  return row && Array.isArray(row.labels) ? row.labels : [];
}

function fitsRule(spec, groupId, labels) {
  const rule = spec.groups[groupId].labelRule;
  if (rule === 'single') {
    return labels.length === 1 && labels[0] === groupId;
  }

  if (rule === 'followUp') {
    return labels.length === 0;
  }

  return labels.length >= 2;
}

function labelsProblem(spec, groupId, labels) {
  const rule = spec.groups[groupId].labelRule;
  if (rule === 'single') {
    return labels.length === 1 && labels[0] === groupId
      ? null
      : `labels must be exactly ["${groupId}"]`;
  }

  if (rule === 'followUp') {
    return labels.length === 0 ? null : 'follow-up labels must be []';
  }

  return labels.length >= 2 && labels.length <= 3 ? null : 'multi labels need 2 or 3 labels';
}

function byName(a, b) {
  return a.name.localeCompare(b.name, 'en');
}

function trainFiles(spec, root, language) {
  const dir = path.join(root, 'data', language);
  const files = [];
  const problems = [];
  if (!fs.existsSync(dir)) {
    return { files, problems };
  }

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const legacy = entries
    .filter((entry) => !entry.isDirectory() && LEGACY_FILE.test(entry.name))
    .sort((a, b) => Number(LEGACY_FILE.exec(a.name)[1]) - Number(LEGACY_FILE.exec(b.name)[1]));
  for (const entry of legacy) {
    files.push({ name: entry.name, file: path.join(dir, entry.name), legacy: true, group: null });
  }

  for (const entry of entries.filter(
    (item) => !item.isDirectory() && item.name.endsWith('.jsonl')
  )) {
    if (!LEGACY_FILE.test(entry.name)) {
      problems.push(
        `data/${language}/${entry.name}: a training file must sit in its group folder, data/${language}/<group>/`
      );
    }
  }

  const groups = groupIds(spec);
  const folders = entries.filter((entry) => entry.isDirectory()).sort(byName);
  for (const folder of folders) {
    if (!groups.includes(folder.name)) {
      problems.push(
        `data/${language}/${folder.name}: not a known group folder (${groups.join(', ')})`
      );
      continue;
    }

    const folderPath = path.join(dir, folder.name);
    for (const name of fs
      .readdirSync(folderPath)
      .filter((item) => item.endsWith('.jsonl'))
      .sort()) {
      files.push({
        name: `${folder.name}/${name}`,
        file: path.join(folderPath, name),
        legacy: false,
        group: folder.name,
      });
    }
  }

  return { files, problems };
}

function trainedRows(spec, root, language) {
  return trainFiles(spec, root, language).files.flatMap((entry) =>
    jsonlRows(entry.file).map((item) => item.row)
  );
}

function nonBlankLines(file) {
  return readLines(file).lines.filter(({ raw }) => raw.trim() !== '').length;
}

function evalSentences(root, language) {
  const map = new Map();
  const add = (text, where) => {
    const key = normalizeText(text);
    if (key && !map.has(key)) {
      map.set(key, where);
    }
  };

  const json = path.join(root, 'eval', `${language}.json`);
  if (fs.existsSync(json)) {
    JSON.parse(fs.readFileSync(json, 'utf8').replace(/^﻿/, '')).forEach((row, index) =>
      add(row.text, `${path.relative(root, json)}#${index + 1}`)
    );
  }

  const dir = path.join(root, 'eval', language);
  if (fs.existsSync(dir)) {
    for (const name of fs
      .readdirSync(dir)
      .filter((n) => n.endsWith('.jsonl'))
      .sort()) {
      const file = path.join(dir, name);
      for (const { lineNo, row } of jsonlRows(file)) {
        add(row.text, `${path.relative(root, file)}:${lineNo}`);
      }
    }
  }

  return map;
}

function describePlan(spec, root, language) {
  const { files } = trainFiles(spec, root, language);
  const rows = trainedRows(spec, root, language);
  const groups = groupIds(spec).map((groupId) => {
    const target = planTarget(spec, language, 'train', groupId);
    const sentences = rows.filter((row) => fitsRule(spec, groupId, labelsOf(row))).length;
    const folderFiles = files
      .filter((entry) => entry.group === groupId)
      .map((entry) => ({ name: path.basename(entry.file), lines: nonBlankLines(entry.file) }));
    return {
      groupId,
      target,
      sentences,
      deficit: Math.max(0, target - sentences),
      files: folderFiles,
    };
  });
  const next = groups
    .filter((group) => group.deficit > 0)
    .sort((a, b) => b.deficit - a.deficit)
    .slice(0, 3)
    .map((group) => group.groupId);
  return { language, groups, next };
}

const LABEL_PLACEHOLDER_BY_RULE = {
  single: (groupId) => JSON.stringify([groupId]),
  followUp: () => '[]',
  multi: () => '[<the two or three label names, from the list above, that the message needs>]',
};

function buildPrompt(spec, groupId, language, test = false) {
  const group = spec.groups[groupId];
  const count = test ? planTarget(spec, language, 'test', groupId) : spec.plan.perReply;
  const lines = [
    spec.intro,
    '',
    spec.labelSummary,
    '',
    `LANGUAGE: ${spec.languages[language]}`,
    test ? `COUNT: ${count} sentences` : `COUNT: ${count} sentences in this reply`,
    '',
  ];
  const heading =
    { multi: 'THE MESSAGES YOU ARE WRITING', followUp: 'THE FRAGMENTS YOU ARE WRITING' }[
      group.labelRule
    ] || 'THE LABEL YOU ARE WRITING FOR';
  lines.push(heading, `${group.title}: ${group.definition}`, 'A message belongs here when it is:');
  lines.push(...group.belongs.map((item) => `  - ${item}`));
  lines.push('It does NOT belong here when it is:');
  lines.push(...group.notBelongs.map((item) => `  - ${item}`));
  if (group.illustrations && group.illustrations.length > 0) {
    lines.push(
      'English illustrations of the meaning (never translate them; invent new sentences):'
    );
    lines.push(...group.illustrations.map((item) => `  - ${item}`));
  }

  lines.push('', 'ANGLES (cover all of them, spread evenly)');
  lines.push(...Object.values(group.facets).map((item) => `  - ${item}`));

  const styleIds = group.styles || Object.keys(spec.styles);
  lines.push('', 'STYLES (mix all of them, spread evenly)');
  lines.push(...styleIds.map((id) => `  - ${spec.styles[id]}`));

  lines.push('', 'HOW TO WRITE THEM');
  lines.push(...spec.writingRules.map((rule) => `- ${rule}`));
  lines.push(
    '- Every sentence must fit one of the angles and one of the styles above. Do not write many variations of one sentence.',
    ''
  );
  if (test) {
    lines.push(spec.testNote, '');
  }

  const labels = LABEL_PLACEHOLDER_BY_RULE[group.labelRule](groupId);
  lines.push(
    'OUTPUT FORMAT',
    'Output ONLY JSON Lines, UTF-8, one object per line, no code fence, no commentary:',
    `{"text": "<the sentence>", "labels": ${labels}}`
  );
  if (!test) {
    lines.push(
      '',
      'MORE',
      `When I reply "${spec.plan.more}", write ${spec.plan.perReply} new sentences in the same format. Repeat none of the earlier sentences and none of their openings or shapes; lean on the angles and styles you used least so far. Keep going each time I say "${spec.plan.more}".`
    );
  }

  return `${lines.join('\n')}\n`;
}

function labelsSameSet(first, second) {
  return JSON.stringify([...first].sort()) === JSON.stringify([...second].sort());
}

function rowProblems(spec, row, legacy, groupId, cycle) {
  if (!row || typeof row !== 'object' || Array.isArray(row)) {
    return ['not a JSON object'];
  }

  const problems = [];
  if (typeof row.text !== 'string' || !row.text.trim()) {
    problems.push('text must be a non-empty string');
  }

  if (!Array.isArray(row.labels)) {
    problems.push('labels must be an array');
    return problems;
  }

  const { labels } = row;
  for (const label of labels) {
    if (!spec.labels.includes(label)) {
      problems.push(`unknown label ${JSON.stringify(label)}`);
    }
  }

  if (new Set(labels).size !== labels.length) {
    problems.push('repeated label');
  }

  if (labels.includes('none') && labels.length > 1) {
    problems.push('none beside another label');
  }

  if (!legacy && groupId) {
    const problem = labelsProblem(spec, groupId, labels);
    if (problem) {
      problems.push(problem);
    }
  }

  const isNone = labels.length === 1 && labels[0] === 'none';
  if (typeof row.text === 'string' && !isNone && cycle.test(row.text)) {
    problems.push('cycle word outside none');
  }

  return problems;
}

function repairLine(trimmed) {
  const markerless = trimmed.replace(LIST_MARKER, '');
  const starts = [{ text: trimmed, kinds: [] }];
  if (markerless !== trimmed) {
    starts.push({ text: markerless, kinds: [SLIP_LIST_MARKER] });
  }

  for (const start of starts) {
    for (const comma of [false, true]) {
      if (comma && !start.text.endsWith(',')) {
        continue;
      }

      const text = comma ? start.text.slice(0, -1).trimEnd() : start.text;
      const kinds = comma ? [...start.kinds, SLIP_TRAILING_COMMA] : start.kinds;
      if (kinds.length === 0) {
        continue;
      }

      const row = parseObject(text);
      if (row) {
        return { row, kinds };
      }
    }
  }

  return null;
}

function wholeFileArray(text) {
  const trimmed = text.trim();
  if (!trimmed.startsWith('[')) {
    return null;
  }

  let value;
  try {
    value = JSON.parse(trimmed);
  } catch {
    return null;
  }

  return Array.isArray(value) && value.every((item) => parseObject(JSON.stringify(item)))
    ? value
    : null;
}

function checkLanguage(spec, root, language, fix) {
  const cycle = new RegExp(spec.cyclePattern, 'i');
  const evalMap = evalSentences(root, language);
  const { files: entries, problems } = trainFiles(spec, root, language);
  const errors = [...problems];
  const records = [];
  const slips = new Map();
  let fixes = 0;
  const bumpSlip = (kind, count) => {
    slips.set(kind, (slips.get(kind) || 0) + count);
  };

  const files = entries.map((entry) => {
    const rel = path.relative(root, entry.file);
    const { text, lines } = readLines(entry.file);
    let source = lines;
    const array = wholeFileArray(text);
    if (array) {
      if (fix) {
        source = array.map((row, index) => ({ lineNo: index + 1, raw: JSON.stringify(row) }));
        bumpSlip(SLIP_ARRAY_ITEM, array.length);
        fixes += array.length;
      } else {
        errors.push(`${rel}: one JSON array (--fix writes one object per line)`);
        source = [];
      }
    }

    const items = source.map(({ lineNo, raw }) => {
      const where = `${rel}:${lineNo}`;
      const trimmed = raw.trim();
      if (trimmed === '') {
        return { kind: 'blank' };
      }

      if (trimmed.startsWith('```')) {
        if (fix) {
          fixes += 1;
          return { kind: 'dropped' };
        }

        errors.push(`${where}: Markdown code fence (--fix drops it)`);
        return { kind: 'raw', raw };
      }

      let row;
      try {
        row = JSON.parse(trimmed);
      } catch {
        const repair = repairLine(trimmed);
        if (!repair) {
          errors.push(`${where}: not JSON`);
          return { kind: 'raw', raw };
        }

        if (!fix) {
          errors.push(`${where}: not JSON (--fix repairs: ${repair.kinds.join(', ')})`);
          return { kind: 'raw', raw };
        }

        row = repair.row;
        repair.kinds.forEach((kind) => bumpSlip(kind, 1));
        fixes += 1;
      }

      for (const problem of rowProblems(spec, row, entry.legacy, entry.group, cycle)) {
        errors.push(`${where}: ${problem}`);
      }

      const record = {
        kind: 'row',
        where,
        row,
        legacy: entry.legacy,
        text: row && typeof row.text === 'string' ? row.text : '',
        labels: labelsOf(row),
        drop: false,
      };
      records.push(record);
      return record;
    });
    return { entry, rel, text, items };
  });

  const seen = new Map();
  for (const record of records) {
    const key = normalizeText(record.text);
    if (!key) {
      continue;
    }

    const evalWhere = evalMap.get(key);
    if (evalWhere) {
      if (fix) {
        record.drop = true;
        fixes += 1;
      } else {
        errors.push(
          `${record.where}: same sentence as the test set at ${evalWhere} (--fix drops it)`
        );
      }

      continue;
    }

    const first = seen.get(key);
    if (!first) {
      seen.set(key, record);
      continue;
    }

    if (labelsSameSet(first.labels, record.labels)) {
      if (fix) {
        record.drop = true;
        fixes += 1;
      } else {
        errors.push(`${record.where}: duplicate of ${first.where} (--fix drops it)`);
      }
    } else {
      errors.push(
        `${record.where}: same text as ${first.where} with other labels (${JSON.stringify(record.labels)} vs ${JSON.stringify(first.labels)}); conflict, not fixed`
      );
    }
  }

  const filesChanged = [];
  if (fix) {
    for (const info of files) {
      const out = [];
      for (const item of info.items) {
        if (item.kind === 'raw') {
          out.push(item.raw);
        } else if (item.kind === 'row' && !item.drop) {
          const kept = item.legacy ? item.row : { text: item.row.text, labels: item.row.labels };
          out.push(JSON.stringify(kept));
        }
      }

      const next = out.map((line) => `${line}\n`).join('');
      if (next !== info.text) {
        fs.writeFileSync(info.entry.file, next);
        filesChanged.push(info.rel);
      }
    }
  }

  return {
    language,
    files: files.length,
    sentences: records.filter((record) => !record.drop).length,
    errors,
    fixes,
    slips: Object.fromEntries(slips),
    filesChanged,
  };
}

function formatPlan(plan) {
  const lines = [`${plan.language}: training sentences per group (sentences / target)`];
  for (const group of plan.groups) {
    const sentences = `${group.sentences}/${group.target}`;
    const files =
      group.files.map((file) => `${file.name} (${file.lines} lines)`).join(', ') || 'no files yet';
    lines.push(`  ${group.groupId.padEnd(18)}${sentences.padEnd(14)}${files}`);
  }

  for (const groupId of plan.next) {
    lines.push(`  next: npm run coach:sentences -- prompt ${groupId} ${plan.language}`);
  }

  if (plan.next.length === 0) {
    lines.push('  every group reached its target');
  }

  return lines.join('\n');
}

function cmdPlan(args, ctx) {
  if (args.length > 1) {
    throw usage('Usage: plan [lang]');
  }

  const languages = args.length
    ? [requireLanguage(ctx.spec, args[0])]
    : Object.keys(ctx.spec.languages);
  for (const language of languages) {
    ctx.io.stdout(`${formatPlan(describePlan(ctx.spec, ctx.root, language))}\n`);
  }

  return 0;
}

function splitFlags(args) {
  const flags = args.filter((arg) => arg.startsWith('--'));
  const positional = args.filter((arg) => !arg.startsWith('--'));
  for (const flag of flags) {
    if (flag !== '--test' && flag !== '--fix') {
      throw usage(`Unknown flag ${flag}`);
    }
  }

  return { flags, positional };
}

function cmdPrompt(args, ctx) {
  const { flags, positional } = splitFlags(args);
  const test = flags.includes('--test');
  if (positional.length !== 2) {
    throw usage('Usage: prompt <group> <lang> [--test]');
  }

  const [groupId, language] = positional;
  requireGroup(ctx.spec, groupId);
  requireLanguage(ctx.spec, language);
  ctx.io.stdout(buildPrompt(ctx.spec, groupId, language, test));
  ctx.io.stderr(
    test
      ? `Save the answer to ${path.join('coach-context-model', 'eval', language, `${groupId}.jsonl`)}\n`
      : `Save the answer to ${path.join('coach-context-model', 'data', language, groupId, '<model name>.jsonl')} (e.g. gpt.jsonl, gemini.jsonl)\n`
  );
  return 0;
}

function cmdPrompts(args, ctx) {
  const { flags, positional } = splitFlags(args);
  if (positional.length !== 1) {
    throw usage('Usage: prompts <lang> [--test]');
  }

  const language = requireLanguage(ctx.spec, positional[0]);
  const test = flags.includes('--test');
  const dir = path.join(ctx.root, '.prompts', language);
  fs.mkdirSync(dir, { recursive: true });
  for (const groupId of groupIds(ctx.spec)) {
    const name = test ? `${groupId}-test.txt` : `${groupId}.txt`;
    fs.writeFileSync(path.join(dir, name), buildPrompt(ctx.spec, groupId, language, test));
  }

  ctx.io.stdout(
    `${groupIds(ctx.spec).length} ${test ? 'test' : 'training'} prompts for ${language} in ${dir}\n`
  );
  return 0;
}

function cmdCheck(args, ctx) {
  const { flags, positional } = splitFlags(args);
  if (positional.length > 1) {
    throw usage('Usage: check [lang] [--fix]');
  }

  const languages = positional.length
    ? [requireLanguage(ctx.spec, positional[0])]
    : Object.keys(ctx.spec.languages);
  const fix = flags.includes('--fix');
  let failed = 0;
  for (const language of languages) {
    const result = checkLanguage(ctx.spec, ctx.root, language, fix);
    for (const error of result.errors) {
      ctx.io.stderr(`${error}\n`);
    }

    for (const file of result.filesChanged) {
      ctx.io.stdout(`fixed ${file}\n`);
    }

    for (const [kind, count] of Object.entries(result.slips)) {
      ctx.io.stdout(`  ${kind}: ${count} line(s) fixed\n`);
    }

    ctx.io.stdout(
      `${language}: ${result.files} files, ${result.sentences} sentences, ${result.errors.length} errors, ${result.fixes} fixed\n`
    );
    failed += result.errors.length;
  }

  return failed > 0 ? 1 : 0;
}

const COMMANDS = { plan: cmdPlan, prompt: cmdPrompt, prompts: cmdPrompts, check: cmdCheck };

function defaultIo() {
  return {
    stdout: (text) => process.stdout.write(text),
    stderr: (text) => process.stderr.write(text),
  };
}

function main(argv, options = {}) {
  const io = options.io || defaultIo();
  const root = options.root || DEFAULT_ROOT;
  const [command, ...args] = argv;
  if (!command || !COMMANDS[command]) {
    io.stderr(
      'Usage: coach-sentences.js <plan [lang] | prompt <group> <lang> [--test] | prompts <lang> [--test] | check [lang] [--fix]>\n'
    );
    return 2;
  }

  try {
    const spec = readSpec(root);
    return COMMANDS[command](args, { spec, root, io });
  } catch (error) {
    if (error instanceof UsageError) {
      io.stderr(`${error.message}\n`);
      return 2;
    }

    throw error;
  }
}

module.exports = {
  main,
  readSpec,
  planTarget,
  describePlan,
  buildPrompt,
  checkLanguage,
  normalizeText,
  trainFolder,
  testFilePath,
};

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2));
}
