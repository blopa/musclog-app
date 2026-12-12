import fs from 'fs';
import os from 'os';
import path from 'path';

import {
  buildPrompt,
  checkLanguage,
  describePlan,
  main,
  normalizeText,
  planTarget,
  readSpec,
} from '../workout-voice-sentences';

const FACETS = { a: 'angle A', b: 'angle B', c: 'angle C' };
const STYLES = { '1': 'style one', '2': 'style two', '3': 'style three', '4': 'style four' };

function fixtureSpec() {
  const cls = (id: string) => ({
    title: id,
    definition: `definition of ${id}`,
    belongs: [`belongs ${id}`],
    notBelongs: [`neighbour of ${id}`],
    illustrations: [`example ${id}`],
    facets: FACETS,
  });
  return {
    version: 1,
    classes: ['log_set', 'skip_set', 'next_exercise', 'rest_timer', 'session_note', 'none'],
    languages: { en: 'English', es: 'Spanish' },
    intro: 'INTRO',
    classSummary: 'CLASS SUMMARY',
    writingRules: ['rule one'],
    testNote: 'TEST NOTE',
    styles: STYLES,
    plan: {
      perReply: 200,
      more: 'more',
      train: { en: { target: 1000 }, other: { target: 300 } },
      test: { en: { count: 60 }, other: { count: 30 } },
    },
    groups: {
      log_set: cls('log_set'),
      skip_set: cls('skip_set'),
      next_exercise: cls('next_exercise'),
      rest_timer: cls('rest_timer'),
      session_note: cls('session_note'),
      none: cls('none'),
    },
  };
}

describe('workout voice sentences', () => {
  let root: string;
  let io: { stdout: jest.Mock; stderr: jest.Mock };

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'workout-voice-sentences-'));
    fs.writeFileSync(path.join(root, 'sentenceSpec.json'), JSON.stringify(fixtureSpec()));
    fs.mkdirSync(path.join(root, 'data', 'en'), { recursive: true });
    fs.mkdirSync(path.join(root, 'data', 'es'), { recursive: true });
    fs.mkdirSync(path.join(root, 'eval', 'en'), { recursive: true });
    fs.mkdirSync(path.join(root, 'eval', 'es'), { recursive: true });
    io = { stdout: jest.fn(), stderr: jest.fn() };
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  const spec = () => JSON.parse(fs.readFileSync(path.join(root, 'sentenceSpec.json'), 'utf8'));
  const write = (rel: string, text: string) => {
    const file = path.join(root, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  };
  const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');
  const jsonl = (rows: object[]) => rows.map((row) => JSON.stringify(row)).join('\n') + '\n';

  describe('repo sentenceSpec.json', () => {
    it('defines all 6 classes, 10 languages, and prompt sections cleanly', () => {
      const repoRoot = path.resolve(__dirname, '..', '..', 'workout-voice-model');
      const realSpec = readSpec(repoRoot);
      expect(realSpec.classes).toEqual([
        'log_set',
        'skip_set',
        'next_exercise',
        'rest_timer',
        'session_note',
        'none',
      ]);
      expect(Object.keys(realSpec.languages)).toHaveLength(10);
      expect(realSpec.plan.perReply).toBe(200);
      expect(realSpec.plan.train.en.target).toBe(1000);
      expect(realSpec.plan.train.other.target).toBe(300);
      expect(realSpec.plan.test.en.count).toBe(60);
      expect(realSpec.plan.test.other.count).toBe(30);
      for (const cls of realSpec.classes) {
        const prompt = buildPrompt(realSpec, cls, 'en', false);
        expect(prompt).toContain(`{"text": "<the sentence>", "label": "${cls}"}`);
        expect(prompt).toContain('Confusable neighbours');
      }
    });
  });

  describe('plan and targets', () => {
    it('uses the English target for en and other target elsewhere', () => {
      expect(planTarget(spec(), 'en', 'train', 'log_set')).toBe(1000);
      expect(planTarget(spec(), 'es', 'train', 'log_set')).toBe(300);
      expect(planTarget(spec(), 'en', 'test', 'skip_set')).toBe(60);
      expect(planTarget(spec(), 'es', 'test', 'skip_set')).toBe(30);
    });

    it('counts sentences per class and orders next classes by deficit', () => {
      write(
        'data/en/log_set/gpt.jsonl',
        jsonl([
          { text: '80 kg for 8', label: 'log_set' },
          { text: 'ten reps', label: 'log_set' },
        ])
      );
      write('data/en/skip_set/gpt.jsonl', jsonl([{ text: 'skip this set', label: 'skip_set' }]));
      const plan = describePlan(spec(), root, 'en');
      const logSet = plan.classes.find((item) => item.classId === 'log_set');
      expect(logSet).toMatchObject({
        target: 1000,
        sentences: 2,
        deficit: 998,
        files: [{ name: 'gpt.jsonl', lines: 2 }],
      });
      expect(plan.next).toEqual(['next_exercise', 'rest_timer', 'session_note']);
    });

    it('runs plan for a single language or all languages', () => {
      expect(main(['plan', 'en'], { root, io })).toBe(0);
      expect(io.stdout).toHaveBeenCalledTimes(1);
      expect(io.stdout).toHaveBeenCalledWith(expect.stringContaining('en: training sentences'));

      io.stdout.mockClear();
      expect(main(['plan'], { root, io })).toBe(0);
      expect(io.stdout).toHaveBeenCalledTimes(2);
    });
  });

  describe('prompt and prompts commands', () => {
    it('builds a training prompt with class, neighbours, JSONL format, 200 count, and MORE', () => {
      const text = buildPrompt(spec(), 'skip_set', 'en');
      expect(text).toContain('LANGUAGE: English\nCOUNT: 200 sentences in this reply\n');
      expect(text).toContain('THE CLASS YOU ARE WRITING FOR\nskip_set: definition of skip_set');
      expect(text).toContain('Confusable neighbours');
      expect(text).toContain('  - neighbour of skip_set');
      expect(text).toContain('{"text": "<the sentence>", "label": "skip_set"}\n\nMORE\n');
      expect(text).toContain('When I reply "more", write 200 new sentences');
      expect(text).not.toContain('TEST NOTE');
    });

    it('builds a test prompt with test count, TEST NOTE, and no MORE section', () => {
      const text = buildPrompt(spec(), 'rest_timer', 'es', true);
      expect(text).toContain('LANGUAGE: Spanish\nCOUNT: 30 sentences\n');
      expect(text).toContain('TEST NOTE');
      expect(text).toContain('{"text": "<the sentence>", "label": "rest_timer"}');
      expect(text).not.toContain('MORE');
    });

    it('prints single prompt and save destination on stderr', () => {
      expect(main(['prompt', 'log_set', 'en'], { root, io })).toBe(0);
      expect(io.stderr).toHaveBeenLastCalledWith(
        expect.stringContaining(
          path.join('workout-voice-model', 'data', 'en', 'log_set', '<model name>.jsonl')
        )
      );

      expect(main(['prompt', 'log_set', 'en', '--test'], { root, io })).toBe(0);
      expect(io.stderr).toHaveBeenLastCalledWith(
        expect.stringContaining(path.join('workout-voice-model', 'eval', 'en', 'log_set.jsonl'))
      );
    });

    it('rejects unknown class or language', () => {
      expect(main(['prompt', 'unknown', 'en'], { root, io })).toBe(2);
      expect(main(['prompt', 'log_set', 'fr'], { root, io })).toBe(2);
    });

    it('writes BOTH training and test-set prompts when called without --test', () => {
      expect(main(['prompts', 'en'], { root, io })).toBe(0);
      const dir = path.join(root, '.prompts', 'en');
      for (const cls of spec().classes) {
        expect(fs.existsSync(path.join(dir, `${cls}.txt`))).toBe(true);
        expect(fs.existsSync(path.join(dir, `${cls}-test.txt`))).toBe(true);
        expect(fs.readFileSync(path.join(dir, `${cls}.txt`), 'utf8')).toContain('MORE');
        expect(fs.readFileSync(path.join(dir, `${cls}-test.txt`), 'utf8')).toContain('TEST NOTE');
      }
      expect(fs.existsSync(path.join(root, '.prompts', 'es'))).toBe(false);
    });

    it('writes only -test.txt prompts when called with --test', () => {
      expect(main(['prompts', 'en', '--test'], { root, io })).toBe(0);
      const dir = path.join(root, '.prompts', 'en');
      expect(fs.existsSync(path.join(dir, 'log_set-test.txt'))).toBe(true);
      expect(fs.existsSync(path.join(dir, 'log_set.txt'))).toBe(false);
    });

    it('writes prompts for all languages when <lang> is omitted', () => {
      expect(main(['prompts'], { root, io })).toBe(0);
      expect(fs.existsSync(path.join(root, '.prompts', 'en', 'log_set.txt'))).toBe(true);
      expect(fs.existsSync(path.join(root, '.prompts', 'en', 'log_set-test.txt'))).toBe(true);
      expect(fs.existsSync(path.join(root, '.prompts', 'es', 'log_set.txt'))).toBe(true);
      expect(fs.existsSync(path.join(root, '.prompts', 'es', 'log_set-test.txt'))).toBe(true);
    });
  });

  describe('check and --fix', () => {
    it('repairs code fences, blank lines, trailing commas, list markers, and JSON arrays', () => {
      write(
        'data/en/log_set/gpt.jsonl',
        '```jsonl\n- {"text":"80 for 8","label":"log_set"},\n\n2. {"text":"ten reps","label":"log_set"}\n```\n'
      );
      write(
        'data/en/skip_set/gpt.jsonl',
        JSON.stringify([{ text: 'skip this set', label: 'skip_set' }])
      );

      expect(checkLanguage(spec(), root, 'en', false).errors.length).toBeGreaterThan(0);
      const fixed = checkLanguage(spec(), root, 'en', true);
      expect(fixed.errors).toEqual([]);
      expect(read('data/en/log_set/gpt.jsonl')).toBe(
        '{"text":"80 for 8","label":"log_set"}\n{"text":"ten reps","label":"log_set"}\n'
      );
      expect(read('data/en/skip_set/gpt.jsonl')).toBe(
        '{"text":"skip this set","label":"skip_set"}\n'
      );
    });

    it('detects label mismatches in both train folders and eval files', () => {
      write('data/en/log_set/gpt.jsonl', jsonl([{ text: 'skip it', label: 'skip_set' }]));
      write('eval/en/rest_timer.jsonl', jsonl([{ text: 'next lift', label: 'next_exercise' }]));
      const errors = checkLanguage(spec(), root, 'en', false).errors.join('\n');
      expect(errors).toContain('label must be "log_set"');
      expect(errors).toContain('label must be "rest_timer"');
    });

    it('detects empty text, non-object rows, unknown class folders/files, and misplaced files', () => {
      write('data/en/loose.jsonl', jsonl([{ text: 'done', label: 'log_set' }]));
      write('data/en/bogus/gpt.jsonl', jsonl([{ text: 'done', label: 'log_set' }]));
      write('eval/en/bogus.jsonl', jsonl([{ text: 'done', label: 'log_set' }]));
      write(
        'data/en/log_set/gpt.jsonl',
        jsonl([{ text: '   ', label: 'log_set' }]) + '["not","object"]\n'
      );
      const errors = checkLanguage(spec(), root, 'en', false).errors.join('\n');
      expect(errors).toContain('must sit in its class folder');
      expect(errors).toContain('not a known class folder');
      expect(errors).toContain('not a known class file');
      expect(errors).toContain('text must be a non-empty string');
      expect(errors).toContain('not a JSON object');
    });

    it('removes train duplicates with --fix and leaves label conflicts unfixed', () => {
      write('data/en/log_set/gemini.jsonl', jsonl([{ text: '80 for 8', label: 'log_set' }]));
      write('data/en/log_set/gpt.jsonl', jsonl([{ text: '80 for 8!', label: 'log_set' }]));
      write('data/en/skip_set/gpt.jsonl', jsonl([{ text: 'same phrase', label: 'skip_set' }]));
      write('data/en/rest_timer/gpt.jsonl', jsonl([{ text: 'same phrase', label: 'rest_timer' }]));

      const dry = checkLanguage(spec(), root, 'en', false);
      expect(dry.errors.join('\n')).toContain('duplicate of');
      expect(dry.errors.join('\n')).toContain('conflict, not fixed');

      const fixed = checkLanguage(spec(), root, 'en', true);
      expect(fixed.errors).toHaveLength(1);
      expect(fixed.errors[0]).toContain('conflict, not fixed');
      expect(read('data/en/log_set/gemini.jsonl')).toContain('80 for 8');
      expect(read('data/en/log_set/gpt.jsonl')).toBe('');
    });

    it('detects duplicates within eval and never silently drops eval rows', () => {
      write(
        'eval/en/rest_timer.jsonl',
        jsonl([
          { text: 'skip rest', label: 'rest_timer' },
          { text: 'Skip rest!', label: 'rest_timer' },
        ])
      );
      const result = checkLanguage(spec(), root, 'en', true);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0]).toContain('duplicate in eval');
      expect(read('eval/en/rest_timer.jsonl').trim().split('\n')).toHaveLength(2);
    });

    it('detects overlap between normalized train and eval texts and drops train row on --fix', () => {
      write('eval/en/rest_timer.jsonl', jsonl([{ text: 'Skip the rest!', label: 'rest_timer' }]));
      write(
        'data/en/rest_timer/gpt.jsonl',
        jsonl([{ text: 'skip the rest', label: 'rest_timer' }])
      );

      expect(main(['check', 'en'], { root, io })).toBe(1);
      expect(io.stderr).toHaveBeenCalledWith(
        expect.stringContaining('same sentence as the test set')
      );

      expect(main(['check', 'en', '--fix'], { root, io })).toBe(0);
      expect(read('data/en/rest_timer/gpt.jsonl')).toBe('');
      expect(read('eval/en/rest_timer.jsonl')).toContain('Skip the rest!');
    });
  });

  it('normalizes text consistently with Python training code', () => {
    expect(normalizeText('  80 KG,  for 8!! ')).toBe('80 kg for 8');
  });
});
