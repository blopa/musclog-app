import fs from 'fs';
import path from 'path';

import { COACH_CONTEXT_LABELS } from '@/utils/coachContext/labels';

const ROOT = path.resolve(__dirname, '../../../coach-context-model');
const LANGUAGES = ['en', 'es', 'nl', 'pt', 'ru', 'de', 'fr', 'it', 'pl', 'tr'];

type Row = { text: string; labels: string[]; batch: number };

function trainRows(language: string): { file: string; row: Row }[] {
  const folder = path.join(ROOT, 'data', language);

  return fs
    .readdirSync(folder)
    .filter((name) => name.endsWith('.jsonl'))
    .sort()
    .flatMap((file) =>
      fs
        .readFileSync(path.join(folder, file), 'utf8')
        .replace(/^﻿/, '')
        .split('\n')
        .filter((line) => line.trim())
        .map((line) => ({ file, row: JSON.parse(line) as Row }))
    );
}

function evalRows(language: string): { text: string; labels: string[] }[] {
  return JSON.parse(
    fs.readFileSync(path.join(ROOT, 'eval', `${language}.json`), 'utf8').replace(/^﻿/, '')
  );
}

const normalize = (text: string) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .split(/\s+/)
    .filter(Boolean)
    .join(' ');

describe.each(LANGUAGES)('coach context sentences: %s', (language) => {
  const train = trainRows(language);
  const test = evalRows(language);

  it('has valid labels, no none beside another label and the batch of its file', () => {
    for (const { file, row } of train) {
      expect(typeof row.text).toBe('string');
      expect(row.text.trim().length).toBeGreaterThanOrEqual(3);
      for (const label of row.labels) {
        expect(COACH_CONTEXT_LABELS).toContain(label);
      }

      expect(row.labels.includes('none') && row.labels.length > 1).toBe(false);
      expect(String(row.batch)).toBe(file.replace('batch-', '').replace('.jsonl', ''));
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
    const cycle =
      /\b(period|periodo|regla|menstru|cycle|cyclus|ciclo|zyklus|règles|mestruazioni|miesiączk|regl|adet)\b/i;
    for (const { row } of train) {
      if (cycle.test(row.text)) {
        expect(row.labels).toEqual(['none']);
      }
    }
  });
});
