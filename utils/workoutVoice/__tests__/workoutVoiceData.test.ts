import fs from 'fs';
import path from 'path';

import { WORKOUT_VOICE_CLASSES } from '@/utils/workoutVoice/types';

const ROOT = path.resolve(__dirname, '../../../workout-voice-model');
const LANGUAGES = ['de', 'en', 'es', 'fr', 'it', 'nl', 'pl', 'pt', 'ru', 'tr'] as const;
const CLASSES = [...WORKOUT_VOICE_CLASSES];

const SPEC = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'sentenceSpec.json'), 'utf8').replace(/^\uFEFF/, '')
) as {
  classes: string[];
  languages: Record<string, string>;
};

type Row = { text: unknown; label: unknown };

function normalize(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function readJsonl(filePath: string): Row[] {
  const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
  const lines = raw.split(/\r?\n/).filter((line) => line.trim().length > 0);
  return lines.map((line, index) => {
    try {
      const parsed: unknown = JSON.parse(line);
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        throw new Error(`Expected JSON object at ${filePath}:${index + 1}`);
      }
      return parsed as Row;
    } catch (error) {
      throw new Error(
        `Invalid JSONL at ${filePath}:${index + 1}: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  });
}

function allTrainFiles(language: string, classId: string): string[] {
  const dir = path.join(ROOT, 'data', language, classId);
  if (!fs.existsSync(dir)) {
    return [];
  }
  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith('.jsonl'))
    .sort()
    .map((name) => path.join(dir, name));
}

describe('workout voice dataset integrity', () => {
  it('keeps sentenceSpec.json aligned with the 10 languages and 6 classes', () => {
    expect(SPEC.classes).toEqual(CLASSES);
    expect(Object.keys(SPEC.languages).sort()).toEqual([...LANGUAGES].sort());
  });

  describe.each(LANGUAGES)('language %s', (language) => {
    it.each(CLASSES)('has valid seed training and eval files for class %s', (classId) => {
      const seedPath = path.join(ROOT, 'data', language, classId, 'seed.jsonl');
      expect(fs.existsSync(seedPath)).toBe(true);

      const seedRows = readJsonl(seedPath);
      expect(seedRows.length).toBeGreaterThanOrEqual(15);
      for (const row of seedRows) {
        expect(typeof row.text).toBe('string');
        expect(normalize(row.text as string).length).toBeGreaterThan(0);
        expect(row.label).toBe(classId);
      }

      const evalPath = path.join(ROOT, 'eval', language, `${classId}.jsonl`);
      expect(fs.existsSync(evalPath)).toBe(true);

      const evalRows = readJsonl(evalPath);
      expect(evalRows.length).toBeGreaterThanOrEqual(8);
      for (const row of evalRows) {
        expect(typeof row.text).toBe('string');
        expect(normalize(row.text as string).length).toBeGreaterThan(0);
        expect(row.label).toBe(classId);
      }
    });

    it('has zero duplicates within train, zero duplicates within eval, and zero train/eval overlap', () => {
      const trainSeen = new Map<string, string>();
      for (const classId of CLASSES) {
        for (const filePath of allTrainFiles(language, classId)) {
          const rows = readJsonl(filePath);
          for (const row of rows) {
            expect(typeof row.text).toBe('string');
            expect(row.label).toBe(classId);
            const normalized = normalize(row.text as string);
            expect(normalized.length).toBeGreaterThan(0);
            expect(trainSeen.has(normalized)).toBe(false);
            trainSeen.set(normalized, `${classId}:${path.basename(filePath)}`);
          }
        }
      }

      const evalSeen = new Map<string, string>();
      for (const classId of CLASSES) {
        const evalPath = path.join(ROOT, 'eval', language, `${classId}.jsonl`);
        const rows = readJsonl(evalPath);
        for (const row of rows) {
          const normalized = normalize(row.text as string);
          expect(evalSeen.has(normalized)).toBe(false);
          expect(trainSeen.has(normalized)).toBe(false);
          evalSeen.set(normalized, classId);
        }
      }
    });
  });
});
