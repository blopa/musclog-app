import { DIET_BALANCE_BAND_KEYS } from '@/components/progress/dietBalanceCopy';
import { TRAINING_BALANCE_BAND_KEYS } from '@/components/progress/trainingBalanceCopy';
import deDietBalance from '@/lang/locales/de-de/dietBalance.json';
import deTrainingBalance from '@/lang/locales/de-de/trainingBalance.json';
import deWidgets from '@/lang/locales/de-de/widgets.json';
import enDietBalance from '@/lang/locales/en-us/dietBalance.json';
import enTrainingBalance from '@/lang/locales/en-us/trainingBalance.json';
import enWidgets from '@/lang/locales/en-us/widgets.json';
import esDietBalance from '@/lang/locales/es-es/dietBalance.json';
import esTrainingBalance from '@/lang/locales/es-es/trainingBalance.json';
import esWidgets from '@/lang/locales/es-es/widgets.json';
import frDietBalance from '@/lang/locales/fr-fr/dietBalance.json';
import frTrainingBalance from '@/lang/locales/fr-fr/trainingBalance.json';
import frWidgets from '@/lang/locales/fr-fr/widgets.json';
import itDietBalance from '@/lang/locales/it-it/dietBalance.json';
import itTrainingBalance from '@/lang/locales/it-it/trainingBalance.json';
import itWidgets from '@/lang/locales/it-it/widgets.json';
import nlDietBalance from '@/lang/locales/nl-nl/dietBalance.json';
import nlTrainingBalance from '@/lang/locales/nl-nl/trainingBalance.json';
import nlWidgets from '@/lang/locales/nl-nl/widgets.json';
import plDietBalance from '@/lang/locales/pl-pl/dietBalance.json';
import plTrainingBalance from '@/lang/locales/pl-pl/trainingBalance.json';
import plWidgets from '@/lang/locales/pl-pl/widgets.json';
import ptDietBalance from '@/lang/locales/pt-br/dietBalance.json';
import ptTrainingBalance from '@/lang/locales/pt-br/trainingBalance.json';
import ptWidgets from '@/lang/locales/pt-br/widgets.json';
import ruDietBalance from '@/lang/locales/ru-ru/dietBalance.json';
import ruTrainingBalance from '@/lang/locales/ru-ru/trainingBalance.json';
import ruWidgets from '@/lang/locales/ru-ru/widgets.json';
import trDietBalance from '@/lang/locales/tr-tr/dietBalance.json';
import trTrainingBalance from '@/lang/locales/tr-tr/trainingBalance.json';
import trWidgets from '@/lang/locales/tr-tr/widgets.json';
import { resolveTheme } from '@/theme';

import { buildActivityWidgetSnapshot, INITIAL_ACTIVITY_SNAPSHOT } from '../activityWidgetSnapshot';
import { INITIAL_BALANCE_SNAPSHOT } from '../balanceWidgetSnapshot';
import { INITIAL_CYCLE_SNAPSHOT } from '../cycleWidgetSnapshot';
import { stickerGeometry } from '../scoreStickerGeometry';
import {
  INITIAL_CAMERA_SNAPSHOT,
  INITIAL_LOG_FOOD_SNAPSHOT,
  INITIAL_NUTRITION_SNAPSHOT,
  INITIAL_WIDGET_PALETTE,
  widgetPalette,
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
type Environment = { widgetWidthDp?: number; widgetHeightDp?: number; fontScale?: number };

function loadLayout(file: string): (props: object, environment?: Environment) => Node {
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
  NutritionCompact: () => loadLayout('../NutritionCompactWidget.android'),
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
    { label: 'Protein', shortLabel: 'P', value: '132 g', progress: 0.7, color: palette.protein },
    { label: 'Carbs', shortLabel: 'C', value: '99 g', progress: 0.3, color: palette.carbs },
    { label: 'Fat', shortLabel: 'F', value: '34 g', progress: 0.4, color: palette.fat },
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
  ['compact nutrition with data', 'NutritionCompact', nutrition],
  ['compact nutrition without data', 'NutritionCompact', INITIAL_NUTRITION_SNAPSHOT],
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

function renderedText(node: Node, out: string[] = []): string[] {
  if (node.name === 'Text') {
    out.push(String(node.props.text ?? ''));
  }
  node.children.forEach((child) => renderedText(child, out));
  return out;
}

describe('Android compact nutrition layout', () => {
  it('shows each macro value and its short name at half width without the full label', () => {
    const root = layouts.NutritionCompact()(nutrition, { widgetWidthDp: 146, widgetHeightDp: 96 });
    const text = renderedText(root);

    for (const value of ['132 g', '99 g', '34 g', 'P', 'C', 'F']) {
      expect(text).toContain(value);
    }
    expect(text).not.toContain('Protein');
  });
});

describe('Android balance scores layout', () => {
  const balancePalette = INITIAL_WIDGET_PALETTE;
  const balanceRetro = {
    card: {
      fill: '#1a1b1c',
      outline: '#2a2b2c',
      plate: '#3a3b3c',
      outlineWidth: 2,
      plateOffset: 4,
    },
    scoreTiles: {
      scoreOutline: '#5a5b5c',
      scorePlate: '#6a6b6c',
      noteOutline: '#7a7b7c',
      notePlate: '#8a8b8c',
      outlineWidth: 2,
      plateOffset: 4,
    },
    activity: { activeFill: '#4a4b4c', emptyFill: '#4d4e4f', cellEdge: '#5d5e5f' },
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
  const platedPalette = { ...balancePalette, retro: balanceRetro };
  let layout: ReturnType<typeof loadLayout> | undefined;
  const render = (props: object, widthDp = 146, heightDp = 96, fontScale = 1) => {
    layout ??= loadLayout('../BalanceScoresWidget.android');

    return layout(props, { widgetWidthDp: widthDp, widgetHeightDp: heightDp, fontScale });
  };
  const sticker = { uri: 'file:///balance-sticker-87.png', width: 44, height: 37 };
  type Modifier = {
    $type: string;
    width?: number;
    height?: number;
    all?: number;
    start?: number;
    top?: number;
    end?: number;
    bottom?: number;
    color?: string;
  };
  const modifiersOf = (node: Node) => (node.props.modifiers ?? []) as Modifier[];
  const modifierOf = (node: Node, type: string) =>
    modifiersOf(node).find((modifier) => modifier.$type === type);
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
    ['ready plated', { ...ready, palette: platedPalette }],
    [
      'ready plated with stickers',
      { ...ready, palette: platedPalette, rows: ready.rows.map((row) => ({ ...row, sticker })) },
    ],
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

  it('stacks one row per score with the sticker left of its label and caption', () => {
    const root = render(ready);
    const [body] = root.children;
    const [first, divider, second] = body.children;

    expect(body.children).toHaveLength(3);
    expect([first.name, divider.name, second.name]).toEqual(['Row', 'Box', 'Row']);
    expect(modifierOf(divider, 'background')?.color).toBe(balancePalette.scoreTiles!.divider);
    expect(findAll(root, 'Row')).toHaveLength(2);
    for (const [row, score, label] of [
      [first, '87', 'Training'],
      [second, '74', 'Diet'],
    ] as const) {
      const [face, , copy] = row.children;
      expect(texts(face)).toEqual([score]);
      expect(copy.name).toBe('Column');
      expect(texts(copy)).toEqual([label, 'Strong']);
    }
  });

  it('gives a single score one row and no divider', () => {
    const root = render({ ...ready, rows: [scoreRow('training', '87', future)] });

    expect(findAll(root, 'Row')).toHaveLength(1);
    expect(JSON.stringify(root)).not.toContain(balancePalette.scoreTiles!.divider);
  });

  it('draws a plated card well inside a see-through slot', () => {
    const root = render({ ...ready, palette: platedPalette });

    expect(root.props.colors).toMatchObject({ containerColor: '#00000000' });
    const [plate, card] = root.children[0].children;
    for (const wrapper of [plate, card]) {
      const inset = modifierOf(wrapper, 'padding')!;
      for (const side of [inset.start, inset.top, inset.end, inset.bottom]) {
        expect(side).toBeGreaterThanOrEqual(5);
      }
    }

    expect(JSON.stringify(plate)).toContain(balanceRetro.card.plate);
    expect(JSON.stringify(card)).toContain(balanceRetro.card.outline);
    expect(JSON.stringify(card)).toContain(balanceRetro.card.fill);
  });

  it('fills a flat slot with the palette background and draws no card', () => {
    const root = render(ready);

    expect(root.props.colors).toMatchObject({ containerColor: balancePalette.background });
    expect(root.children).toHaveLength(1);
    expect(root.children[0].name).toBe('Column');
  });

  it('paints the plated score faces from the retro outline', () => {
    const colors = JSON.stringify(render({ ...ready, palette: platedPalette }));

    expect(colors).toContain(balanceRetro.scoreTiles.scoreOutline);
    expect(JSON.stringify(render(ready))).not.toContain(balanceRetro.scoreTiles.scoreOutline);
  });

  it('draws a sticker picture in place of the digits', () => {
    const root = render({
      ...ready,
      palette: platedPalette,
      rows: [{ ...scoreRow('training', '87', future), sticker }],
    });
    const [image] = findAll(root, 'Image');

    expect(image.props.source).toEqual({ uri: sticker.uri });
    expect(image.props.contentDescription).toBe('training: 87');
    expect(modifierOf(image, 'size')).toMatchObject({ width: 44, height: 37 });
    expect(texts(root)).not.toContain('87');
  });

  it('writes the digits as text without a sticker', () => {
    const root = render({ ...ready, palette: platedPalette });

    expect(findAll(root, 'Image')).toHaveLength(0);
    expect(texts(root)).toEqual(expect.arrayContaining(['87', '74']));
  });

  it('drops the sticker of an expired row and shows the refresh message', () => {
    const root = render(
      {
        ...ready,
        refreshMessage: 'Open Musclog',
        rows: [
          { ...scoreRow('training', '87', past), sticker },
          { ...scoreRow('diet', '74', future), sticker },
        ],
      },
      172,
      104
    );

    expect(findAll(root, 'Image')).toHaveLength(1);
    expect(texts(root)).toEqual(expect.arrayContaining(['–', 'Open Musclog']));
  });

  it('omits the refresh message of an expired row when it cannot fit', () => {
    const refreshMessage = 'W'.repeat(60);
    const found = texts(
      render({
        ...ready,
        refreshMessage,
        rows: [scoreRow('training', '87', past), scoreRow('diet', '74', future)],
      })
    );

    expect(found).not.toContain(refreshMessage);
    expect(found).toEqual(expect.arrayContaining(['Training', '–', 'Diet', '74']));
  });

  it('shows a note in place of a score without a number', () => {
    const found = texts(render({ ...ready, rows: [scoreRow('training', '87', future), noteRow] }));

    expect(found).toContain('Log food to see');
    expect(found).toContain('–');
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

  const platedTheme = resolveTheme('kinetic-depth', { isPlated: true });
  const themePalette = widgetPalette(platedTheme.colors, platedTheme.skin);
  const locales = {
    'de-de': [deWidgets, deTrainingBalance, deDietBalance],
    'en-us': [enWidgets, enTrainingBalance, enDietBalance],
    'es-es': [esWidgets, esTrainingBalance, esDietBalance],
    'fr-fr': [frWidgets, frTrainingBalance, frDietBalance],
    'it-it': [itWidgets, itTrainingBalance, itDietBalance],
    'nl-nl': [nlWidgets, nlTrainingBalance, nlDietBalance],
    'pl-pl': [plWidgets, plTrainingBalance, plDietBalance],
    'pt-br': [ptWidgets, ptTrainingBalance, ptDietBalance],
    'ru-ru': [ruWidgets, ruTrainingBalance, ruDietBalance],
    'tr-tr': [trWidgets, trTrainingBalance, trDietBalance],
  } as const;
  const slots = [
    [146, 80],
    [156, 96],
    [172, 104],
  ] as const;
  const fontScales = [1, 1.3] as const;
  const lastKey = (key: string) => key.split('.').pop()!;

  function readingsOf(locale: keyof typeof locales) {
    const [widgets, training, diet] = locales[locale];
    const copy = widgets.widgets.balance;
    const rowsOf = (
      key: 'training' | 'diet',
      score: string,
      bands: Record<string, string>,
      bandKeys: Record<string, string>,
      notes: string[]
    ) => {
      const tilt = key === 'training' ? -8 : -12;
      const base = {
        key,
        label: copy[key],
        accessibilityLabel: key,
        tilt,
        expiresAt: future,
      };

      return (alone: boolean) => {
        const sized = (kind: 'score' | 'note', text: string) => {
          const { width, height } = stickerGeometry({
            text,
            tilt,
            alone,
            ...themePalette.retro!.scoreTiles!,
          });

          return { uri: `file:///${kind}.png`, width, height };
        };

        return [
          ...Object.values(bandKeys).map((bandKey) => ({
            ...base,
            kind: 'score' as const,
            score,
            caption: bands[lastKey(bandKey)],
            sticker: sized('score', score),
          })),
          ...notes.map((note) => ({
            ...base,
            kind: 'note' as const,
            score: '',
            caption: note,
            sticker: sized('note', '–'),
          })),
        ];
      };
    };

    return {
      training: rowsOf(
        'training',
        '100',
        training.trainingBalance.bands,
        TRAINING_BALANCE_BAND_KEYS,
        [copy.takingShape, copy.easingBack, copy.cardioOnly]
      ),
      diet: rowsOf('diet', '100', diet.dietBalance.bands, DIET_BALANCE_BAND_KEYS, [
        copy.moreDays,
        copy.missingData,
      ]),
    };
  }

  const widthEstimate = (text: string, bold: boolean) =>
    Array.from(text).reduce((total, letter) => {
      if (/[mwMWжшщюмфыЖШЩЮМФЫ]/.test(letter)) {
        return total + 0.88;
      }

      if (/[iljtfrI1 .,']/.test(letter)) {
        return total + 0.36;
      }

      return total + (letter === letter.toLowerCase() ? 0.55 : 0.68);
    }, 0) * (bold ? 1.04 : 1);

  function wrappedLines(text: string, bold: boolean, size: number, available: number) {
    let lines = 1;
    let line = '';
    for (const word of text.split(' ')) {
      if (widthEstimate(word, bold) * size > available) {
        return Infinity;
      }

      const next = line === '' ? word : `${line} ${word}`;
      if (widthEstimate(next, bold) * size > available) {
        lines += 1;
        line = word;
      } else {
        line = next;
      }
    }

    return lines;
  }

  function cardContent(root: Node, widthDp: number, heightDp: number) {
    const card = root.children[0].children[1];
    const inset = modifierOf(card, 'padding')!;
    const [outline] = card.children;
    const border = modifierOf(outline, 'paddingAll')!.all!;

    return {
      width: widthDp - inset.start! - inset.end! - 2 * border,
      height: heightDp - inset.top! - inset.bottom! - 2 * border,
      body: outline.children[0].children[0],
    };
  }

  type Problem = string;

  function rowProblems(
    drawn: Node,
    cardWidth: number,
    cardHeight: number,
    fontScale: number,
    where: string,
    readable: boolean,
    expectedCaption: string
  ): Problem[] {
    const isHeaded = drawn.name === 'Column';
    const row = isHeaded ? drawn.children[2] : drawn;
    const [face, spacer, copy] = row.children;
    const inset = modifierOf(drawn, 'padding')!;
    const contentWidth = cardWidth - inset.start! - inset.end!;
    const besideFace =
      contentWidth - modifierOf(face, 'width')!.width! - modifierOf(spacer, 'width')!.width!;
    const [label, caption] = isHeaded ? [drawn.children[0], copy.children[0]] : copy.children;
    const problems: Problem[] = [];
    const heights: number[] = [];
    [label, caption].forEach((node, index) => {
      if (!node) {
        return;
      }

      const bold = index === 0;
      const available = isHeaded && bold ? contentWidth : besideFace;
      const text = node.props.text as string;
      const size = (node.props.style as { fontSize: number }).fontSize * fontScale;
      const lines = wrappedLines(text, bold, size, available);
      heights.push(lines * size * 1.2);
      if (lines > (node.props.maxLines as number)) {
        problems.push(`${where}: "${text}" does not fit ${Math.floor(available)}dp at ${size}dp`);
      }

      if (readable && size < (bold ? 10 : 8.5) - 1e-9) {
        problems.push(`${where}: "${text}" is only ${size}dp`);
      }
    });
    if (readable && !caption) {
      problems.push(`${where}: caption "${expectedCaption}" of "${label.props.text}" is omitted`);
    }

    const [labelHeight, captionHeight = 0] = heights;
    const rowHeight = modifierOf(row, 'height')!.height!;
    const overflows = isHeaded
      ? captionHeight > rowHeight || labelHeight + 2 + rowHeight > cardHeight
      : labelHeight + captionHeight > rowHeight;
    const [picture] = findAll(face, 'Image');
    if (overflows || modifierOf(picture, 'size')!.height! > rowHeight) {
      problems.push(`${where}: "${label.props.text}" rows are taller than the slot`);
    }

    return problems;
  }

  it.each(Object.keys(locales) as (keyof typeof locales)[])(
    'holds every %s label and caption in each slot and font scale',
    (locale) => {
      const readings = readingsOf(locale);
      const pairs = readings
        .training(false)
        .flatMap((training) => readings.diet(false).map((diet) => [training, diet]));
      const singles = [...readings.training(true), ...readings.diet(true)].map((row) => [row]);
      const problems = new Set<Problem>();

      for (const rows of [...singles, ...pairs]) {
        for (const [widthDp, heightDp] of slots) {
          for (const fontScale of fontScales) {
            const root = render(
              { ...ready, palette: themePalette, rows },
              widthDp,
              heightDp,
              fontScale
            );
            const content = cardContent(root, widthDp, heightDp);
            const where = `${rows.length} row ${widthDp}x${heightDp} x${fontScale}`;
            const drawn = content.body.children.filter((child) => child.name !== 'Box');
            const readable = widthDp === 172 && fontScale === 1;
            expect(drawn).toHaveLength(rows.length);
            drawn.forEach((row, index) =>
              rowProblems(
                row,
                content.width,
                content.height,
                fontScale,
                where,
                readable,
                rows[index].caption
              ).forEach((problem) => problems.add(problem))
            );
          }
        }
      }

      expect([...problems]).toEqual([]);
    }
  );

  it.each(Object.keys(locales) as (keyof typeof locales)[])(
    'holds the %s private and stale messages in each slot and font scale',
    (locale) => {
      const [widgets] = locales[locale];
      const problems: Problem[] = [];

      for (const message of [widgets.widgets.balance.tapToOpen, widgets.widgets.refresh]) {
        for (const [widthDp, heightDp] of slots) {
          for (const fontScale of fontScales) {
            const root = render(
              { ...ready, palette: themePalette, state: 'private', rows: [], message },
              widthDp,
              heightDp,
              fontScale
            );
            const content = cardContent(root, widthDp, heightDp);
            const inset = modifierOf(content.body, 'padding')!;
            const drawn = content.body.children.filter((child) => child.name === 'Text');
            const text = drawn[drawn.length - 1];
            const size = (node: Node) =>
              (node.props.style as { fontSize: number }).fontSize * fontScale;
            const width = content.width - inset.start! - inset.end!;
            const lines = wrappedLines(message, true, size(text), width);
            const titleHeight = drawn.length > 1 ? size(drawn[0]) * 1.2 : 0;
            const tall = titleHeight + 2 + lines * size(text) * 1.2;
            if (
              lines > (text.props.maxLines as number) ||
              tall > content.height - inset.top! - inset.bottom!
            ) {
              problems.push(`${widthDp}x${heightDp} x${fontScale}: "${message}"`);
            }
          }
        }
      }

      expect(problems).toEqual([]);
    }
  );
});
