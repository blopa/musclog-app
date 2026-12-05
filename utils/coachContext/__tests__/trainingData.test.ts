import fs from 'fs';
import path from 'path';

import { COACH_CONTEXT_LABELS } from '@/utils/coachContext/labels';

const ROOT = path.resolve(__dirname, '../../../coach-context-model');
const SPEC = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'sentenceSpec.json'), 'utf8').replace(/^﻿/, '')
) as {
  labels: string[];
  languages: Record<string, string>;
  cyclePattern: string;
  plan: {
    train: Record<string, { target?: number; targetByGroup?: Record<string, number> }>;
  };
  groups: Record<string, { labelRule: 'single' | 'followUp' | 'multi' }>;
};

const LANGUAGES = Object.keys(SPEC.languages);
const CYCLE = new RegExp(SPEC.cyclePattern, 'i');
const LEGACY = /^batch-(\d+)\.jsonl$/;
const GROUPS = Object.keys(SPEC.groups);

type Row = { text: string; labels: string[]; batch?: number };

function fitsGroup(group: string, labels: string[]): string | null {
  const rule = SPEC.groups[group].labelRule;
  if (rule === 'single') {
    return labels.length === 1 && labels[0] === group ? null : `must be exactly [${group}]`;
  }
  if (rule === 'followUp') {
    return labels.length === 0 ? null : 'follow-up labels must be []';
  }

  return labels.length >= 2 && labels.length <= 3 && new Set(labels).size === labels.length
    ? null
    : 'multi labels need 2 or 3 distinct labels';
}

function jsonlRows(file: string): Row[] {
  return fs
    .readFileSync(file, 'utf8')
    .replace(/^﻿/, '')
    .split('\n')
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line) as Row);
}

function jsonlNames(folder: string): string[] {
  return fs
    .readdirSync(folder)
    .filter((name) => name.endsWith('.jsonl'))
    .sort();
}

function trainRows(language: string): { source: string; row: Row }[] {
  const folder = path.join(ROOT, 'data', language);
  const sources: string[] = [];
  for (const entry of fs
    .readdirSync(folder, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.isDirectory()) {
      sources.push(
        ...jsonlNames(path.join(folder, entry.name)).map((name) => `${entry.name}/${name}`)
      );
    } else if (entry.name.endsWith('.jsonl')) {
      sources.push(entry.name);
    }
  }

  return sources.flatMap((source) =>
    jsonlRows(path.join(folder, source)).map((row) => ({ source, row }))
  );
}

function evalRows(language: string): { text: string; labels: string[] }[] {
  const single = path.join(ROOT, 'eval', `${language}.json`);
  const folder = path.join(ROOT, 'eval', language);
  const fromJson: { text: string; labels: string[] }[] = fs.existsSync(single)
    ? JSON.parse(fs.readFileSync(single, 'utf8').replace(/^﻿/, ''))
    : [];
  const fromFolder = fs.existsSync(folder)
    ? jsonlNames(folder).flatMap((name) => jsonlRows(path.join(folder, name)))
    : [];

  return [...fromJson, ...fromFolder];
}

const normalize = (text: string) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .split(/\s+/)
    .filter(Boolean)
    .join(' ');

it('reads the same labels as the sentence spec', () => {
  expect(SPEC.labels).toEqual(COACH_CONTEXT_LABELS);
});

describe.each(LANGUAGES)('coach context sentences: %s', (language) => {
  const train = trainRows(language);
  const test = evalRows(language);

  it('has valid labels, no none beside another label and files in the right place', () => {
    for (const { source, row } of train) {
      expect(typeof row.text).toBe('string');
      expect(row.text.trim().length).toBeGreaterThanOrEqual(3);
      for (const label of row.labels) {
        expect(COACH_CONTEXT_LABELS).toContain(label);
      }

      expect(row.labels.includes('none') && row.labels.length > 1).toBe(false);

      const legacy = LEGACY.exec(source);
      if (legacy) {
        expect(String(row.batch)).toBe(legacy[1]);
        continue;
      }

      expect(source.includes('/')).toBe(true);
      const [group] = source.split('/');
      expect(GROUPS).toContain(group);
      expect(fitsGroup(group, row.labels)).toBeNull();
    }

    for (const row of test) {
      for (const label of row.labels) {
        expect(COACH_CONTEXT_LABELS).toContain(label);
      }

      expect(row.labels.includes('none') && row.labels.length > 1).toBe(false);
    }
  });

  it('covers every data label with enough single-label training sentences', () => {
    const singles = new Map<string, number>();
    for (const { row } of train) {
      if (row.labels.length === 1) {
        singles.set(row.labels[0], (singles.get(row.labels[0]) ?? 0) + 1);
      }
    }

    for (const label of COACH_CONTEXT_LABELS) {
      expect(singles.get(label) ?? 0).toBeGreaterThanOrEqual(35);
    }

    expect(train.filter(({ row }) => row.labels.length >= 2).length).toBeGreaterThanOrEqual(50);
    expect(train.filter(({ row }) => row.labels.length === 0).length).toBeGreaterThanOrEqual(30);
  });

  it('has a test set that covers every label and the follow-up fragments', () => {
    for (const label of COACH_CONTEXT_LABELS) {
      expect(
        test.filter((row) => row.labels.length === 1 && row.labels[0] === label).length
      ).toBeGreaterThanOrEqual(8);
    }

    expect(test.filter((row) => row.labels.length >= 2).length).toBeGreaterThanOrEqual(25);
    expect(test.filter((row) => row.labels.length === 0).length).toBeGreaterThanOrEqual(8);
  });

  it('repeats no training sentence', () => {
    const seen = new Set(train.map(({ row }) => normalize(row.text)));

    expect(seen.size).toBe(train.length);
  });

  it('keeps menstrual cycle questions on none', () => {
    for (const { row } of train) {
      if (CYCLE.test(row.text)) {
        expect(row.labels).toEqual(['none']);
      }
    }
  });
});
