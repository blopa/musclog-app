import { parseWhatsNewRelease } from '../whatsNew/schema';

const info = { id: 'intro', type: 'info', titleKey: 'whatsNew.title' };
function parse(blocks: unknown[]) {
  return parseWhatsNewRelease(
    { version: '2.13.0', pages: [{ id: 'page', blocks }] },
    '2.13.0.json'
  );
}
const options = [
  { value: 'guided', labelKey: 'whatsNew.guided' },
  { value: 'inline', labelKey: 'whatsNew.inline' },
];
test.each([
  null,
  { ...info, type: 'unknown' },
  { ...info, icon: 'unknown' },
  { ...info, pose: 'unknown' },
  { ...info, titleKey: 'other.title' },
  { ...info, descriptionKey: 'whatsNew.' },
  { ...info, id: '' },
  { ...info, supersededIn: 'bad' },
  { ...info, supersededIn: '2.12.0' },
  { ...info, supersededIn: '2.13.0' },
  { id: 'action', type: 'action', action: 'deleteData', labelKey: 'whatsNew.title' },
  { ...info, type: 'choice', setting: 'secretSetting' },
  { ...info, type: 'choice', setting: 'workoutView' },
  { ...info, type: 'choice', setting: 'workoutView', options: [options[0]] },
  { ...info, type: 'choice', setting: 'workoutView', options: [options[0], options[0]] },
  {
    ...info,
    type: 'choice',
    setting: 'workoutView',
    options: [options[0], { ...options[1], value: 'bad' }],
  },
  { ...info, type: 'choice', setting: 'workoutView', options: [options[0], null] },
  {
    ...info,
    type: 'choice',
    setting: 'workoutView',
    options: [options[0], { ...options[1], labelKey: 'other.key' }],
  },
  {
    ...info,
    type: 'choice',
    setting: 'workoutView',
    options: [options[0], { ...options[1], icon: 'bad' }],
  },
  { ...info, type: 'choice', setting: 'autoStartRestTimer', options },
  { ...info, type: 'choice', setting: 'reviewWeekday', options: [] },
  { ...info, type: 'featureList', items: [] },
  { ...info, type: 'featureList' },
])('drops malformed blocks and keeps valid siblings: %j', (block) => {
  const result = parse([block, { ...info, id: 'valid' }]);
  expect(result.issues.length).toBeGreaterThan(0);
  expect(result.release?.pages[0].blocks.map((b) => b.id)).toEqual(['valid']);
});
test('keeps supported block types, settings and optional fields', () => {
  const result = parse([
    { ...info, id: 'posed', icon: 'smile', pose: 'running' },
    { ...info, icon: 'layout', descriptionKey: 'whatsNew.copy', supersededIn: '2.14.0' },
    { id: 'choice', type: 'choice', titleKey: 'whatsNew.title', setting: 'workoutView', options },
    { id: 'boolean', type: 'choice', titleKey: 'whatsNew.title', setting: 'restTimerHaptics' },
    { id: 'weekday', type: 'choice', titleKey: 'whatsNew.title', setting: 'reviewWeekday' },
    { id: 'action', type: 'action', labelKey: 'whatsNew.title', action: 'openWorkoutSettings' },
  ]);
  expect(result.issues).toEqual([]);
  expect(result.release?.pages[0].blocks).toHaveLength(6);
});
test('drops duplicate page, block and feature ids, invalid items and empty pages', () => {
  const feature = { id: 'row', icon: 'heart', labelKey: 'whatsNew.title' };
  const result = parse([
    info,
    info,
    {
      id: 'features',
      type: 'featureList',
      items: [
        feature,
        feature,
        { ...feature, id: 'bad', action: 'deleteData' },
        { ...feature, id: 'noIcon', icon: undefined },
        null,
      ],
    },
  ]);
  expect(result.release?.pages[0].blocks).toHaveLength(2);
  expect(result.release?.pages[0].blocks[1]).toMatchObject({ items: [feature] });
  expect(result.issues.length).toBe(5);
  const pages = [
    { id: 'p', blocks: [info] },
    { id: 'p', blocks: [info] },
    { id: 'empty', blocks: [] },
    { id: 'invalid', blocks: null },
    null,
  ];
  const parsed = parseWhatsNewRelease({ version: '2.13.0', pages }, '2.13.0.json');
  expect(parsed.release?.pages).toHaveLength(1);
  expect(parsed.issues).toHaveLength(4);
});
test('reports unknown properties without discarding valid content', () => {
  const result = parse([{ ...info, titelKey: 'whatsNew.typo' }]);
  expect(result.issues).toEqual([expect.stringContaining('unknown property titelKey')]);
  expect(result.release?.pages).toHaveLength(1);
});
test('rejects wrong filenames and invalid release versions', () => {
  expect(parseWhatsNewRelease({ version: '2.13.0', pages: [] }, '2.14.0.json').release).toBeNull();
  expect(parseWhatsNewRelease({ version: 'invalid' }, 'invalid.json').release).toBeNull();
  expect(parseWhatsNewRelease(null, '2.13.0.json').release).toBeNull();
  expect(parseWhatsNewRelease({ version: '2.13.0', pages: [] }, '2.13.0.json').issues).not.toEqual(
    []
  );
});

test('accepts a known page condition and rejects an unknown one', () => {
  const page = (requires: string) => ({
    version: '2.14.2',
    pages: [
      {
        id: 'p',
        requires,
        blocks: [{ id: 'b', type: 'info', titleKey: 'whatsNew.title' }],
      },
    ],
  });
  expect(
    parseWhatsNewRelease(page('cycleTracking'), '2.14.2.json').release?.pages[0].requires
  ).toBe('cycleTracking');
  expect(parseWhatsNewRelease(page('nope'), '2.14.2.json').issues.join()).toContain(
    'unknown requires condition'
  );
});

describe('a release intro', () => {
  const withIntro = (intro: unknown) =>
    parseWhatsNewRelease(
      {
        version: '2.14.2',
        intro,
        pages: [{ id: 'p', blocks: [{ id: 'b', type: 'info', titleKey: 'whatsNew.title' }] }],
      },
      '2.14.2.json'
    );

  it('accepts the on-device AI condition on a page and on an intro', () => {
    const intro = { titleKey: 'whatsNew.title', requires: 'onDeviceAiPossible' };
    expect(withIntro(intro).issues).toEqual([]);
  });

  it('keeps a valid intro with its pose, condition and items', () => {
    const intro = {
      titleKey: 'whatsNew.title',
      descriptionKey: 'whatsNew.next',
      pose: 'celebrating',
      requires: 'premium',
      items: [{ id: 'a', icon: 'heart', labelKey: 'whatsNew.done' }],
    };
    const result = withIntro(intro);

    expect(result.issues).toEqual([]);
    expect(result.release?.intro).toEqual(intro);
  });

  it('drops only the intro when it is broken, keeping the pages', () => {
    for (const intro of [
      'nope',
      { descriptionKey: 'whatsNew.next' },
      { titleKey: 'whatsNew.title', pose: 'dance' },
      { titleKey: 'whatsNew.title', requires: 'nope' },
      { titleKey: 'whatsNew.title', items: 'nope' },
    ]) {
      const result = withIntro(intro);
      expect(result.release?.intro).toBeUndefined();
      expect(result.release?.pages).toHaveLength(1);
      expect(result.issues).not.toEqual([]);
    }
  });

  it('drops a bad item and keeps the others', () => {
    const result = withIntro({
      titleKey: 'whatsNew.title',
      items: [
        { id: 'a', icon: 'heart', labelKey: 'whatsNew.done' },
        { id: 'a', icon: 'heart', labelKey: 'whatsNew.done' },
        { id: 'b', icon: 'rocket', labelKey: 'whatsNew.done' },
        { id: 'c', icon: 'heart', labelKey: 'nope' },
      ],
    });

    expect(result.release?.intro?.items?.map((item) => item.id)).toEqual(['a']);
    expect(result.issues).toHaveLength(3);
  });
});

const phrase = {
  id: 'meal',
  icon: 'flame',
  pose: 'eating',
  sayKey: 'whatsNew.say',
  labelKey: 'whatsNew.label',
  descriptionKey: 'whatsNew.description',
};
const step = {
  id: 'speak',
  icon: 'mic',
  labelKey: 'whatsNew.label',
  descriptionKey: 'whatsNew.description',
};
const titled = { titleKey: 'whatsNew.title', descriptionKey: 'whatsNew.description' };

test.each([
  ['phrases', phrase, { pose: undefined }],
  ['phrases', phrase, { pose: 'unknown' }],
  ['phrases', phrase, { sayKey: 'other.say' }],
  ['phrases', phrase, { descriptionKey: undefined }],
  ['phrases', phrase, { icon: undefined }],
  ['steps', step, { icon: 'unknown' }],
  ['steps', step, { labelKey: undefined }],
  ['steps', step, { highlight: 'yes' }],
])('%s drops a malformed item and keeps its siblings: %#', (type, item, broken) => {
  const result = parse([
    {
      ...titled,
      id: 'block',
      type,
      items: [
        { ...item, ...broken },
        { ...item, id: 'valid' },
      ],
    },
  ]);
  const block = result.release?.pages[0].blocks[0];

  expect(result.issues.length).toBeGreaterThan(0);
  expect(block && 'items' in block ? block.items.map((kept) => kept.id) : []).toEqual(['valid']);
});

test.each(['phrases', 'steps'])('%s needs a heading, a description and an item', (type) => {
  const item = type === 'phrases' ? phrase : step;
  for (const broken of [{ titleKey: undefined }, { descriptionKey: undefined }, { items: [] }]) {
    const result = parse([
      { ...titled, id: 'block', type, items: [item], ...broken },
      { ...info, id: 'valid' },
    ]);

    expect(result.release?.pages[0].blocks.map((block) => block.id)).toEqual(['valid']);
  }
});

describe('a hero block', () => {
  const hero = {
    id: 'hero',
    type: 'hero',
    pose: 'lifting',
    icon: 'heart',
    titleKey: 'whatsNew.title',
    descriptionKey: 'whatsNew.description',
    items: [
      { id: 'once', icon: 'heart', labelKey: 'whatsNew.label' },
      { id: 'badge', icon: 'smile', labelKey: 'whatsNew.label' },
    ],
  };

  it('keeps a valid hero block with its pose, icon and items', () => {
    const result = parse([hero]);

    expect(result.issues).toEqual([]);
    expect(result.release?.pages[0].blocks).toEqual([hero]);
  });

  test.each([
    ['a missing titleKey', { titleKey: undefined }],
    ['a missing descriptionKey', { descriptionKey: undefined }],
    ['an unknown pose', { pose: 'unknown' }],
    ['an empty items list', { items: [] }],
  ])('drops a hero block with %s and keeps valid siblings', (_label, broken) => {
    const result = parse([
      { ...hero, ...broken },
      { ...info, id: 'valid' },
    ]);

    expect(result.issues.length).toBeGreaterThan(0);
    expect(result.release?.pages[0].blocks.map((block) => block.id)).toEqual(['valid']);
  });

  it('drops one malformed item and keeps its valid siblings', () => {
    const result = parse([
      {
        ...hero,
        items: [
          { id: 'bad', icon: 'unknown', labelKey: 'whatsNew.label' },
          { id: 'good', icon: 'heart', labelKey: 'whatsNew.label' },
        ],
      },
    ]);

    expect(result.issues.length).toBeGreaterThan(0);
    const kept = result.release?.pages[0].blocks[0];
    expect(kept && 'items' in kept ? kept.items.map((item) => item.id) : []).toEqual(['good']);
  });
});

describe('a theme block', () => {
  const theme = {
    id: 'retro',
    type: 'theme',
    themeId: 'kinetic-retro',
    titleKey: 'whatsNew.title',
    descriptionKey: 'whatsNew.description',
    toggleLabelKey: 'whatsNew.toggle',
    pose: 'celebrating',
    supersededIn: '2.14.0',
  };

  it('keeps a valid theme block', () => {
    const result = parse([theme]);
    expect(result.issues).toEqual([]);
    expect(result.release?.pages[0].blocks).toEqual([theme]);
  });

  test.each([
    { themeId: 'unknown' },
    { titleKey: undefined },
    { descriptionKey: undefined },
    { toggleLabelKey: 'other.toggle' },
    { toggleLabelKey: undefined },
    { pose: 'unknown' },
  ])('drops a malformed theme block: %j', (broken) => {
    const result = parse([
      { ...theme, ...broken },
      { ...info, id: 'valid' },
    ]);
    expect(result.issues.length).toBeGreaterThan(0);
    expect(result.release?.pages[0].blocks.map((block) => block.id)).toEqual(['valid']);
  });
});
