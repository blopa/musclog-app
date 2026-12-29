import { buildActivityWidgetSnapshot, INITIAL_ACTIVITY_SNAPSHOT } from '../activityWidgetSnapshot';
import { INITIAL_BALANCE_SNAPSHOT } from '../balanceWidgetSnapshot';
import { INITIAL_CYCLE_SNAPSHOT } from '../cycleWidgetSnapshot';
import {
  INITIAL_CAMERA_SNAPSHOT,
  INITIAL_LOG_FOOD_SNAPSHOT,
  INITIAL_NUTRITION_SNAPSHOT,
  INITIAL_WIDGET_PALETTE,
} from '../widgetSnapshot';

type Node = { name: string; props: Record<string, unknown>; children: Node[] };

// The Android widget runtime (expo-widgets' ExpoWidgetEmittableTree) converts only these views and
// silently ignores any other modifier, so a layout that leans on one renders differently than written.
const mockSupportedViews = [
  'Box',
  'Button',
  'CircularProgressIndicator',
  'Column',
  'Image',
  'LinearProgressIndicator',
  'Row',
  'Spacer',
  'Text',
];
const SUPPORTED_VIEWS = new Set(mockSupportedViews);
// Glance containers hold at most this many children.
const MAX_CHILDREN = 10;
const ACTIVITY_MIN_WIDTH_DP = 156;
const ACTIVITY_MIN_HEIGHT_DP = 100;
const NUTRITION_MIN_WIDTH_DP = 250;
const MIN_MACRO_COLUMN_DP = 110;
const SUPPORTED_MODIFIERS = new Set([
  'background',
  'cornerRadius',
  'fillMaxHeight',
  'fillMaxSize',
  'fillMaxWidth',
  'height',
  'padding',
  'paddingAll',
  'size',
  'width',
  'wrapContentHeight',
  'wrapContentWidth',
]);

jest.mock('@expo/ui/jetpack-compose', () => {
  const view =
    (name: string) =>
    ({ children, ...props }: { children?: unknown } & Record<string, unknown>): Node => ({
      name,
      props: {
        ...props,
        text: ([] as unknown[])
          .concat(children ?? [])
          .flat(Infinity)
          .filter((child) => typeof child === 'string' || typeof child === 'number')
          .join(''),
      },
      children: ([] as unknown[])
        .concat(children ?? [])
        .flat(Infinity)
        .filter((child) => typeof child === 'object' && child !== null) as Node[],
    });

  return Object.fromEntries(mockSupportedViews.map((name) => [name, view(name)]));
});
jest.mock('expo-widgets', () => ({
  createWidget: (_name: string, layout: unknown) => layout,
}));

// expo-widgets' babel plugin replaces each layout function with its source text, which the widget
// runtime evaluates with its own imports in scope; do the same here with the mocked views.
function loadLayout(
  file: string
): (props: object, environment?: { widgetWidthDp: number }) => Node {
  const source = require(file).default as string;
  const views = jest.requireMock('@expo/ui/jetpack-compose') as Record<string, unknown>;
  const modifiers = jest.requireActual('@expo/ui/jetpack-compose/modifiers') as Record<
    string,
    unknown
  >;
  const scope = { ...views, ...modifiers };
  const jsx = (type: (props: object) => Node, props: object) => type(props);

  return new Function('_jsx', '_jsxs', ...Object.keys(scope), `return (${source});`)(
    jsx,
    jsx,
    ...Object.values(scope)
  );
}

const layouts = {
  Nutrition: () => loadLayout('../NutritionWidget.android'),
  SmartCamera: () => loadLayout('../SmartCameraWidget.android'),
  LogFood: () => loadLayout('../LogFoodWidget.android'),
  Cycle: () => loadLayout('../CycleWidget.android'),
  ActivityHeatmap: () => loadLayout('../ActivityHeatmapWidget.android'),
} as const;

const palette = INITIAL_NUTRITION_SNAPSHOT.palette;
const nutrition = {
  ...INITIAL_NUTRITION_SNAPSHOT,
  calories: '1,300',
  calorieTarget: '/ 2,500 kcal',
  calorieProgress: 0.52,
  state: 'ready',
  macros: [
    { label: 'Protein', value: '132 g', progress: 0.7, color: palette.protein },
    { label: 'Carbs', value: '99 g', progress: 0.3, color: palette.carbs },
    { label: 'Fat', value: '34 g', progress: 0.4, color: palette.fat },
  ],
};
const activity = buildActivityWidgetSnapshot({
  date: new Date(2026, 9, 17),
  days: {
    workouts: [{ date: '2026-10-17', value: 1 }],
    nutrition: [{ date: '2026-10-16', value: 3 }],
  },
  palette,
  translate: (key) => key,
});
const cases: [string, keyof typeof layouts, object][] = [
  ['nutrition with data', 'Nutrition', nutrition],
  ['nutrition without data', 'Nutrition', INITIAL_NUTRITION_SNAPSHOT],
  ['camera with artwork', 'SmartCamera', { ...INITIAL_CAMERA_SNAPSHOT, imageUri: 'file:///a.png' }],
  ['camera without artwork', 'SmartCamera', INITIAL_CAMERA_SNAPSHOT],
  ['log food', 'LogFood', INITIAL_LOG_FOOD_SNAPSHOT],
  ['log food with artwork', 'LogFood', { ...INITIAL_LOG_FOOD_SNAPSHOT, imageUri: 'file:///a.png' }],
  ['cycle private', 'Cycle', INITIAL_CYCLE_SNAPSHOT],
  ['activity heatmap with data', 'ActivityHeatmap', activity],
  ['activity heatmap without data', 'ActivityHeatmap', INITIAL_ACTIVITY_SNAPSHOT],
  [
    'cycle with a day count',
    'Cycle',
    {
      ...INITIAL_CYCLE_SNAPSHOT,
      state: 'day',
      title: 'Cycle',
      value: '12',
      caption: 'Day',
      detail: 'Oct 28',
    },
  ],
];

function walk(node: Node, visit: (node: Node) => void) {
  visit(node);
  node.children.forEach((child) => walk(child, visit));
}

describe('Android widget layouts', () => {
  it.each(cases)(
    '%s uses only views and modifiers the widget runtime renders',
    (_label, key, props) => {
      const root = layouts[key]()(props);

      // The native provider turns the first interaction target into the deep link.
      expect(root.name).toBe('Button');
      walk(root, (node) => {
        expect(SUPPORTED_VIEWS.has(node.name)).toBe(true);
        const modifiers = (node.props.modifiers ?? []) as { $type: string }[];
        modifiers.forEach((modifier) => expect(SUPPORTED_MODIFIERS.has(modifier.$type)).toBe(true));
      });
    }
  );

  // The retired values model cached snapshots from the old version.
  const retro = {
    outline: '#101112',
    plate: '#212223',
    outlineWidth: 2,
    offset: 4,
    activity: {
      activeFill: '#aabbcc',
      emptyFill: '#191919',
      cellEdge: '#111000',
      lanePlate: '#313131',
      chrome: {
        labelFill: '#eaeff5',
        labelInk: '#17191b',
        workoutFill: '#22372f',
        workoutInk: '#fafafa',
        foodFill: '#bdf532',
        foodInk: '#101000',
        laneFill: '#272929',
        laneOutline: '#73797e',
        lanePlate: '#516226',
      },
    },
  };
  const retroPalette = { ...palette, retro };

  it.each(cases)(
    '%s keeps its tap target and lets the launcher shape the background',
    (_label, key, props) => {
      const root = layouts[key]()({ ...props, palette: retroPalette });

      expect(root.name).toBe('Button');
      expect(root.props.colors).toMatchObject({
        containerColor:
          key === 'SmartCamera' ||
          key === 'LogFood' ||
          (key === 'ActivityHeatmap' && 'state' in props && props.state === 'ready')
            ? '#00000000'
            : palette.background,
      });
      expect(root.props.modifiers).toEqual([{ $type: 'fillMaxSize' }]);
      expect(root.props.contentPadding).toBeUndefined();
      const layout = JSON.stringify(root);
      for (const oldColor of [retro.outline, retro.plate, retro.activity.lanePlate]) {
        expect(layout).not.toContain(oldColor);
      }
      walk(root, (node) => {
        expect(node.children.length).toBeLessThanOrEqual(MAX_CHILDREN);
        expect(SUPPORTED_VIEWS.has(node.name)).toBe(true);
        const modifiers = (node.props.modifiers ?? []) as { $type: string }[];
        modifiers.forEach((modifier) => expect(SUPPORTED_MODIFIERS.has(modifier.$type)).toBe(true));
      });
    }
  );

  it.each([false, true])('leaves the macro column room at minimum width (retro: %s)', (styled) => {
    const root = layouts.Nutrition()({ ...nutrition, palette: styled ? retroPalette : palette });
    const row = root.children[0];
    type Modifier = { $type: string; width?: number; all?: number };
    const modifiersOf = (node: Node) => (node.props.modifiers ?? []) as Modifier[];
    const fixedWidth = (node: Node) =>
      modifiersOf(node).find((modifier) => modifier.$type === 'width')?.width;
    const padding = modifiersOf(row).find((modifier) => modifier.$type === 'paddingAll')?.all ?? 0;
    const macroColumn = row.children[row.children.length - 1];
    const fixed = row.children.slice(0, -1).map(fixedWidth);

    // The runtime has no weights: everything before the macro column is a fixed width, and the
    // column, as the last child, takes what is left.
    expect(fixed.every((value) => typeof value === 'number')).toBe(true);
    expect(modifiersOf(macroColumn).some((modifier) => modifier.$type === 'fillMaxWidth')).toBe(
      true
    );
    const used = 2 * padding + (fixed as number[]).reduce((a, b) => a + b, 0);
    expect(NUTRITION_MIN_WIDTH_DP - used).toBeGreaterThanOrEqual(MIN_MACRO_COLUMN_DP);
    expect(macroColumn.children).toHaveLength(nutrition.macros.length);
  });

  it.each([
    [false, undefined, ACTIVITY_MIN_WIDTH_DP],
    [true, undefined, ACTIVITY_MIN_WIDTH_DP],
    [false, 110, 110],
    [true, 110, 110],
    [true, 156, 156],
    [true, 212, 212],
    [true, 304, 304],
  ])('fits all 60 heatmap cells (plated: %s, reported width: %s)', (styled, reported, budget) => {
    type Modifier = { $type: string; width?: number; height?: number; color?: string };
    const root = layouts.ActivityHeatmap()(
      { ...activity, palette: styled ? retroPalette : palette },
      reported === undefined ? undefined : { widgetWidthDp: reported }
    );
    const content = root.children[0];
    const modifiersOf = (node: Node) => (node.props.modifiers ?? []) as Modifier[];
    const squares: Node[] = [];
    walk(content, (node) => {
      expect(node.children.length).toBeLessThanOrEqual(MAX_CHILDREN);
      const size = modifiersOf(node).find((modifier) => modifier.$type === 'size');
      if (node.name === 'Box' && size?.height === (styled ? 8 : 9)) {
        squares.push(node);
      }
    });

    expect(squares).toHaveLength(2 * 30);
    const colors = new Set(activity.levelColors);
    const squareHeight = styled ? 8 : 9;
    for (const square of squares) {
      expect(modifiersOf(square)).toEqual(
        expect.arrayContaining([expect.objectContaining({ $type: 'size', height: squareHeight })])
      );
      const face = styled ? square.children[0] : square;
      const fill = modifiersOf(face).find((modifier) => modifier.$type === 'background');
      expect(colors.has(fill?.color as string)).toBe(true);
      if (styled) {
        expect(modifiersOf(square)).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ $type: 'background', color: retro.activity.cellEdge }),
          ])
        );
      }
    }

    // Intrinsic Android layout: rows sum widths, columns sum heights, boxes overlay
    // children. Count the declared padding and cell sizes, not the available fitMax space.
    const measure = (node: Node, axis: 'width' | 'height'): number => {
      const mods = modifiersOf(node) as (Modifier & {
        all?: number;
        start?: number;
        end?: number;
        top?: number;
        bottom?: number;
      })[];
      const fixed = mods.find((mod) => mod.$type === 'size' || mod.$type === axis)?.[axis];
      if (fixed !== undefined) return fixed;
      const lengths = node.children.map((child) => measure(child, axis));
      const sums = axis === 'width' ? node.name === 'Row' : node.name === 'Column';
      const text = node.props.style as { fontSize?: number } | undefined;
      const estimatedLineHeight =
        node.name === 'Text' && axis === 'height' ? Math.ceil((text?.fontSize ?? 11) * 1.25) : 0;
      const body = sums
        ? lengths.reduce((sum, length) => sum + length, 0)
        : Math.max(0, ...lengths);
      const padding = mods.reduce((sum, mod) => {
        if (mod.$type === 'paddingAll') return sum + 2 * (mod.all ?? 0);
        if (mod.$type !== 'padding') return sum;
        return (
          sum +
          (axis === 'width'
            ? (mod.start ?? 0) + (mod.end ?? 0)
            : (mod.top ?? 0) + (mod.bottom ?? 0))
        );
      }, 0);
      return body + estimatedLineHeight + padding;
    };
    const width = measure(content, 'width');
    expect(width).toBeLessThanOrEqual(budget);
    expect(width).toBeGreaterThanOrEqual(budget - 6);
    expect(measure(content, 'height')).toBeLessThanOrEqual(ACTIVITY_MIN_HEIGHT_DP);
  });

  it('fills each heatmap column from top to bottom before moving right', () => {
    type Modifier = { $type: string; height?: number; color?: string };
    const levels = Array.from({ length: 30 }, (_, index) => index % activity.levelColors.length);
    const orderedActivity = {
      ...activity,
      rows: activity.rows.map((row, index) => (index === 0 ? { ...row, levels } : row)),
    };
    const colors: string[] = [];
    walk(layouts.ActivityHeatmap()(orderedActivity), (node) => {
      const modifiers = (node.props.modifiers ?? []) as Modifier[];
      const size = modifiers.find((modifier) => modifier.$type === 'size');
      const fill = modifiers.find((modifier) => modifier.$type === 'background');
      if (node.name === 'Box' && size?.height === 9 && fill?.color) {
        colors.push(fill.color);
      }
    });

    expect(colors.slice(0, 15)).toEqual(
      Array.from({ length: 15 }, (_, column) => activity.levelColors[(column * 2) % 5])
    );
    expect(colors.slice(15, 30)).toEqual(
      Array.from({ length: 15 }, (_, column) => activity.levelColors[(column * 2 + 1) % 5])
    );
  });

  it('uses the heatmap badge and lane accents only inside the Plated widget', () => {
    const normal = layouts.ActivityHeatmap()(activity);
    const styled = layouts.ActivityHeatmap()({ ...activity, palette: retroPalette });
    const serialized = JSON.stringify(styled.children);
    for (const token of [
      retro.activity.chrome.labelFill,
      retro.activity.chrome.foodFill,
      retro.activity.chrome.laneOutline,
      retro.activity.chrome.lanePlate,
    ]) {
      expect(serialized).toContain(token);
      expect(JSON.stringify(normal)).not.toContain(token);
      expect(JSON.stringify(styled.props)).not.toContain(token);
    }
  });

  it('draws the camera shortcut as one tinted icon tile', () => {
    const camera = { fill: '#111111', ink: '#222222' };
    const root = layouts.SmartCamera()({
      ...INITIAL_CAMERA_SNAPSHOT,
      imageUri: 'file:///a.png',
      palette: { ...palette, camera },
    });
    const [tile] = root.children;
    const [mark] = tile.children;
    const [image, brand] = mark.children;

    expect(tile.props.modifiers).toContainEqual({ $type: 'size', width: 64, height: 64 });
    expect(JSON.stringify(tile.props.modifiers)).toContain(camera.fill);
    expect(image.props.tint).toBe(camera.ink);
    expect(brand.props.color).toBe(camera.ink);
  });

  it('stacks a plated camera tile from tinted layers, with white lettering', () => {
    const camera = { fill: '#111111', ink: '#222222', outline: '#333333', plate: '#444444' };
    const layers = {
      plateEdge: 'file:///plate-edge.png',
      plate: 'file:///plate.png',
      edge: 'file:///edge.png',
      face: 'file:///face.png',
      markShadow: 'file:///mark-shadow.png',
      markEdge: 'file:///mark-edge.png',
      mark: 'file:///mark.png',
    };
    const root = layouts.SmartCamera()({
      ...INITIAL_CAMERA_SNAPSHOT,
      layers,
      palette: { ...palette, camera },
    });

    expect(root.children[0].children.map(({ props }) => [props.source, props.tint])).toEqual(
      [
        ['plateEdge', camera.outline],
        ['plate', camera.plate],
        ['edge', camera.outline],
        ['face', camera.fill],
        ['markShadow', camera.plate],
        ['markEdge', camera.outline],
        ['mark', '#ffffff'],
      ].map(([layer, tint]) => [{ uri: layers[layer as keyof typeof layers] }, tint])
    );
  });

  it('draws log food as the same tile as the camera, with its own artwork', () => {
    const props = { ...INITIAL_CAMERA_SNAPSHOT, imageUri: 'file:///a.png' };

    expect(layouts.LogFood()(props)).toEqual(layouts.SmartCamera()(props));
  });

  it('keeps the camera tile inside a narrow launcher cell', () => {
    const root = layouts.SmartCamera()(INITIAL_CAMERA_SNAPSHOT, { widgetWidthDp: 60 });

    expect(root.children[0].props.modifiers).toContainEqual({
      $type: 'size',
      width: 56,
      height: 56,
    });
  });

  it('draws the calories on a ring tinted from the palette', () => {
    const rings: Node[] = [];
    walk(layouts.Nutrition()(nutrition), (node) => {
      if (node.name === 'CircularProgressIndicator') {
        rings.push(node);
      }
    });

    expect(rings).toHaveLength(1);
    expect(rings[0].props).toMatchObject({
      progress: nutrition.calorieProgress,
      color: palette.accent,
      trackColor: palette.track,
    });
  });
});

describe('Android balance scores layout', () => {
  const balancePalette = INITIAL_WIDGET_PALETTE;
  const balanceRetro = {
    outline: '#101112',
    plate: '#212223',
    offset: 4,
    scoreTiles: {
      scoreOutline: '#5a5b5c',
      scorePlate: '#6a6b6c',
      noteOutline: '#7a7b7c',
      notePlate: '#8a8b8c',
      outlineWidth: 2,
      plateOffset: 4,
    },
  };
  const future = Date.now() + 86_400_000;
  const past = Date.now() - 86_400_000;
  const scoreRow = (key: 'training' | 'diet', score: string, expiresAt: number) => ({
    key,
    kind: 'score' as const,
    label: key === 'training' ? 'Training' : 'Diet',
    score,
    caption: 'Strong',
    accessibilityLabel: `${key}: ${score}`,
    tilt: 0,
    expiresAt,
  });
  const noteRow = {
    key: 'diet' as const,
    kind: 'note' as const,
    label: 'Diet',
    score: '',
    caption: 'Log food to see',
    accessibilityLabel: 'Diet: Log food to see',
    tilt: 0,
    expiresAt: future,
  };
  const ready = {
    ...INITIAL_BALANCE_SNAPSHOT,
    state: 'ready' as const,
    title: 'Musclog',
    message: '',
    palette: balancePalette,
    rows: [scoreRow('training', '87', future), scoreRow('diet', '74', future)],
  };
  const render = (props: object, widthDp = 146) =>
    loadLayout('../BalanceScoresWidget.android')(props, { widgetWidthDp: widthDp });
  const texts = (node: Node) => {
    const found: string[] = [];
    walk(node, (child) => {
      if (typeof child.props.text === 'string' && child.props.text !== '') {
        found.push(child.props.text);
      }
    });
    return found;
  };
  const findAll = (node: Node, name: string) => {
    const found: Node[] = [];
    walk(node, (child) => {
      if (child.name === name) {
        found.push(child);
      }
    });
    return found;
  };

  it.each([
    ['ready flat', ready],
    ['ready with a note row', { ...ready, rows: [scoreRow('training', '87', future), noteRow] }],
    ['private', { ...INITIAL_BALANCE_SNAPSHOT, state: 'private' as const, message: 'Tap to open' }],
    ['stale', INITIAL_BALANCE_SNAPSHOT],
    [
      'all rows expired',
      { ...ready, rows: [scoreRow('training', '87', past), scoreRow('diet', '74', past)] },
    ],
    [
      'one row expired',
      { ...ready, rows: [scoreRow('training', '87', past), scoreRow('diet', '74', future)] },
    ],
  ])('%s uses only supported views and modifiers', (_label, props) => {
    const root = render(props);

    expect(root.name).toBe('Button');
    expect(root.props.modifiers).toEqual([{ $type: 'fillMaxSize' }]);
    walk(root, (node) => {
      expect(SUPPORTED_VIEWS.has(node.name)).toBe(true);
      ((node.props.modifiers ?? []) as { $type: string }[]).forEach((modifier) =>
        expect(SUPPORTED_MODIFIERS.has(modifier.$type)).toBe(true)
      );
      expect(node.children.length).toBeLessThanOrEqual(MAX_CHILDREN);
    });
  });

  it('draws both scores with their labels in two columns around a divider', () => {
    const root = render(ready);
    const found = texts(root);

    expect(found).toEqual(expect.arrayContaining(['Training', '87', 'Diet', '74']));
    expect(findAll(root, 'Column')).toHaveLength(2);
    const dividers = findAll(root, 'Box').filter((box) =>
      JSON.stringify(box.props.modifiers ?? []).includes(balancePalette.scoreTiles!.divider)
    );
    expect(dividers).toHaveLength(1);
  });

  it('paints the plated score tiles from the retro outline and plate', () => {
    const root = render({ ...ready, palette: { ...balancePalette, retro: balanceRetro } });
    const colors = JSON.stringify(root);

    expect(colors).toContain(balanceRetro.scoreTiles.scoreOutline);
    expect(colors).toContain(balanceRetro.scoreTiles.scorePlate);
    expect(render(ready)).not.toEqual(root);
  });

  it('shows a note in place of a score without a number', () => {
    const found = texts(render({ ...ready, rows: [scoreRow('training', '87', future), noteRow] }));

    expect(found).toContain('Log food to see');
    expect(found).not.toContain('74');
  });

  it('shows the message for a private or stale widget and no scores', () => {
    const privateTexts = texts(
      render({ ...INITIAL_BALANCE_SNAPSHOT, state: 'private', message: 'Tap to open' })
    );
    const staleTexts = texts(render(INITIAL_BALANCE_SNAPSHOT));

    expect(privateTexts).toContain('Tap to open');
    expect(staleTexts).toContain(INITIAL_BALANCE_SNAPSHOT.message);
    expect(staleTexts).not.toContain('87');
  });

  it('replaces every score with the refresh prompt once all rows have expired', () => {
    const found = texts(
      render({
        ...ready,
        refreshMessage: 'Open Musclog to refresh',
        rows: [scoreRow('training', '87', past), scoreRow('diet', '74', past)],
      })
    );

    expect(found).toContain('Open Musclog to refresh');
    expect(found).not.toContain('87');
    expect(found).not.toContain('74');
  });

  it('keeps the live score when only one row has expired', () => {
    const found = texts(
      render({
        ...ready,
        refreshMessage: 'Open Musclog to refresh',
        rows: [scoreRow('training', '87', past), scoreRow('diet', '74', future)],
      })
    );

    expect(found).toContain('74');
    expect(found).toContain('Open Musclog to refresh');
    expect(found).not.toContain('87');
  });

  it('fits two columns and the divider in a 146dp widget', () => {
    const columns = findAll(render(ready, 146), 'Column');
    const widths = columns.map((column) =>
      (column.props.modifiers as { $type: string; width?: number }[]).find(
        (modifier) => modifier.$type === 'width'
      )
    );

    expect(widths.every((width) => width !== undefined)).toBe(true);
    const total = widths.reduce((sum, width) => sum + (width?.width ?? 0), 0) + 1;
    expect(total).toBeLessThanOrEqual(146);
  });

  it('fits one column with three caption lines in a one-cell height', () => {
    const root = render({
      ...ready,
      rows: [
        { ...scoreRow('training', '87', future), caption: 'Strong and steady training' },
        scoreRow('diet', '74', future),
      ],
    });
    const [column] = findAll(root, 'Column');
    const caption = findAll(column, 'Text').find((text) => text.props.maxLines === 3);
    const label = findAll(column, 'Text').find((text) => text.props.maxLines === 1);
    const face = findAll(column, 'Box').find((box) =>
      (box.props.modifiers as { $type: string; height?: number }[]).some(
        (modifier) => modifier.$type === 'size' && modifier.height === 28
      )
    );
    const captionSize = (caption?.props.style as { fontSize: number }).fontSize;
    const labelSize = (label?.props.style as { fontSize: number }).fontSize;
    const LINE_HEIGHT = 1.2;
    const SPACING_DP = 10;
    const used = 3 * captionSize * LINE_HEIGHT + labelSize * LINE_HEIGHT + 28 + SPACING_DP;

    expect(caption).toBeDefined();
    expect(face).toBeDefined();
    expect(used).toBeLessThanOrEqual(ACTIVITY_MIN_HEIGHT_DP);
  });
});
