'use strict';

const fs = require('fs');
const path = require('path');

const DEFAULT_ROOT = path.resolve(process.cwd(), 'workout-voice-model');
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

  return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
}

function classIds(spec) {
  return spec.classes || Object.keys(spec.groups);
}

function requireLanguage(spec, language) {
  if (!spec.languages[language]) {
    throw usage(`Unknown language "${language}". Known: ${Object.keys(spec.languages).join(', ')}`);
  }

  return language;
}

function requireClass(spec, classId) {
  if (!classIds(spec).includes(classId) || !spec.groups[classId]) {
    throw usage(`Unknown class "${classId}". Known: ${classIds(spec).join(', ')}`);
  }

  return classId;
}

function planTarget(spec, language, kind, classId) {
  const block = kind === 'test' ? spec.plan.test : spec.plan.train;
  const config = block[language] || block.other;
  if (!config) {
    return 0;
  }

  const base = kind === 'test' ? config.count : config.target;
  const byClass =
    (kind === 'test'
      ? config.countByClass || config.countByGroup
      : config.targetByClass || config.targetByGroup) || {};
  return Object.prototype.hasOwnProperty.call(byClass, classId) ? byClass[classId] : base;
}

function trainFolder(root, language, classId) {
  return path.join(root, 'data', language, classId);
}

function testFilePath(root, language, classId) {
  return path.join(root, 'eval', language, `${classId}.jsonl`);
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
  const text = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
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

    const row = parseObject(trimmed);
    if (row) {
      rows.push({ lineNo, row });
    }
  }

  return rows;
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
  for (const entry of entries.filter(
    (item) => !item.isDirectory() && item.name.endsWith('.jsonl')
  )) {
    problems.push(
      `data/${language}/${entry.name}: a training file must sit in its class folder, data/${language}/<class>/`
    );
  }

  const classes = classIds(spec);
  const folders = entries.filter((entry) => entry.isDirectory()).sort(byName);
  for (const folder of folders) {
    if (!classes.includes(folder.name)) {
      problems.push(
        `data/${language}/${folder.name}: not a known class folder (${classes.join(', ')})`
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
        classId: folder.name,
      });
    }
  }

  return { files, problems };
}

function evalFiles(spec, root, language) {
  const dir = path.join(root, 'eval', language);
  const files = [];
  const problems = [];
  if (!fs.existsSync(dir)) {
    return { files, problems };
  }

  const classes = classIds(spec);
  for (const name of fs
    .readdirSync(dir)
    .filter((item) => item.endsWith('.jsonl'))
    .sort()) {
    const classId = name.slice(0, -'.jsonl'.length);
    if (!classes.includes(classId)) {
      problems.push(`eval/${language}/${name}: not a known class file (${classes.join(', ')})`);
      continue;
    }

    files.push({
      name,
      file: path.join(dir, name),
      classId,
    });
  }

  return { files, problems };
}

function nonBlankLines(file) {
  return readLines(file).lines.filter(({ raw }) => raw.trim() !== '').length;
}

function describePlan(spec, root, language) {
  const { files } = trainFiles(spec, root, language);
  const rows = files.flatMap((entry) => jsonlRows(entry.file).map((item) => item.row));
  const classes = classIds(spec).map((classId) => {
    const target = planTarget(spec, language, 'train', classId);
    const sentences = rows.filter((row) => row.label === classId).length;
    const folderFiles = files
      .filter((entry) => entry.classId === classId)
      .map((entry) => ({ name: path.basename(entry.file), lines: nonBlankLines(entry.file) }));
    return {
      classId,
      target,
      sentences,
      deficit: Math.max(0, target - sentences),
      files: folderFiles,
    };
  });
  const next = classes
    .filter((item) => item.deficit > 0)
    .sort((a, b) => b.deficit - a.deficit)
    .slice(0, 3)
    .map((item) => item.classId);
  return { language, classes, next };
}

function buildPrompt(spec, classId, language, test = false) {
  const group = spec.groups[classId];
  const count = test ? planTarget(spec, language, 'test', classId) : spec.plan.perReply;
  const lines = [
    spec.intro,
    '',
    spec.classSummary,
    '',
    `LANGUAGE: ${spec.languages[language]}`,
    test ? `COUNT: ${count} sentences` : `COUNT: ${count} sentences in this reply`,
    '',
    'THE CLASS YOU ARE WRITING FOR',
    `${group.title}: ${group.definition}`,
    'A sentence belongs here when it is:',
    ...group.belongs.map((item) => `  - ${item}`),
    'Confusable neighbours — it does NOT belong here when it is:',
    ...group.notBelongs.map((item) => `  - ${item}`),
  ];

  if (group.illustrations && group.illustrations.length > 0) {
    lines.push(
      'English illustrations of the meaning (never translate them; invent new sentences):',
      ...group.illustrations.map((item) => `  - ${item}`)
    );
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

  lines.push(
    'OUTPUT FORMAT',
    'Output ONLY JSON Lines, UTF-8, one object per line, no code fence, no commentary:',
    `{"text": "<the sentence>", "label": "${classId}"}`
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

function rowProblems(spec, row, expectedClass) {
  if (!row || typeof row !== 'object' || Array.isArray(row)) {
    return ['not a JSON object'];
  }

  const problems = [];
  if (typeof row.text !== 'string' || !row.text.trim()) {
    problems.push('text must be a non-empty string');
  }

  if (typeof row.label !== 'string' || !row.label.trim()) {
    problems.push('label must be a string');
    return problems;
  }

  const classes = classIds(spec);
  if (!classes.includes(row.label)) {
    problems.push(`unknown label ${JSON.stringify(row.label)}`);
  } else if (expectedClass && row.label !== expectedClass) {
    problems.push(`label must be "${expectedClass}"`);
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

function parseEntryLines(spec, root, entry, fix, errors, bumpSlip) {
  const rel = path.relative(root, entry.file);
  const { text, lines } = readLines(entry.file);
  let source = lines;
  let fixes = 0;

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

  const records = [];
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

    for (const problem of rowProblems(spec, row, entry.classId)) {
      errors.push(`${where}: ${problem}`);
    }

    const record = {
      kind: 'row',
      where,
      row,
      text: row && typeof row.text === 'string' ? row.text : '',
      label: row && typeof row.label === 'string' ? row.label : '',
      drop: false,
    };
    records.push(record);
    return record;
  });

  return { info: { entry, rel, text, items }, records, fixes };
}

function flushFixedFiles(files, filesChanged) {
  for (const info of files) {
    const out = [];
    for (const item of info.items) {
      if (item.kind === 'raw') {
        out.push(item.raw);
      } else if (item.kind === 'row' && !item.drop) {
        out.push(JSON.stringify({ text: item.row.text, label: item.row.label }));
      }
    }

    const next = out.map((line) => `${line}\n`).join('');
    if (next !== info.text) {
      fs.writeFileSync(info.entry.file, next);
      filesChanged.push(info.rel);
    }
  }
}

function checkLanguage(spec, root, language, fix) {
  const trainDiscovery = trainFiles(spec, root, language);
  const evalDiscovery = evalFiles(spec, root, language);
  const errors = [...trainDiscovery.problems, ...evalDiscovery.problems];
  const slips = new Map();
  let fixes = 0;
  const bumpSlip = (kind, count) => {
    slips.set(kind, (slips.get(kind) || 0) + count);
  };

  const evalFileInfos = [];
  const evalRecords = [];
  for (const entry of evalDiscovery.files) {
    const parsed = parseEntryLines(spec, root, entry, fix, errors, bumpSlip);
    evalFileInfos.push(parsed.info);
    evalRecords.push(...parsed.records);
    fixes += parsed.fixes;
  }

  const evalMap = new Map();
  for (const record of evalRecords) {
    const key = normalizeText(record.text);
    if (!key) {
      continue;
    }

    const firstWhere = evalMap.get(key);
    if (!firstWhere) {
      evalMap.set(key, record.where);
    } else {
      errors.push(`${record.where}: duplicate in eval of ${firstWhere}`);
    }
  }

  const trainFileInfos = [];
  const trainRecords = [];
  for (const entry of trainDiscovery.files) {
    const parsed = parseEntryLines(spec, root, entry, fix, errors, bumpSlip);
    trainFileInfos.push(parsed.info);
    trainRecords.push(...parsed.records);
    fixes += parsed.fixes;
  }

  const seen = new Map();
  for (const record of trainRecords) {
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

    if (first.label === record.label) {
      if (fix) {
        record.drop = true;
        fixes += 1;
      } else {
        errors.push(`${record.where}: duplicate of ${first.where} (--fix drops it)`);
      }
    } else {
      errors.push(
        `${record.where}: same text as ${first.where} with other label (${JSON.stringify(record.label)} vs ${JSON.stringify(first.label)}); conflict, not fixed`
      );
    }
  }

  const filesChanged = [];
  if (fix) {
    flushFixedFiles(evalFileInfos, filesChanged);
    flushFixedFiles(trainFileInfos, filesChanged);
  }

  return {
    language,
    files: trainFileInfos.length + evalFileInfos.length,
    sentences: trainRecords.filter((record) => !record.drop).length,
    evalSentences: evalRecords.filter((record) => !record.drop).length,
    errors,
    fixes,
    slips: Object.fromEntries(slips),
    filesChanged,
  };
}

function formatPlan(plan) {
  const lines = [`${plan.language}: training sentences per class (sentences / target)`];
  for (const item of plan.classes) {
    const sentences = `${item.sentences}/${item.target}`;
    const files =
      item.files.map((file) => `${file.name} (${file.lines} lines)`).join(', ') || 'no files yet';
    lines.push(`  ${item.classId.padEnd(18)}${sentences.padEnd(14)}${files}`);
  }

  for (const classId of plan.next) {
    lines.push(`  next: npm run workout-voice:sentences -- prompt ${classId} ${plan.language}`);
  }

  if (plan.next.length === 0) {
    lines.push('  every class reached its target');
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
    throw usage('Usage: prompt <class> <lang> [--test]');
  }

  const [classId, language] = positional;
  requireClass(ctx.spec, classId);
  requireLanguage(ctx.spec, language);
  ctx.io.stdout(buildPrompt(ctx.spec, classId, language, test));
  ctx.io.stderr(
    test
      ? `Save the answer to ${path.join('workout-voice-model', 'eval', language, `${classId}.jsonl`)}\n`
      : `Save the answer to ${path.join('workout-voice-model', 'data', language, classId, '<model name>.jsonl')} (e.g. gpt.jsonl, gemini.jsonl)\n`
  );
  return 0;
}

function cmdPrompts(args, ctx) {
  const { flags, positional } = splitFlags(args);
  if (positional.length > 1) {
    throw usage('Usage: prompts [lang] [--test]');
  }

  const languages = positional.length
    ? [requireLanguage(ctx.spec, positional[0])]
    : Object.keys(ctx.spec.languages);
  const testOnly = flags.includes('--test');
  const classes = classIds(ctx.spec);

  for (const language of languages) {
    const dir = path.join(ctx.root, '.prompts', language);
    fs.mkdirSync(dir, { recursive: true });
    for (const classId of classes) {
      if (!testOnly) {
        fs.writeFileSync(
          path.join(dir, `${classId}.txt`),
          buildPrompt(ctx.spec, classId, language, false)
        );
      }

      fs.writeFileSync(
        path.join(dir, `${classId}-test.txt`),
        buildPrompt(ctx.spec, classId, language, true)
      );
    }

    ctx.io.stdout(
      testOnly
        ? `${classes.length} test prompts for ${language} in ${dir}\n`
        : `${classes.length} training and ${classes.length} test prompts for ${language} in ${dir}\n`
    );
  }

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
      `${language}: ${result.files} files, ${result.sentences} train sentences, ${result.evalSentences} eval sentences, ${result.errors.length} errors, ${result.fixes} fixed\n`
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
      'Usage: workout-voice-sentences.js <plan [lang] | prompt <class> <lang> [--test] | prompts [lang] [--test] | check [lang] [--fix]>\n'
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
