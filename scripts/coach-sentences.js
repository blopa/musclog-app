'use strict';

const fs = require('fs');
const path = require('path');

const DEFAULT_ROOT = path.resolve(process.cwd(), 'coach-context-model');
const LEGACY_FILE = /^batch-(\d+)\.jsonl$/;
const TEST_RUN = 'test';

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

function allRuns(spec) {
  const facets = [];
  for (const group of Object.values(spec.groups)) {
    for (const key of Object.keys(group.facets)) {
      if (!facets.includes(key)) {
        facets.push(key);
      }
    }
  }

  return facets.flatMap((facet) => Object.keys(spec.styles).map((style) => `${facet}${style}`));
}

function plannedRuns(spec, language) {
  const config = spec.plan.train[language] || spec.plan.train.other;
  if (!config) {
    return [];
  }

  return config.runs === 'all' ? allRuns(spec) : [...config.runs];
}

function runsForGroup(spec, language, groupId) {
  const group = spec.groups[groupId];
  return plannedRuns(spec, language).filter(
    (run) =>
      Object.prototype.hasOwnProperty.call(group.facets, run[0]) &&
      (!group.styles || group.styles.includes(run.slice(1)))
  );
}

function planTarget(spec, language, kind, groupId) {
  const block = kind === TEST_RUN ? spec.plan.test : spec.plan.train;
  const config = block[language] || block.other;
  if (!config) {
    return 0;
  }

  const byGroup = config.countByGroup || {};
  return Object.prototype.hasOwnProperty.call(byGroup, groupId) ? byGroup[groupId] : config.count;
}

function trainFilePath(root, language, groupId, run) {
  return path.join(root, 'data', language, `${groupId}-${run}.jsonl`);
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

function trainFiles(root, language) {
  const dir = path.join(root, 'data', language);
  if (!fs.existsSync(dir)) {
    return [];
  }

  const names = fs.readdirSync(dir).filter((name) => name.endsWith('.jsonl'));
  const legacy = names
    .filter((name) => LEGACY_FILE.test(name))
    .sort((a, b) => Number(LEGACY_FILE.exec(a)[1]) - Number(LEGACY_FILE.exec(b)[1]));
  const others = names.filter((name) => !LEGACY_FILE.test(name)).sort();
  return [...legacy, ...others].map((name) => ({
    name,
    file: path.join(dir, name),
    legacy: LEGACY_FILE.test(name),
  }));
}

function trainedRows(root, language) {
  return trainFiles(root, language).flatMap((entry) =>
    jsonlRows(entry.file).map((item) => item.row)
  );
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
  const rows = trainedRows(root, language);
  const groups = groupIds(spec).map((groupId) => {
    const runs = runsForGroup(spec, language, groupId);
    const done = runs.filter((run) => fs.existsSync(trainFilePath(root, language, groupId, run)));
    const sentences = rows.filter((row) => fitsRule(spec, groupId, labelsOf(row))).length;
    const target = planTarget(spec, language, 'train', groupId) * runs.length;
    const missing = runs.filter((run) => !done.includes(run));
    return { groupId, planned: runs.length, done: done.length, sentences, target, missing };
  });
  const next = groups
    .flatMap((group) => group.missing.map((run) => ({ groupId: group.groupId, run })))
    .slice(0, 3);
  return { language, groups, next };
}

const LABEL_PLACEHOLDER_BY_RULE = {
  single: (groupId) => JSON.stringify([groupId]),
  followUp: () => '[]',
  multi: () => '[<the two or three label names, from the list above, that the message needs>]',
};

function buildPrompt(spec, groupId, language, run) {
  const test = run === TEST_RUN;
  const group = spec.groups[groupId];
  const count = planTarget(spec, language, test ? TEST_RUN : 'train', groupId);
  const lines = [
    spec.intro,
    '',
    spec.labelSummary,
    '',
    `LANGUAGE: ${spec.languages[language]}`,
    `RUN: ${test ? TEST_RUN : run}`,
    `COUNT: ${count} sentences`,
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

  lines.push('', 'ANGLE FOR THIS RUN');
  if (test) {
    lines.push('Spread the sentences over all of these angles:');
    lines.push(...Object.values(group.facets).map((item) => `  - ${item}`));
  } else {
    const facet = group.facets[run[0]];
    if (facet === undefined) {
      throw usage(`Group "${groupId}" has no angle "${run[0]}"`);
    }

    lines.push(facet);
  }

  const styleIds = group.styles || Object.keys(spec.styles);
  lines.push('', 'STYLE FOR THIS RUN');
  if (test) {
    lines.push('Mix all of these styles:');
    lines.push(...styleIds.map((id) => `  - ${spec.styles[id]}`));
  } else {
    lines.push(spec.styles[run.slice(1)]);
  }

  lines.push('', 'HOW TO WRITE THEM');
  lines.push(...spec.writingRules.map((rule) => `- ${rule}`));
  lines.push(
    '- Every sentence must fit both the angle and the style above. Cover the whole angle; do not write many variations of one sentence.',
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

function parseFileName(spec, name, language) {
  if (LEGACY_FILE.test(name)) {
    return { group: null, problem: null };
  }

  if (!name.endsWith('.jsonl')) {
    return { group: null, problem: 'not a .jsonl file' };
  }

  const stem = name.slice(0, -'.jsonl'.length);
  const groupId = groupIds(spec)
    .filter((id) => stem.startsWith(`${id}-`))
    .sort((a, b) => b.length - a.length)[0];
  if (!groupId) {
    return { group: null, problem: 'file name must be <group>-<run>.jsonl with a known group' };
  }

  const run = stem.slice(groupId.length + 1);
  if (!runsForGroup(spec, language, groupId).includes(run)) {
    return { group: null, problem: `run ${run} is not planned for this group and language` };
  }

  return { group: groupId, problem: null };
}

function checkLanguage(spec, root, language, fix) {
  const cycle = new RegExp(spec.cyclePattern, 'i');
  const evalMap = evalSentences(root, language);
  const errors = [];
  const records = [];
  let fixes = 0;

  const files = trainFiles(root, language).map((entry) => {
    const rel = path.relative(root, entry.file);
    const { text, lines } = readLines(entry.file);
    const name = parseFileName(spec, entry.name, language);
    if (!entry.legacy && name.problem) {
      errors.push(`${rel}: ${name.problem}`);
    }

    const entries = lines.map(({ lineNo, raw }) => {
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
        errors.push(`${where}: not JSON`);
        return { kind: 'raw', raw };
      }

      for (const problem of rowProblems(spec, row, entry.legacy, name.group, cycle)) {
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
    return { entry, rel, text, entries };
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
      for (const item of info.entries) {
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
    filesChanged,
  };
}

function formatPlan(plan) {
  const lines = [`${plan.language}: train runs and sentences per group`];
  lines.push(`  ${'group'.padEnd(18)}${'runs'.padEnd(12)}sentences`);
  for (const group of plan.groups) {
    const runs = `${group.done}/${group.planned}`;
    const sentences = `${group.sentences}/${group.target}`;
    lines.push(`  ${group.groupId.padEnd(18)}${runs.padEnd(12)}${sentences}`);
  }

  for (const item of plan.next) {
    lines.push(
      `  next: npm run coach:sentences -- prompt ${item.groupId} ${plan.language} ${item.run}`
    );
  }

  if (plan.next.length === 0) {
    lines.push('  every planned run exists');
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
  const expected = test ? 2 : 3;
  if (positional.length !== expected) {
    throw usage('Usage: prompt <group> <lang> <run> [--test]');
  }

  const [groupId, language, run] = test ? [positional[0], positional[1], TEST_RUN] : positional;
  requireGroup(ctx.spec, groupId);
  requireLanguage(ctx.spec, language);
  if (!test && !runsForGroup(ctx.spec, language, groupId).includes(run)) {
    throw usage(`Run "${run}" is not planned for ${groupId} in ${language}`);
  }

  ctx.io.stdout(buildPrompt(ctx.spec, groupId, language, run));
  const file = test
    ? testFilePath(ctx.root, language, groupId)
    : trainFilePath(ctx.root, language, groupId, run);
  ctx.io.stderr(`Save the answer to ${file}\n`);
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
  let written = 0;
  for (const groupId of groupIds(ctx.spec)) {
    const targets = test
      ? [
          {
            run: TEST_RUN,
            file: testFilePath(ctx.root, language, groupId),
            name: `${groupId}-test.txt`,
          },
        ]
      : runsForGroup(ctx.spec, language, groupId).map((run) => ({
          run,
          file: trainFilePath(ctx.root, language, groupId, run),
          name: `${groupId}-${run}.txt`,
        }));
    for (const target of targets) {
      if (fs.existsSync(target.file)) {
        continue;
      }

      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(
        path.join(dir, target.name),
        buildPrompt(ctx.spec, groupId, language, target.run)
      );
      written += 1;
    }
  }

  ctx.io.stdout(
    `${written} missing ${test ? 'test' : 'train'} prompts for ${language} in ${dir}\n`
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
      'Usage: coach-sentences.js <plan [lang] | prompt <group> <lang> <run> [--test] | prompts <lang> [--test] | check [lang] [--fix]>\n'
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
  allRuns,
  plannedRuns,
  runsForGroup,
  planTarget,
  describePlan,
  buildPrompt,
  checkLanguage,
  normalizeText,
  trainFilePath,
  testFilePath,
};

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2));
}
