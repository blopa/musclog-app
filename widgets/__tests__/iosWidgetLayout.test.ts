import { INITIAL_ACTIVITY_SNAPSHOT, type ActivityWidgetSnapshot } from '../activityWidgetSnapshot';

type Node = { name: string; props: Record<string, unknown>; children: Node[] };

const mockViewNames = ['HStack', 'Image', 'Link', 'RoundedRectangle', 'Spacer', 'Text', 'VStack'];
const mockModifierNames = [
  'accessibilityLabel',
  'background',
  'containerBackground',
  'font',
  'frame',
  'lineLimit',
  'minimumScaleFactor',
  'padding',
  'shadow',
  'widgetURL',
];

jest.mock('@expo/ui/swift-ui', () => {
  const view =
    (name: string) =>
    ({ children, ...props }: { children?: unknown } & Record<string, unknown>): Node => ({
      name,
      props,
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

function loadLayout(): (
  props: ActivityWidgetSnapshot,
  environment: { widgetFamily: string }
) => Node {
  const source = require('../ActivityHeatmapWidget').default as string;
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
