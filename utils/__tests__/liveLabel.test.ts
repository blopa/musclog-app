import {
  combineLabelFrames,
  hasLabelMacro,
  keepRecentFrames,
  labelStatus,
  type LabelFrame,
  readingOfStill,
  readLabelFrame,
} from '@/utils/liveLabel';
import { nutritionRules } from '@/utils/rules/nutrition';

const FULL_LABEL = [
  'Nutrition per 100 g',
  'Energy 1530 kJ / 365 kcal',
  'Fat 6.4 g',
  'Carbohydrate 61 g',
  'Fibre 6.7 g',
  'Protein 12 g',
].join('\n');

const withoutProtein = FULL_LABEL.split('\n')
  .filter((line) => !line.startsWith('Protein'))
  .join('\n');

const frame = (overrides: Partial<LabelFrame> = {}): LabelFrame => ({
  seen: {},
  looksLikeLabel: true,
  ...overrides,
});

const CHECKED = {
  kcal: 365,
  protein: 12,
  carbs: 61,
  fat: 6.4,
  fiber: 6.7,
  grams: 100,
};

describe('readLabelFrame', () => {
  it('reads a complete per-100 g label as checked', () => {
    const result = readLabelFrame({ text: FULL_LABEL, blocks: [] }, '');

    expect(result.checked).toMatchObject({
      kcal: 365,
      fat: 6.4,
      carbs: 61,
      protein: 12,
      fiber: 6.7,
    });
    expect(result.looksLikeLabel).toBe(true);
  });

  it('is not checked without the protein line, and sees fat and carbs but not protein', () => {
    const result = readLabelFrame({ text: withoutProtein, blocks: [] }, '');

    expect(result.checked).toBeUndefined();
    expect(result.seen.fat).toBe(6.4);
    expect(result.seen.carbs).toBe(61);
    expect(result.seen.protein).toBeUndefined();
  });

  it('does not take a macro printed above 100 g into seen', () => {
    const text = 'Energy 400 kcal\nProtein 250 g\nFat 6 g';
    const result = readLabelFrame({ text, blocks: [] }, '');

    expect(result.seen.protein).toBeUndefined();
    expect(result.seen.fat).toBe(6);
  });
});

describe('combineLabelFrames', () => {
  it('does not lock on a single checked frame but shows its values', () => {
    const one = readLabelFrame({ text: FULL_LABEL, blocks: [] }, '');
    const reading = combineLabelFrames([one]);

    expect(reading.checked).toBeUndefined();
    expect(reading.values.fat).toBe(6.4);
    expect(reading.values.kcal).toBe(365);
  });

  it('locks once the same checked reading is in two frames', () => {
    const one = frame({ checked: CHECKED, seen: CHECKED });
    const reading = combineLabelFrames([one, frame({ checked: { ...CHECKED } })]);

    expect(reading.checked).toEqual(expect.objectContaining({ kcal: 365, protein: 12 }));
  });

  it('takes the most frequently seen value for each tile', () => {
    const frames = [
      frame({ seen: { fat: 6.4, carbs: 61 } }),
      frame({ seen: { fat: 7, carbs: 61 } }),
      frame({ seen: { fat: 6.4 } }),
    ];
    const reading = combineLabelFrames(frames);

    expect(reading.values.fat).toBe(6.4);
    expect(reading.values.carbs).toBe(61);
  });

  it('breaks a tie in favour of the most recent frame', () => {
    const frames = [frame({ seen: { fat: 5 } }), frame({ seen: { fat: 9 } })];

    expect(combineLabelFrames(frames).values.fat).toBe(9);
  });
});

describe('keepRecentFrames', () => {
  it('keeps at most windowFrames frames, newest last', () => {
    let frames: LabelFrame[] = [];
    const total = nutritionRules.liveLabel.windowFrames + 5;

    for (let index = 0; index < total; index += 1) {
      frames = keepRecentFrames(frames, frame({ seen: { fat: index } }));
    }

    expect(frames).toHaveLength(nutritionRules.liveLabel.windowFrames);
    expect(frames[frames.length - 1].seen.fat).toBe(total - 1);
  });
});

const US_LABEL = [
  'Nutrition Facts',
  'Serving Size 3/4 cup',
  'Calories 90',
  'Total Fat 0g',
  'Total Carbohydrate 5g',
  'Protein 18g',
].join('\n');

const read = (text: string) => readLabelFrame({ text, blocks: [] }, '');

describe('a label that only gives servings', () => {
  it('stays per serving when it locks, and says so', () => {
    const reading = combineLabelFrames([read(US_LABEL), read(US_LABEL)]);

    expect(reading.checked).toBeDefined();
    expect(reading.isPerServing).toBe(true);
    expect(labelStatus(reading, 2)).toEqual({ kind: 'checkedPerServing' });
  });

  it('is per serving while only partly read', () => {
    const partial = read(US_LABEL.replace('Protein 18g', ''));

    expect(combineLabelFrames([partial]).isPerServing).toBe(true);
    expect(readingOfStill(partial).isPerServing).toBe(true);
  });

  it('is not what a partly read per 100 g label is', () => {
    expect(combineLabelFrames([read(withoutProtein)]).isPerServing).toBeUndefined();
  });
});

describe('labelStatus', () => {
  it('is point when nothing is seen', () => {
    expect(labelStatus({ values: {} }, 0)).toEqual({ kind: 'point' });
  });

  it('is looking with the missing tiles when some values are seen', () => {
    expect(labelStatus({ values: { fat: 6.4, kcal: 365 } }, 1)).toEqual({
      kind: 'looking',
      missing: ['protein', 'carbs'],
    });
  });

  it('is unchecked when all four tiles are seen but nothing is checked', () => {
    expect(labelStatus({ values: { kcal: 365, protein: 12, carbs: 61, fat: 6.4 } }, 1)).toEqual({
      kind: 'unchecked',
    });
  });

  it('is checked when locked', () => {
    expect(labelStatus({ values: {}, checked: CHECKED }, 1)).toEqual({ kind: 'checked' });
  });

  it('is stuck with no macro at stuckAfterFrames, and stuckPartial with one', () => {
    const { stuckAfterFrames } = nutritionRules.liveLabel;

    expect(labelStatus({ values: { kcal: 365 } }, stuckAfterFrames)).toEqual({ kind: 'stuck' });
    expect(labelStatus({ values: { fat: 6.4 } }, stuckAfterFrames)).toEqual({
      kind: 'stuckPartial',
    });
    expect(labelStatus({ values: { fat: 6.4 } }, stuckAfterFrames + 3)).toEqual({
      kind: 'stuckPartial',
    });
  });
});

describe('readingOfStill and hasLabelMacro', () => {
  it('keeps checked from a single frame', () => {
    const reading = readingOfStill(frame({ checked: CHECKED, seen: CHECKED }));

    expect(reading.checked).toEqual(CHECKED);
    expect(reading.values).toEqual(CHECKED);
  });

  it('has no label macro for a kcal-only reading', () => {
    expect(hasLabelMacro({ values: { kcal: 365 } })).toBe(false);
    expect(hasLabelMacro({ values: { kcal: 365, fat: 6.4 } })).toBe(true);
  });
});
