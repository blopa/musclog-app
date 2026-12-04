import fs from 'fs';
import os from 'os';
import path from 'path';

import {
  allRuns,
  buildPrompt,
  checkLanguage,
  describePlan,
  main,
  normalizeText,
  plannedRuns,
  runsForGroup,
} from '../coach-sentences';

const FACETS = { a: 'angle A', b: 'angle B', c: 'angle C', d: 'angle D', e: 'angle E' };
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
      train: {
        en: { runs: 'all', count: 10, countByGroup: { follow_up: 5 } },
        other: { runs: ['a1', 'c2', 'e4'], count: 4 },
      },
      test: { en: { count: 6, countByGroup: { follow_up: 4 } }, other: { count: 2 } },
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

  describe('run planning', () => {
    it('plans facet times style for "all" (5 x 4 = 20 runs)', () => {
      expect(allRuns(spec())).toHaveLength(20);
      expect(plannedRuns(spec(), 'en')).toHaveLength(20);
    });

    it('uses the fixed list for other languages', () => {
      expect(plannedRuns(spec(), 'es')).toEqual(['a1', 'c2', 'e4']);
    });

    it('limits a group to its own styles', () => {
      const followUp = runsForGroup(spec(), 'en', 'follow_up');
      expect(followUp).toHaveLength(15);
      expect(followUp.every((run) => ['1', '2', '4'].includes(run.slice(1)))).toBe(true);
      expect(followUp).not.toContain('a3');
    });

    it('counts sentences per group and reports the next missing runs', () => {
      write(
        'data/en/today_food-a1.jsonl',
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
      expect(today).toMatchObject({ planned: 20, done: 1, sentences: 3, target: 200 });
      expect(plan.groups.find((group) => group.groupId === 'multi')?.sentences).toBe(1);
      expect(plan.next).toEqual([
        { groupId: 'today_food', run: 'a2' },
        { groupId: 'today_food', run: 'a3' },
        { groupId: 'today_food', run: 'a4' },
      ]);
    });
  });

  describe('prompt assembly', () => {
    it('writes a single-label prompt for one run', () => {
      const text = buildPrompt(spec(), 'today_food', 'en', 'a1');
      expect(text).toContain('LANGUAGE: English\nRUN: a1\nCOUNT: 10 sentences');
      expect(text).toContain(
        'THE LABEL YOU ARE WRITING FOR\nTitle today_food: definition of today_food'
      );
      expect(text).toContain('It does NOT belong here when it is:\n  - not today_food');
      expect(text).toContain('ANGLE FOR THIS RUN\nangle A\n');
      expect(text).toContain('STYLE FOR THIS RUN\nstyle one\n');
      expect(text).toContain('{"text": "<the sentence>", "labels": ["today_food"]}');
      expect(text).not.toContain('English illustrations');
    });

    it('writes the multi placeholder and the follow-up heading', () => {
      expect(buildPrompt(spec(), 'multi', 'en', 'a1')).toContain('THE MESSAGES YOU ARE WRITING');
      expect(buildPrompt(spec(), 'multi', 'en', 'a1')).toContain(
        '"labels": [<the two or three label names, from the list above, that the message needs>]'
      );
      const followUp = buildPrompt(spec(), 'follow_up', 'en', 'a1');
      expect(followUp).toContain('THE FRAGMENTS YOU ARE WRITING');
      expect(followUp).toContain('"labels": []');
      expect(followUp).toContain('English illustrations of the meaning');
    });

    it('writes a test prompt that mixes every style of the group', () => {
      const text = buildPrompt(spec(), 'follow_up', 'en', 'test');
      expect(text).toContain('RUN: test\nCOUNT: 4 sentences');
      expect(text).toContain('Spread the sentences over all of these angles:\n  - angle A');
      expect(text).toContain(
        'Mix all of these styles:\n  - style one\n  - style two\n  - style four'
      );
      expect(text).not.toContain('style three');
      expect(text).toContain('TEST NOTE');
    });

    it('refuses a run the group does not plan', () => {
      expect(main(['prompt', 'follow_up', 'en', 'a3'], { root, io })).toBe(2);
      expect(main(['prompt', 'nope', 'en', 'a1'], { root, io })).toBe(2);
      expect(main(['prompt', 'body', 'fr', 'a1'], { root, io })).toBe(2);
      expect(main(['prompt', 'body', 'en', 'a1'], { root, io })).toBe(0);
      expect(io.stderr).toHaveBeenLastCalledWith(
        expect.stringContaining(path.join('data', 'en', 'body-a1.jsonl'))
      );
    });

    it('writes missing prompts to .prompts', () => {
      write('data/en/body-a1.jsonl', '{"text":"x","labels":["body"]}\n');
      expect(main(['prompts', 'en'], { root, io })).toBe(0);
      expect(fs.existsSync(path.join(root, '.prompts', 'en', 'body-a1.txt'))).toBe(false);
      expect(fs.existsSync(path.join(root, '.prompts', 'en', 'body-a2.txt'))).toBe(true);
      expect(fs.existsSync(path.join(root, '.prompts', 'en', 'follow_up-a3.txt'))).toBe(false);
    });
  });

  describe('check', () => {
    it('drops code fences and blank lines with --fix', () => {
      write(
        'data/en/body-a1.jsonl',
        '```jsonl\n{"text":"my weight today","labels":["body"]}\n\n```\n'
      );
      expect(checkLanguage(spec(), root, 'en', false).errors).toHaveLength(2);
      const result = checkLanguage(spec(), root, 'en', true);
      expect(result.errors).toEqual([]);
      expect(read('data/en/body-a1.jsonl')).toBe('{"text":"my weight today","labels":["body"]}\n');
    });

    it('reports a line that is not JSON with file and line', () => {
      write('data/en/body-a1.jsonl', 'not json\n');
      expect(main(['check', 'en'], { root, io })).toBe(1);
      expect(io.stderr).toHaveBeenCalledWith(expect.stringContaining('body-a1.jsonl:1: not JSON'));
    });

    it('keeps the first duplicate and drops later ones', () => {
      write('data/en/body-a1.jsonl', jsonl([{ text: 'Hello, world!', labels: ['body'] }]));
      write('data/en/body-a2.jsonl', jsonl([{ text: 'hello world', labels: ['body'] }]));
      expect(checkLanguage(spec(), root, 'en', false).errors).toHaveLength(1);
      const result = checkLanguage(spec(), root, 'en', true);
      expect(result.errors).toEqual([]);
      expect(read('data/en/body-a1.jsonl')).toContain('Hello, world!');
      expect(read('data/en/body-a2.jsonl')).toBe('');
    });

    it('reports a conflict with both places and never fixes it', () => {
      write('data/en/body-a1.jsonl', jsonl([{ text: 'same words', labels: ['body'] }]));
      write('data/en/today_food-a1.jsonl', jsonl([{ text: 'same words', labels: ['today_food'] }]));
      const result = checkLanguage(spec(), root, 'en', true);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0]).toContain('body-a1.jsonl:1');
      expect(result.errors[0]).toContain('conflict');
      expect(read('data/en/today_food-a1.jsonl')).toContain('same words');
    });

    it('drops a training sentence equal to a test sentence with --fix', () => {
      write('eval/en.json', JSON.stringify([{ text: 'How much protein?', labels: ['body'] }]));
      write('data/en/body-a1.jsonl', jsonl([{ text: 'how much protein', labels: ['body'] }]));
      expect(checkLanguage(spec(), root, 'en', false).errors).toHaveLength(1);
      expect(checkLanguage(spec(), root, 'en', true).errors).toEqual([]);
      expect(read('data/en/body-a1.jsonl')).toBe('');
    });

    it('rejects labels that do not fit the file group', () => {
      write('data/en/body-a1.jsonl', jsonl([{ text: 'my weight', labels: ['today_food'] }]));
      write('data/en/follow_up-a1.jsonl', jsonl([{ text: 'and then?', labels: ['body'] }]));
      const errors = checkLanguage(spec(), root, 'en', false).errors.join('\n');
      expect(errors).toContain('labels must be exactly ["body"]');
      expect(errors).toContain('follow-up labels must be []');
    });

    it('rejects a run the group does not plan in its file name', () => {
      write('data/en/follow_up-a3.jsonl', jsonl([{ text: 'and then?', labels: [] }]));
      expect(checkLanguage(spec(), root, 'en', false).errors.join('\n')).toContain('not planned');
    });

    it('rejects a cycle word outside none', () => {
      write('data/en/body-a1.jsonl', jsonl([{ text: 'my cycle is long', labels: ['body'] }]));
      write('data/en/none-a1.jsonl', jsonl([{ text: 'my cycle is long', labels: ['none'] }]));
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
