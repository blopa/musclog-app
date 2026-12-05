import rawRules from '@/data/rules/coach.json';
import { fitContextBlocks, dataBudgetChars } from '@/utils/coachContext/fitBlocks';
import { carryForward, decideLabels, isFollowUp } from '@/utils/coachContext/labels';
import { COACH_DATA_LABELS } from '@/utils/rules/coach';
import {
  confidentNeighbour,
  nearestNeighbours,
  type VectorIndex,
} from '@/utils/coachContext/nearestVector';
import type { ContextBlock } from '@/utils/coachContext/types';
import { coachRules, parseCoachRules } from '@/utils/rules/coach';

const withEdit = (edit: (raw: any) => void) => {
  const raw = structuredClone(rawRules) as any;
  edit(raw);

  return raw;
};

const block = (label: ContextBlock['label'], long: string, short: string): ContextBlock => ({
  label,
  long,
  short,
  sources: {
    short: { kind: 'appHelp', count: 1 },
    long: { kind: 'appHelp', count: 3 },
  },
});

describe('coach rules', () => {
  it('lists every data label once in the priority', () => {
    expect([...coachRules.priority].sort()).toEqual([...COACH_DATA_LABELS].sort());
  });

  it('refuses a priority that misses or repeats a label', () => {
    expect(() => parseCoachRules(withEdit((raw) => raw.priority.pop()))).toThrow();
    expect(() => parseCoachRules(withEdit((raw) => (raw.priority[0] = raw.priority[1])))).toThrow();
  });

  it('refuses a short form larger than its long form and shares that leave no room', () => {
    expect(() =>
      parseCoachRules(withEdit((raw) => (raw.retrieval.liftSessionsShort = 9)))
    ).toThrow();
    expect(() => parseCoachRules(withEdit((raw) => (raw.budget.historyShare = 0.8)))).toThrow();
  });

  it('refuses unknown keys', () => {
    expect(() => parseCoachRules(withEdit((raw) => (raw.routing.extra = 1)))).toThrow();
  });
});

describe('decideLabels', () => {
  it('routes the labels over the threshold, best first, up to the cap', () => {
    const decision = decideLabels({
      today_food: 0.6,
      lift_history: 0.9,
      plan: 0.7,
      body: 0.55,
      goals: 0.51,
    });

    expect(decision).toEqual({ kind: 'routed', labels: ['lift_history', 'plan', 'today_food'] });
  });

  it('lets data labels win over none', () => {
    expect(decideLabels({ none: 0.9, body: 0.6 })).toEqual({ kind: 'routed', labels: ['body'] });
  });

  it('says none when only none is confident and uncertain when nothing is', () => {
    expect(decideLabels({ none: 0.8, body: 0.2 })).toEqual({ kind: 'none' });
    expect(decideLabels({ none: 0.3, body: 0.2 })).toEqual({ kind: 'uncertain' });
    expect(decideLabels({})).toEqual({ kind: 'uncertain' });
  });
});

describe('follow-ups', () => {
  const previous = { kind: 'routed', labels: ['food_history'] } as const;

  it('treats a short message as a follow-up', () => {
    expect(isFollowUp('and last week?')).toBe(true);
    expect(isFollowUp('what did I eat yesterday for dinner')).toBe(false);
  });

  it('carries the previous labels only for a short message with nothing routed', () => {
    expect(carryForward({ kind: 'uncertain' }, previous, 'and last week?')).toBe(previous);
    expect(carryForward({ kind: 'none' }, previous, 'and last week?')).toBe(previous);
    expect(
      carryForward({ kind: 'uncertain' }, previous, 'tell me everything about my week')
    ).toEqual({ kind: 'uncertain' });
    expect(carryForward({ kind: 'routed', labels: ['body'] }, previous, 'and weight?')).toEqual({
      kind: 'routed',
      labels: ['body'],
    });
    expect(carryForward({ kind: 'uncertain' }, null, 'and last week?')).toEqual({
      kind: 'uncertain',
    });
  });
});

describe('fitContextBlocks', () => {
  const blocks = [
    block('app_help', 'H'.repeat(100), 'h'.repeat(10)),
    block('lift_history', 'L'.repeat(100), 'l'.repeat(10)),
    block('body', 'B'.repeat(100), 'b'.repeat(10)),
  ];

  it('keeps every long form when it all fits, in priority order', () => {
    const fitted = fitContextBlocks(blocks, 1000);

    expect(fitted.shrunk).toEqual([]);
    expect(fitted.dropped).toEqual([]);
    expect(fitted.text).toBe(['L'.repeat(100), 'B'.repeat(100), 'H'.repeat(100)].join('\n'));
  });

  it('shrinks the lowest priority block first', () => {
    const fitted = fitContextBlocks(blocks, 100 + 1 + 100 + 1 + 10);

    expect(fitted.shrunk).toEqual(['app_help']);
    expect(fitted.text).toBe(['L'.repeat(100), 'B'.repeat(100), 'h'.repeat(10)].join('\n'));
    expect(fitted.sources).toEqual([
      blocks[1].sources.long,
      blocks[2].sources.long,
      blocks[0].sources.short,
    ]);
  });

  it('shrinks every block before it drops one', () => {
    const fitted = fitContextBlocks(blocks, 10 + 1 + 10 + 1 + 10);

    expect(fitted.dropped).toEqual([]);
    expect(fitted.shrunk).toEqual(['app_help', 'body', 'lift_history']);
  });

  it('drops the lowest priority block only when the short forms do not fit', () => {
    const fitted = fitContextBlocks(blocks, 22);

    expect(fitted.dropped).toEqual(['app_help']);
    expect(fitted.text).toBe(['l'.repeat(10), 'b'.repeat(10)].join('\n'));
    expect(fitted.sources).toEqual([blocks[1].sources.short, blocks[2].sources.short]);
  });

  it('does not report a shrink for a block whose forms are the same', () => {
    const fitted = fitContextBlocks([block('body', 'same', 'same'), blocks[0]], 15);

    expect(fitted.shrunk).toEqual(['app_help']);
  });

  it('returns nothing for nothing and for a budget nothing fits', () => {
    expect(fitContextBlocks([], 100).text).toBe('');
    expect(fitContextBlocks(blocks, 3)).toEqual({
      text: '',
      sources: [],
      shrunk: [],
      dropped: ['app_help', 'body', 'lift_history'],
    });
  });
});

describe('dataBudgetChars', () => {
  it('takes the history and reply shares and the system prompt off the window', () => {
    const { historyShare, replyShare } = coachRules.budget;

    expect(dataBudgetChars({ contextChars: 8000, systemPromptChars: 1000 })).toBe(
      Math.floor(8000 * (1 - historyShare - replyShare) - 1000)
    );
  });

  it('never goes below the floor', () => {
    expect(dataBudgetChars({ contextChars: 4500, systemPromptChars: 9000 })).toBe(
      coachRules.budget.minDataChars
    );
  });
});

describe('nearestNeighbours', () => {
  const index: VectorIndex = {
    dim: 2,
    ids: ['bench', 'bench', 'squat', 'row'],
    data: Float32Array.from([1, 0, 0.8, 0.6, 0, 1, -1, 0]),
  };

  it('ranks by cosine and keeps the best row of each id', () => {
    const found = nearestNeighbours([2, 0], index, 3);

    expect(found.map((entry) => entry.id)).toEqual(['bench', 'squat', 'row']);
    expect(found[0].score).toBeCloseTo(1);
    expect(found[1].score).toBeCloseTo(0);
  });

  it('answers nothing for a vector of the wrong size', () => {
    expect(nearestNeighbours([1, 0, 0], index, 3)).toEqual([]);
  });
});

describe('confidentNeighbour', () => {
  const limits = { minScore: 0.8, minMargin: 0.05 };

  it('needs the score and the margin', () => {
    expect(
      confidentNeighbour(
        [
          { id: 'a', score: 0.9 },
          { id: 'b', score: 0.8 },
        ],
        limits
      )?.id
    ).toBe('a');
    expect(
      confidentNeighbour(
        [
          { id: 'a', score: 0.9 },
          { id: 'b', score: 0.88 },
        ],
        limits
      )
    ).toBeNull();
    expect(confidentNeighbour([{ id: 'a', score: 0.7 }], limits)).toBeNull();
    expect(confidentNeighbour([], limits)).toBeNull();
  });
});
