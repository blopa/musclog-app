import { readFileSync } from 'fs';
import { join } from 'path';

import { Children, isValidElement, type ReactElement } from 'react';

import { LoggyCameoBackdrop } from '@/components/loggy/LoggyCameoBackdrop';
import { LOGGY_PALETTE } from '@/constants/loggyPalette';
import { LOGGY_CLASSIC, LOGGY_COLORS_BY_THEME, loggyBackdropColors } from '@/constants/loggyTheme';

jest.mock('react-native-svg', () => ({
  __esModule: true,
  default: 'Svg',
  G: 'G',
  Path: 'Path',
}));

let mockColors: Record<string, string> = LOGGY_CLASSIC;

jest.mock('@/components/loggy/useLoggyColors', () => ({
  useLoggyColors: () => mockColors,
}));

type Part = 'shadow' | 'wood' | 'grain' | 'ring';
type PathProps = { d: string; fill?: string; stroke?: string };
type GroupProps = { transform?: string; children?: unknown };

const SVG = readFileSync(
  join(__dirname, '..', '..', '..', 'assets', 'avatars', 'loggy-cameo-backdrop.svg'),
  'utf8'
);

function artworkPaths(): [Part, string][] {
  const partOf: Record<string, Part> = { s0: 'wood', s1: 'grain', s2: 'ring', s3: 'shadow' };

  return [...SVG.matchAll(/<path class="(s\d)" d="([^"]+)"\/>/g)].map(([, cls, d]) => [
    partOf[cls],
    d,
  ]);
}

function renderBackdrop(
  size = 162
): ReactElement<{ width: number; height: number; children: unknown }> {
  return LoggyCameoBackdrop({ size }) as ReactElement<{
    width: number;
    height: number;
    children: unknown;
  }>;
}

function elements(children: unknown): ReactElement<PathProps & GroupProps>[] {
  return Children.toArray(children as never).filter(
    (child): child is ReactElement<PathProps & GroupProps> => isValidElement(child)
  );
}

function shadowGroup(svg: ReactElement<{ children: unknown }>): ReactElement<GroupProps> {
  const [group] = elements(svg.props.children).filter((child) => child.type === 'G');

  return group;
}

function drawnParts(svg: ReactElement<{ children: unknown }>, wood: string): [Part, PathProps][] {
  return elements(svg.props.children).flatMap((child): [Part, PathProps][] => {
    if (child.type === 'G') {
      return elements(child.props.children).map((path) => ['shadow', path.props]);
    }

    if (child.props.stroke !== undefined && child.props.fill === 'none') {
      return [['ring', child.props]];
    }

    return [[child.props.fill === wood ? 'wood' : 'grain', child.props]];
  });
}

describe('LoggyCameoBackdrop', () => {
  afterEach(() => {
    mockColors = LOGGY_CLASSIC;
  });

  it('draws exactly the paths of the artwork, in order, each with its part', () => {
    const classic = loggyBackdropColors(LOGGY_CLASSIC);
    const drawn = drawnParts(renderBackdrop(), classic.wood).map(([part, path]) => [part, path.d]);

    expect(artworkPaths()).toHaveLength(28);
    expect(drawn).toEqual(artworkPaths());
  });

  it('falls back in the artwork to the classic theme backdrop colours', () => {
    const fallbacks: Record<string, string> = {};

    for (const [, role, hex] of SVG.matchAll(
      /--loggy-backdrop-(wood|grain|ring), (#[0-9a-f]{6})/g
    )) {
      fallbacks[role] = hex;
    }

    expect(fallbacks).toEqual(loggyBackdropColors(LOGGY_CLASSIC));
  });

  it('follows the theme colours', () => {
    const shock = loggyBackdropColors(LOGGY_COLORS_BY_THEME['kinetic-shock']);
    mockColors = LOGGY_COLORS_BY_THEME['kinetic-shock'];

    const drawn = drawnParts(renderBackdrop(), shock.wood).map(
      ([, path]) => path.stroke ?? path.fill
    );
    const expected = artworkPaths().map(([part]) =>
      part === 'shadow' ? LOGGY_PALETTE.ink : shock[part]
    );

    expect(drawn).toEqual(expected);
    expect(shock.wood).not.toBe(loggyBackdropColors(LOGGY_CLASSIC).wood);
    expect(shock.ring).not.toBe(loggyBackdropColors(LOGGY_CLASSIC).ring);
  });

  it('casts the shadow of the wood and the chips to the right only, in the same place in both files', () => {
    const drawn = shadowGroup(renderBackdrop()).props.transform;
    const artwork = SVG.match(/<g id="shadow" transform="([^"]+)">/)?.[1];
    const [, x, y] = drawn?.match(/^translate\(([\d.]+) ([\d.-]+)\)$/) ?? [];

    expect(drawn).toBe(artwork);
    expect(Number(x)).toBeGreaterThan(0);
    expect(Number(y)).toBe(0);

    const shadowShapes = artworkPaths()
      .filter(([part]) => part === 'shadow')
      .map(([, d]) => d);
    const filledShapes = artworkPaths()
      .filter(([part]) => part === 'wood' || part === 'grain')
      .map(([, d]) => d);

    expect(shadowShapes).toEqual(filledShapes);
  });

  it('draws the shadow in Loggy ink in every theme, never a theme colour', () => {
    expect(SVG).toContain(`.s3 { fill: ${LOGGY_PALETTE.ink} }`);

    for (const colors of Object.values(LOGGY_COLORS_BY_THEME)) {
      mockColors = colors;
      const fills = drawnParts(renderBackdrop(), loggyBackdropColors(colors).wood)
        .filter(([part]) => part === 'shadow')
        .map(([, path]) => path.fill);

      expect(new Set(fills)).toEqual(new Set([LOGGY_PALETTE.ink]));
    }
  });

  it('passes the size as the Svg width and height', () => {
    const svg = renderBackdrop(162);

    expect(svg.props.width).toBe(162);
    expect(svg.props.height).toBe(162);
  });
});
