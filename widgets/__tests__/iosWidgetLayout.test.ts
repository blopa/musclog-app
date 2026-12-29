import { INITIAL_ACTIVITY_SNAPSHOT, type ActivityWidgetSnapshot } from '../activityWidgetSnapshot';
import { INITIAL_BALANCE_SNAPSHOT, type BalanceWidgetSnapshot } from '../balanceWidgetSnapshot';
import { INITIAL_WIDGET_PALETTE } from '../widgetSnapshot';

type Node = { name: string; props: Record<string, unknown>; children: Node[] };

const mockViewNames = ['HStack', 'Image', 'Link', 'RoundedRectangle', 'Spacer', 'Text', 'VStack'];
const mockModifierNames = [
  'accessibilityElement',
  'accessibilityLabel',
  'background',
  'containerBackground',
  'font',
  'frame',
  'italic',
  'lineLimit',
  'minimumScaleFactor',
  'multilineTextAlignment',
  'padding',
  'rotationEffect',
  'shadow',
  'widgetURL',
];

jest.mock('@expo/ui/swift-ui', () => {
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

  return Object.fromEntries(mockViewNames.map((name) => [name, view(name)]));
});
jest.mock('expo-widgets', () => ({
  createWidget: (_name: string, layout: unknown) => layout,
}));
jest.mock('@expo/ui/swift-ui/modifiers', () => {
  const modifier =
    (name: string) =>
    (...args: unknown[]) => ({ $type: name, args });

  return {
    ...Object.fromEntries(mockModifierNames.map((name) => [name, modifier(name)])),
    foregroundStyle: (style: string) => ({
      $type: 'foregroundStyle',
      style: { type: 'color', color: style },
    }),
    shapes: { roundedRectangle: (options: unknown) => ({ shape: 'roundedRectangle', options }) },
  };
});

function loadLayout(
  file = '../ActivityHeatmapWidget'
): (props: ActivityWidgetSnapshot, environment: { widgetFamily: string }) => Node {
  const source = require(file).default as string;
  const views = jest.requireMock('@expo/ui/swift-ui') as Record<string, unknown>;
  const modifiers = jest.requireMock('@expo/ui/swift-ui/modifiers') as Record<string, unknown>;
  const scope = { ...views, ...modifiers };
  const jsx = (type: (props: object) => Node, props: object) => type(props);

  return new Function('_jsx', '_jsxs', ...Object.keys(scope), `return (${source});`)(
    jsx,
    jsx,
    ...Object.values(scope)
  );
}

function walk(node: Node, visit: (node: Node) => void) {
  visit(node);
  node.children.forEach((child) => walk(child, visit));
}

describe('iOS activity heatmap layout', () => {
  it('orders the small-widget days down each column before moving right', () => {
    const levelColors = ['#000000', '#111111', '#222222', '#333333', '#444444'];
    const snapshot: ActivityWidgetSnapshot = {
      ...INITIAL_ACTIVITY_SNAPSHOT,
      state: 'ready',
      title: 'Last 30 days',
      levelColors,
      rows: [
        {
          key: 'workouts',
          label: 'Workouts',
          levels: Array.from({ length: 30 }, (_, index) => index % levelColors.length),
        },
        {
          key: 'nutrition',
          label: 'Nutrition',
          levels: Array.from({ length: 30 }, (_, index) => (index + 2) % levelColors.length),
        },
      ],
    };
    const rendered = loadLayout()(snapshot, { widgetFamily: 'systemSmall' });
    const dayRows: string[][] = [];

    walk(rendered, (node) => {
      if (
        node.name !== 'HStack' ||
        !node.children.some((child) => child.name === 'RoundedRectangle')
      ) {
        return;
      }

      dayRows.push(
        node.children.map((cell) => {
          const modifiers = cell.props.modifiers as { $type: string; style?: { color?: string } }[];
          const foreground = modifiers.find((modifier) => modifier.$type === 'foregroundStyle');
          return foreground?.style?.color ?? '';
        })
      );
    });

    const top = Array.from({ length: 10 }, (_, column) => levelColors[(column * 3) % 5]);
    const middle = Array.from({ length: 10 }, (_, column) => levelColors[(column * 3 + 1) % 5]);
    const bottom = Array.from({ length: 10 }, (_, column) => levelColors[(column * 3 + 2) % 5]);

    expect(dayRows).toHaveLength(6);
    expect(dayRows.slice(0, 3)).toEqual([top, middle, bottom]);
    expect(dayRows.slice(3, 6)).toEqual([
      Array.from({ length: 10 }, (_, column) => levelColors[(column * 3 + 2) % 5]),
      Array.from({ length: 10 }, (_, column) => levelColors[(column * 3 + 3) % 5]),
      Array.from({ length: 10 }, (_, column) => levelColors[(column * 3 + 4) % 5]),
    ]);
  });
});

describe('iOS balance scores layout', () => {
  const future = Date.now() + 86_400_000;
  const past = Date.now() - 86_400_000;
  const scoreRow = (key: 'training' | 'diet', score: string, expiresAt: number) => ({
    key,
    kind: 'score' as const,
    label: key === 'training' ? 'Training' : 'Diet',
    score,
    caption: 'Strong',
    accessibilityLabel: `${key === 'training' ? 'Training' : 'Diet'}: ${score} out of 100, Strong`,
    tilt: 0,
    expiresAt,
  });
  const ready: BalanceWidgetSnapshot = {
    ...INITIAL_BALANCE_SNAPSHOT,
    state: 'ready',
    title: 'Musclog',
    message: '',
    url: 'com.werules.logger://open-progress',
    palette: INITIAL_WIDGET_PALETTE,
    rows: [
      scoreRow('training', '87', future),
      {
        key: 'diet',
        kind: 'note',
        label: 'Diet',
        score: '',
        caption: 'Log food to see',
        accessibilityLabel: 'Diet: Log food to see',
        tilt: 0,
        expiresAt: future,
      },
    ],
  };
  const renderBalance = (props: BalanceWidgetSnapshot, widgetFamily: string) =>
    loadLayout('../BalanceScoresWidget')(props as unknown as ActivityWidgetSnapshot, {
      widgetFamily,
    });
  const texts = (node: Node) => {
    const found: string[] = [];
    walk(node, (child) => {
      if (typeof child.props.text === 'string' && child.props.text !== '') {
        found.push(child.props.text);
      }
    });
    return found;
  };
  const labelsOf = (node: Node) => {
    const found: string[] = [];
    walk(node, (child) => {
      const modifiers = (child.props.modifiers ?? []) as { $type: string; args?: unknown[] }[];
      const label = modifiers.find((modifier) => modifier.$type === 'accessibilityLabel');
      if (child.name === 'VStack' && label) {
        found.push(label.args?.[0] as string);
      }
    });
    return found;
  };

  it.each(['systemSmall', 'systemMedium'])(
    '%s shows both scores and labels, each column named like its row',
    (family) => {
      const root = renderBalance(ready, family);
      const found = texts(root);

      expect(found).toEqual(expect.arrayContaining(['Training', '87', 'Diet', 'Log food to see']));
      expect(labelsOf(root)).toEqual(ready.rows.map((row) => row.accessibilityLabel));
    }
  );

  it.each(['systemSmall', 'systemMedium'])(
    '%s links to the snapshot url from the root',
    (family) => {
      const root = renderBalance(ready, family);

      expect(root.name).toBe('Link');
      expect(root.props.destination).toBe(ready.url);
    }
  );

  it.each([
    ['private', { ...INITIAL_BALANCE_SNAPSHOT, state: 'private' as const, message: 'Tap to open' }],
    ['stale', { ...INITIAL_BALANCE_SNAPSHOT, message: 'Open Musclog to refresh' }],
  ])('%s shows its message in place of the scores', (_label, props) => {
    for (const family of ['systemSmall', 'systemMedium']) {
      const root = renderBalance(props, family);

      expect(texts(root)).toContain(props.message);
      expect(texts(root)).not.toContain('87');
      expect(root.props.destination).toBe(props.url);
    }
  });

  it('keeps every iOS widget view and modifier inside the supported set', () => {
    for (const family of ['systemSmall', 'systemMedium']) {
      walk(renderBalance(ready, family), (node) => {
        expect(mockViewNames).toContain(node.name);
        ((node.props.modifiers ?? []) as { $type: string }[]).forEach((modifier) =>
          expect(mockModifierNames.concat(['foregroundStyle']).includes(modifier.$type)).toBe(true)
        );
      });
    }
  });
});
