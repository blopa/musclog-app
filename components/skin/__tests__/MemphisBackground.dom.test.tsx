import { render } from '@testing-library/react';
import { MEMPHIS_ART } from 'platework/src/skin/memphisArt';
import { MemphisBackground } from 'platework/src/skin/MemphisBackground';
import type { ReactNode } from 'react';

import { useTheme, useThemeMode } from '@/hooks/useTheme';
import { resolveTheme, THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn(), useThemeMode: jest.fn() }));
jest.mock('platework/src/skin/memphisArt', () => {
  const actual = jest.requireActual('platework/src/skin/memphisArt');
  const [first, second, third, fourth] = actual.MEMPHIS_ART;
  return { ...actual, LAUNCH_ART: { screen: third, modal: second, sheet: fourth } };
});
jest.mock('platework/src/utils/decorativeSvgProps', () => ({
  DECORATIVE_SVG_PROPS: { 'aria-hidden': true },
}));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return {
    __esModule: true,
    default: host('svg'),
    Defs: host('defs'),
    G: host('g'),
    Path: host('path'),
    Pattern: host('pattern'),
    Rect: host('rect'),
  };
});

const mockedTheme = jest.mocked(useTheme);
const mockedMode = jest.mocked(useThemeMode);

describe('MemphisBackground', () => {
  it('draws the texture on both dark and light Memphis skins and removes it on flat themes', () => {
    const retroDark = THEMES['kinetic-retro'];
    const retroLight = THEMES['kinetic-retro-light'];

    mockedTheme.mockReturnValue(retroDark);
    mockedMode.mockReturnValue('dark');
    const { container, rerender } = render(<MemphisBackground />);
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelector('svg')?.getAttribute('pointer-events')).toBe('none');
    const darkStrokes = Array.from(container.querySelectorAll('path')).map((p) =>
      p.getAttribute('stroke')
    );
    expect(darkStrokes).toContain(retroDark.skin.swatches!.lightCyan);

    mockedTheme.mockReturnValue(retroLight);
    mockedMode.mockReturnValue('light');
    rerender(<MemphisBackground />);
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelector('svg')?.getAttribute('pointer-events')).toBe('none');
    const lightStrokes = Array.from(container.querySelectorAll('path')).map((p) =>
      p.getAttribute('stroke')
    );
    expect(lightStrokes).toContain(retroLight.skin.swatches!.blue);
    expect(lightStrokes).toContain(retroLight.skin.swatches!.purple);

    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
    mockedMode.mockReturnValue('dark');
    rerender(<MemphisBackground />);
    expect(container.firstChild).toBeNull();

    mockedTheme.mockReturnValue(THEMES['kinetic-light']);
    mockedMode.mockReturnValue('light');
    rerender(<MemphisBackground />);
    expect(container.firstChild).toBeNull();
  });

  it('follows hasBackground, not isPlated', () => {
    const retro = THEMES['kinetic-retro'];
    mockedMode.mockReturnValue('dark');

    mockedTheme.mockReturnValue({
      ...THEMES['kinetic-depth'],
      skin: { ...THEMES['kinetic-depth'].skin, hasBackground: true },
    });
    const { container, rerender } = render(<MemphisBackground />);
    expect(container.querySelector('svg')).not.toBeNull();

    mockedTheme.mockReturnValue({ ...retro, skin: { ...retro.skin, hasBackground: false } });
    rerender(<MemphisBackground />);
    expect(container.firstChild).toBeNull();
  });

  it('fades the whole background by the theme strength, whatever the mode', () => {
    const retro = THEMES['kinetic-retro'];
    mockedTheme.mockReturnValue({ ...retro, skin: { ...retro.skin, backgroundStrength: 0.5 } });
    mockedMode.mockReturnValue('dark');
    const { container, rerender } = render(<MemphisBackground />);
    const opacity = () => (container.firstChild as HTMLElement).style.opacity;
    expect(opacity()).toBe('0.5');

    mockedTheme.mockReturnValue({ ...retro, skin: { ...retro.skin, backgroundStrength: 0.3 } });
    mockedMode.mockReturnValue('light');
    rerender(<MemphisBackground />);
    expect(opacity()).toBe('0.3');
  });

  it('uses stable grain and distinct pattern ids for simultaneously mounted screens', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-retro']);
    mockedMode.mockReturnValue('dark');
    const { container, rerender } = render(
      <>
        <MemphisBackground />
        <MemphisBackground />
      </>
    );
    const patterns = Array.from(container.querySelectorAll('pattern'));
    const ids = patterns.map((pattern) => pattern.id);
    const fills = Array.from(container.querySelectorAll('rect')).map((rect) =>
      rect.getAttribute('fill')
    );
    const paths = Array.from(patterns[0].querySelectorAll('path')).map((p) => p.getAttribute('d'));

    expect(patterns).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
    expect(fills).toEqual(ids.map((id) => `url(#${id})`));
    expect(paths[0]).toBeTruthy();

    rerender(
      <>
        <MemphisBackground />
        <MemphisBackground />
      </>
    );
    expect(Array.from(container.querySelectorAll('pattern')).map((pattern) => pattern.id)).toEqual(
      ids
    );
    expect(
      Array.from(container.querySelectorAll('pattern')[0].querySelectorAll('path')).map((p) =>
        p.getAttribute('d')
      )
    ).toEqual(paths);
  });

  it('gives each surface its own drawing and takes the top of it for a sheet', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-retro']);
    mockedMode.mockReturnValue('dark');
    const { container, rerender } = render(<MemphisBackground />);
    const drawn = () => {
      const svg = container.querySelector('svg')!;
      return [
        svg.getAttribute('preserveAspectRatio'),
        ...Array.from(svg.querySelectorAll(':scope > path')).map((p) => p.getAttribute('d')),
      ];
    };
    expect(drawn()).toEqual(['xMidYMid slice', ...Object.values(MEMPHIS_ART[2])]);

    rerender(<MemphisBackground surface="modal" />);
    expect(drawn()).toEqual(['xMidYMid slice', ...Object.values(MEMPHIS_ART[1])]);

    rerender(<MemphisBackground surface="sheet" />);
    expect(drawn()).toEqual(['xMidYMin slice', ...Object.values(MEMPHIS_ART[3])]);
  });

  it("scales this launch's drawing to the screen, and repeats the first one on wide pages", () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-retro']);
    mockedMode.mockReturnValue('dark');
    const { container, rerender } = render(<MemphisBackground />);
    const screen = container.querySelector('svg')!;
    const shapes = Array.from(screen.querySelectorAll(':scope > path')).map((p) =>
      p.getAttribute('d')
    );
    expect(screen.getAttribute('viewBox')).toBe('0 0 360 760');
    expect(shapes).toEqual(Object.values(MEMPHIS_ART[2]));

    rerender(<MemphisBackground repeat />);
    const page = container.querySelector('svg')!;
    const [grain, art] = Array.from(page.querySelectorAll('pattern'));
    expect(page.hasAttribute('viewBox')).toBe(false);
    expect(art.getAttribute('width')).toBe('360');
    expect(art.getAttribute('height')).toBe('760');
    expect(
      Array.from(page.querySelectorAll(':scope > rect')).map((r) => r.getAttribute('fill'))
    ).toEqual([`url(#${grain.id})`, `url(#${art.id})`]);

    const columns = Array.from(art.querySelectorAll('g'));
    expect(columns.map((column) => column.getAttribute('transform'))).toEqual([
      'translate(-360 0)',
      'translate(0 0)',
      'translate(360 0)',
    ]);
    for (const column of columns) {
      expect(Array.from(column.querySelectorAll('path')).map((p) => p.getAttribute('d'))).toEqual(
        Object.values(MEMPHIS_ART[0])
      );
    }
  });

  it('draws strokes from the theme background palette on non-Retro themes like kinetic-scope', () => {
    const scope = resolveTheme('kinetic-scope', { isPlated: true, hasBackground: true });
    const retroDark = THEMES['kinetic-retro'];
    mockedTheme.mockReturnValue(scope);

    const { container } = render(<MemphisBackground />);
    const strokes = Array.from(container.querySelectorAll('path')).map((p) =>
      p.getAttribute('stroke')
    );

    expect(strokes).toContain(scope.skin.background.line);
    expect(strokes).toContain(scope.skin.background.outline);
    expect(strokes).toContain(scope.skin.background.curve);
    expect(strokes).toContain(scope.skin.background.dots);
    expect(strokes).toContain(scope.skin.background.grainInk);
    expect(strokes).toContain(scope.skin.background.grainTint);
    expect(strokes).not.toContain(retroDark.skin.swatches!.pink);
    expect(strokes).not.toContain(retroDark.skin.swatches!.yellow);
    expect(strokes).not.toContain(retroDark.skin.swatches!.lightCyan);
  });
});
