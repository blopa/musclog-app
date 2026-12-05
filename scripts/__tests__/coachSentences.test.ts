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
} from '../coach-sentences';

const FACETS = { a: 'angle A', b: 'angle B', c: 'angle C' };
const STYLES = { '1': 'style one', '2': 'style two', '3': 'style three', '4': 'style four' };

function fixtureSpec() {
  const single = (id: string) => ({
    title: `Title ${id}`,
    labelRule: 'single',
    definition: `definition of ${id}`,
    belongs: [`belongs ${id}`],
    notBelongs: [`not ${id}`],
    illustrations: [],
    facets: FACETS,
  });
  return {
    version: 1,
    labels: ['today_food', 'body', 'none'],
    languages: { en: 'English', es: 'Spanish' },
    cyclePattern: '\\b(period|cycle)\\b',
    intro: 'INTRO',
    labelSummary: 'SUMMARY',
    writingRules: ['rule one'],
    testNote: 'TEST NOTE',
    styles: STYLES,
    plan: {
      perReply: 200,
      more: 'more',
      train: {
        en: { target: 1000, targetByGroup: { follow_up: 500 } },
        other: { target: 300 },
      },
      test: { en: { count: 60, countByGroup: { follow_up: 40 } }, other: { count: 20 } },
    },
    groups: {
      today_food: single('today_food'),
      body: single('body'),
      none: single('none'),
      follow_up: {
        title: 'Fragments',
        labelRule: 'followUp',
        definition: 'fragment definition',
        belongs: ['a fragment'],
        notBelongs: ['a full question'],
        illustrations: ['and last week?'],
        facets: FACETS,
        styles: ['1', '2', '4'],
      },
      multi: {
        title: 'Multi',
        labelRule: 'multi',
        definition: 'multi definition',
        belongs: ['two things'],
        notBelongs: ['one thing'],
        illustrations: [],
        facets: FACETS,
      },
    },
  };
}

describe('coach sentences', () => {
  let root: string;
  let io: { stdout: jest.Mock; stderr: jest.Mock };

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'coach-sentences-'));
    fs.writeFileSync(path.join(root, 'sentenceSpec.json'), JSON.stringify(fixtureSpec()));
    fs.mkdirSync(path.join(root, 'data', 'en'), { recursive: true });
    fs.mkdirSync(path.join(root, 'data', 'es'), { recursive: true });
    fs.mkdirSync(path.join(root, 'eval'), { recursive: true });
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

  describe('targets', () => {
    it('uses the group target for English and the other target elsewhere', () => {
      expect(planTarget(spec(), 'en', 'train', 'today_food')).toBe(1000);
      expect(planTarget(spec(), 'en', 'train', 'follow_up')).toBe(500);
      expect(planTarget(spec(), 'es', 'train', 'today_food')).toBe(300);
      expect(planTarget(spec(), 'en', 'test', 'follow_up')).toBe(40);
      expect(planTarget(spec(), 'en', 'test', 'body')).toBe(60);
      expect(planTarget(spec(), 'es', 'test', 'body')).toBe(20);
    });

    it('counts sentences per group and names the groups furthest below target', () => {
      write(
        'data/en/today_food/gpt.jsonl',
        jsonl([
          { text: 'one', labels: ['today_food'] },
          { text: 'two', labels: ['today_food'] },
        ])
      );
      write(
        'data/en/batch-1.jsonl',
        jsonl([
          { text: 'three', labels: ['today_food'], batch: 1 },
          { text: 'four', labels: [], batch: 1 },
          { text: 'five', labels: ['body', 'today_food'], batch: 1 },
        ])
      );
      const plan = describePlan(spec(), root, 'en');
      const today = plan.groups.find((group) => group.groupId === 'today_food');
      expect(today).toMatchObject({
        target: 1000,
        sentences: 3,
        files: [{ name: 'gpt.jsonl', lines: 2 }],
      });
      expect(plan.groups.find((group) => group.groupId === 'multi')?.sentences).toBe(1);
      expect(plan.next).toEqual(['body', 'none', 'multi']);
    });
  });

  describe('prompt assembly', () => {
    it('writes a training prompt with the per-reply count, angles, styles and the MORE block', () => {
      const text = buildPrompt(spec(), 'today_food', 'en');
      expect(text).toContain('LANGUAGE: English\nCOUNT: 200 sentences in this reply\n');
      expect(text).not.toContain('RUN:');
      expect(text).toContain(
        'THE LABEL YOU ARE WRITING FOR\nTitle today_food: definition of today_food'
      );
      expect(text).toContain('It does NOT belong here when it is:\n  - not today_food');
      expect(text).toContain(
        'ANGLES (cover all of them, spread evenly)\n  - angle A\n  - angle B\n  - angle C\n'
      );
      expect(text).toContain(
        'STYLES (mix all of them, spread evenly)\n  - style one\n  - style two\n  - style three\n  - style four\n'
      );
      expect(text).toContain(
        'Every sentence must fit one of the angles and one of the styles above. Do not write many variations of one sentence.'
      );
      expect(text).toContain('{"text": "<the sentence>", "labels": ["today_food"]}\n\nMORE\n');
      expect(text).toContain(
        'When I reply "more", write 200 new sentences in the same format. Repeat none of the earlier sentences'
      );
      expect(text).toContain('Keep going each time I say "more".');
      expect(text).not.toContain('English illustrations');
      expect(text).not.toContain('TEST NOTE');
    });

    it('lists only the allowed styles of a follow-up group', () => {
      const text = buildPrompt(spec(), 'follow_up', 'en');
      expect(text).toContain('THE FRAGMENTS YOU ARE WRITING');
      expect(text).toContain('"labels": []');
      expect(text).toContain('English illustrations of the meaning');
      expect(text).toContain('  - style one\n  - style two\n  - style four\n');
      expect(text).not.toContain('style three');
    });

    it('writes the multi placeholder', () => {
      const text = buildPrompt(spec(), 'multi', 'en');
      expect(text).toContain('THE MESSAGES YOU ARE WRITING');
      expect(text).toContain(
        '"labels": [<the two or three label names, from the list above, that the message needs>]'
      );
    });

    it('writes a test prompt with the test count, every style and no MORE block', () => {
      const text = buildPrompt(spec(), 'follow_up', 'en', true);
      expect(text).toContain('LANGUAGE: English\nCOUNT: 40 sentences\n');
      expect(text).toContain('  - style one\n  - style two\n  - style four\n');
      expect(text).toContain('TEST NOTE');
      expect(text).not.toContain('MORE');
      expect(text).not.toContain('in this reply');
    });

    it('prints the training prompt and says where to save it', () => {
      expect(main(['prompt', 'body', 'en'], { root, io })).toBe(0);
      expect(io.stdout).toHaveBeenCalledWith(
        expect.stringContaining('COUNT: 200 sentences in this reply')
      );
      expect(io.stderr).toHaveBeenLastCalledWith(
        expect.stringContaining(
          path.join('coach-context-model', 'data', 'en', 'body', '<model name>.jsonl')
        )
      );
      expect(io.stderr).toHaveBeenLastCalledWith(
        expect.stringContaining('gpt.jsonl, gemini.jsonl')
      );
    });

    it('prints the test prompt and says where the test set goes', () => {
      expect(main(['prompt', 'body', 'en', '--test'], { root, io })).toBe(0);
      expect(io.stderr).toHaveBeenLastCalledWith(
        expect.stringContaining(path.join('coach-context-model', 'eval', 'en', 'body.jsonl'))
      );
    });

    it('refuses an unknown group or language', () => {
      expect(main(['prompt', 'nope', 'en'], { root, io })).toBe(2);
      expect(main(['prompt', 'body', 'fr'], { root, io })).toBe(2);
      expect(main(['prompt', 'body', 'en', 'extra'], { root, io })).toBe(2);
    });

    it('writes one prompt per group to .prompts, including groups that have files', () => {
      write('data/en/body/gpt.jsonl', '{"text":"x","labels":["body"]}\n');
      expect(main(['prompts', 'en'], { root, io })).toBe(0);
      const dir = path.join(root, '.prompts', 'en');
      expect(fs.existsSync(path.join(dir, 'body.txt'))).toBe(true);
      expect(fs.existsSync(path.join(dir, 'follow_up.txt'))).toBe(true);
      expect(fs.existsSync(path.join(dir, 'body-test.txt'))).toBe(false);
      expect(io.stdout).toHaveBeenCalledWith(expect.stringContaining(dir));
    });

    it('writes test prompts to .prompts with the -test suffix', () => {
      expect(main(['prompts', 'en', '--test'], { root, io })).toBe(0);
      expect(fs.existsSync(path.join(root, '.prompts', 'en', 'body-test.txt'))).toBe(true);
      expect(fs.existsSync(path.join(root, '.prompts', 'en', 'body.txt'))).toBe(false);
    });
  });

  describe('check', () => {
    it('drops code fences and blank lines with --fix', () => {
      write(
        'data/en/body/gpt.jsonl',
        '```jsonl\n{"text":"my weight today","labels":["body"]}\n\n```\n'
      );
      expect(checkLanguage(spec(), root, 'en', false).errors).toHaveLength(2);
      const result = checkLanguage(spec(), root, 'en', true);
      expect(result.errors).toEqual([]);
      expect(read('data/en/body/gpt.jsonl')).toBe('{"text":"my weight today","labels":["body"]}\n');
    });

    it('reports a line that is not JSON with file and line', () => {
      write('data/en/body/gpt.jsonl', 'not json\n');
      expect(main(['check', 'en'], { root, io })).toBe(1);
      expect(io.stderr).toHaveBeenCalledWith(
        expect.stringContaining(path.join('data', 'en', 'body', 'gpt.jsonl') + ':1: not JSON')
      );
    });

    it('repairs a trailing comma with --fix and leaves the sentence intact', () => {
      write('data/en/body/gpt.jsonl', '{"text":"my weight","labels":["body"]},\n');
      expect(checkLanguage(spec(), root, 'en', false).errors[0]).toContain(
        '--fix repairs: trailing comma'
      );
      const result = checkLanguage(spec(), root, 'en', true);
      expect(result.errors).toEqual([]);
      expect(result.slips).toEqual({ 'trailing comma': 1 });
      expect(read('data/en/body/gpt.jsonl')).toBe('{"text":"my weight","labels":["body"]}\n');
    });

    it('repairs a leading "- " or a list number with --fix', () => {
      write(
        'data/en/body/gpt.jsonl',
        '- {"text":"dash line","labels":["body"]}\n12. {"text":"numbered line","labels":["body"]}\n'
      );
      const result = checkLanguage(spec(), root, 'en', true);
      expect(result.errors).toEqual([]);
      expect(result.slips).toEqual({ 'list marker': 2 });
      expect(read('data/en/body/gpt.jsonl')).toBe(
        '{"text":"dash line","labels":["body"]}\n{"text":"numbered line","labels":["body"]}\n'
      );
    });

    it('splits a whole-file JSON array into lines with --fix', () => {
      write(
        'data/en/body/gpt.jsonl',
        JSON.stringify([
          { text: 'first array sentence', labels: ['body'] },
          { text: 'second array sentence', labels: ['body'] },
        ])
      );
      expect(checkLanguage(spec(), root, 'en', false).errors[0]).toContain('one JSON array');
      const result = checkLanguage(spec(), root, 'en', true);
      expect(result.errors).toEqual([]);
      expect(result.slips).toEqual({ 'JSON array item': 2 });
      expect(read('data/en/body/gpt.jsonl')).toBe(
        '{"text":"first array sentence","labels":["body"]}\n{"text":"second array sentence","labels":["body"]}\n'
      );
    });

    it('does not repair a line that is still not an object after the slip', () => {
      write('data/en/body/gpt.jsonl', '- just words,\n');
      const result = checkLanguage(spec(), root, 'en', true);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0]).toContain('not JSON');
      expect(result.slips).toEqual({});
    });

    it('keeps the first duplicate in file order and drops later ones', () => {
      write('data/en/body/gpt.jsonl', jsonl([{ text: 'hello world', labels: ['body'] }]));
      write('data/en/body/gemini.jsonl', jsonl([{ text: 'Hello, world!', labels: ['body'] }]));
      expect(checkLanguage(spec(), root, 'en', false).errors).toHaveLength(1);
      const result = checkLanguage(spec(), root, 'en', true);
      expect(result.errors).toEqual([]);
      expect(read('data/en/body/gemini.jsonl')).toContain('Hello, world!');
      expect(read('data/en/body/gpt.jsonl')).toBe('');
    });

    it('reports a conflict with both places and never fixes it', () => {
      write('data/en/body/gpt.jsonl', jsonl([{ text: 'same words', labels: ['body'] }]));
      write(
        'data/en/today_food/gpt.jsonl',
        jsonl([{ text: 'same words', labels: ['today_food'] }])
      );
      const result = checkLanguage(spec(), root, 'en', true);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0]).toContain(path.join('body', 'gpt.jsonl') + ':1');
      expect(result.errors[0]).toContain('conflict');
      expect(read('data/en/today_food/gpt.jsonl')).toContain('same words');
    });

    it('drops a training sentence equal to a test sentence with --fix', () => {
      write('eval/en.json', JSON.stringify([{ text: 'How much protein?', labels: ['body'] }]));
      write('data/en/body/gpt.jsonl', jsonl([{ text: 'how much protein', labels: ['body'] }]));
      expect(checkLanguage(spec(), root, 'en', false).errors).toHaveLength(1);
      expect(checkLanguage(spec(), root, 'en', true).errors).toEqual([]);
      expect(read('data/en/body/gpt.jsonl')).toBe('');
    });

    it('rejects labels that do not fit the folder group', () => {
      write('data/en/body/gpt.jsonl', jsonl([{ text: 'my weight', labels: ['today_food'] }]));
      write('data/en/follow_up/gpt.jsonl', jsonl([{ text: 'and then?', labels: ['body'] }]));
      const errors = checkLanguage(spec(), root, 'en', false).errors.join('\n');
      expect(errors).toContain('labels must be exactly ["body"]');
      expect(errors).toContain('follow-up labels must be []');
    });

    it('rejects an unknown group folder', () => {
      write('data/en/sleep/gpt.jsonl', jsonl([{ text: 'slept badly', labels: ['body'] }]));
      expect(checkLanguage(spec(), root, 'en', false).errors.join('\n')).toContain(
        'not a known group folder'
      );
    });

    it('rejects a training file directly in the language folder', () => {
      write('data/en/gpt.jsonl', jsonl([{ text: 'loose sentence', labels: ['body'] }]));
      expect(checkLanguage(spec(), root, 'en', false).errors.join('\n')).toContain(
        'must sit in its group folder'
      );
    });

    it('rejects a cycle word outside none', () => {
      write('data/en/body/gpt.jsonl', jsonl([{ text: 'my cycle is long', labels: ['body'] }]));
      write('data/en/none/gpt.jsonl', jsonl([{ text: 'my cycle is long', labels: ['none'] }]));
      const errors = checkLanguage(spec(), root, 'en', false).errors.join('\n');
      expect(errors).toContain('cycle word outside none');
    });

    it('keeps the legacy batch number and reports none beside a label', () => {
      write(
        'data/en/batch-2.jsonl',
        jsonl([{ text: 'hi there', labels: ['none', 'body'], batch: 2 }])
      );
      const errors = checkLanguage(spec(), root, 'en', false).errors.join('\n');
      expect(errors).toContain('none beside another label');
    });
  });

  it('normalizes text for duplicate detection', () => {
    expect(normalizeText('  Ｈello,   WORLD!! ')).toBe('hello world');
  });
});
