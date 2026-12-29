import { render, waitFor } from '@testing-library/react';
import { DecorLayer } from 'platework/src/skin/DecorLayer';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import type { ReactNode } from 'react';
import { Text } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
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
    Circle: host('circle'),
    G: host('g'),
    Path: host('path'),
    Polygon: host('polygon'),
  };
});

const mockedTheme = jest.mocked(useTheme);
const retro = THEMES['kinetic-retro'];
const depth = THEMES['kinetic-depth'];

class ImmediateResizeObserver {
  constructor(private readonly callback: (entries: { target: Element }[]) => void) {}

  observe(target: Element) {
    this.callback([{ target }]);
  }

  unobserve() {}

  disconnect() {}
}

describe('SkinSurface', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('is a plain pair of views on a flat skin', () => {
    mockedTheme.mockReturnValue(depth);
    const { container } = render(
      <SkinSurface tone="primary" tier="slab">
        <Text>hello</Text>
      </SkinSurface>
    );

    expect(container.querySelector('svg')).toBeNull();
    expect(container.textContent).toBe('hello');
    expect(container.querySelectorAll('div').length).toBeLessThanOrEqual(4);
  });

  it('pads the box by the plate offset and draws the plate as a layer on the rect tier', () => {
    mockedTheme.mockReturnValue(retro);
    const { container } = render(
      <SkinSurface tone="primary" plate="md" testID="surface">
        <Text>hello</Text>
      </SkinSurface>
    );

    const outer = container.querySelector('[data-testid="surface"]') as HTMLElement;
    expect(outer.style.paddingRight).toBe(`${retro.skin.plateOffset.md}px`);
    expect(outer.style.paddingBottom).toBe(`${retro.skin.plateOffset.md}px`);
    expect(container.querySelector('svg')).toBeNull();
    expect(container.textContent).toBe('hello');
  });

  it('draws no plate when asked for none', () => {
    mockedTheme.mockReturnValue(retro);
    const { container } = render(
      <SkinSurface tone="primary" plate="none" testID="surface">
        <Text>hello</Text>
      </SkinSurface>
    );

    const outer = container.querySelector('[data-testid="surface"]') as HTMLElement;
    expect(outer.style.paddingRight).toBe('0px');
  });

  it('keeps a rect until the slab is measured, then draws plate and face as svg paths', async () => {
    mockedTheme.mockReturnValue(retro);
    Object.defineProperty(globalThis, 'ResizeObserver', {
      configurable: true,
      value: ImmediateResizeObserver,
    });
    jest.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: 200,
      bottom: 80,
      width: 200,
      height: 80,
      toJSON: () => ({}),
    });

    const { container } = render(
      <SkinSurface tone="cyan" tier="slab" seed="card">
        <Text>hello</Text>
      </SkinSurface>
    );

    await waitFor(() => expect(container.querySelectorAll('svg').length).toBe(2));
    const paths = Array.from(container.querySelectorAll('path'));
    expect(paths).toHaveLength(2);
    expect(paths[0].getAttribute('fill')).toBe(retro.skin.tones?.cyan.plate);
    expect(paths[1].getAttribute('fill')).toBe(retro.skin.tones?.cyan.fill);
    expect(paths[1].getAttribute('stroke')).toBe(retro.skin.tones?.cyan.outline);
    expect(paths[0].getAttribute('d')).toBe(paths[1].getAttribute('d'));
    const faceFill = paths[1].closest('svg') as SVGSVGElement;
    expect(faceFill.style.zIndex).toBe('-1');
    // Android takes a percentage of an absolute layer from the box minus its padding, which drew
    // the outline short of what is inside it.
    expect(`0 0 ${faceFill.getAttribute('width')} ${faceFill.getAttribute('height')}`).toBe(
      faceFill.getAttribute('viewBox')
    );
    container.querySelectorAll('svg').forEach((svg) => {
      expect(svg.getAttribute('aria-hidden')).toBe('true');
    });
  });
});

describe('DecorLayer', () => {
  it('draws nothing on a flat skin', () => {
    mockedTheme.mockReturnValue(depth);
    const { container } = render(
      <DecorLayer placements={[{ shape: 'sparks', tone: 'pink', anchor: 'topRight' }]} />
    );

    expect(container.firstChild).toBeNull();
  });

  it('draws nothing when the skin asks for no decoration', () => {
    mockedTheme.mockReturnValue({ ...retro, skin: { ...retro.skin, decorDensity: 0 } });
    const { container } = render(
      <DecorLayer placements={[{ shape: 'sparks', tone: 'pink', anchor: 'topRight' }]} />
    );

    expect(container.firstChild).toBeNull();
  });

  it('draws each placement in its tone, hidden from assistive technology', () => {
    mockedTheme.mockReturnValue(retro);
    const { container } = render(
      <DecorLayer
        placements={[
          { shape: 'sparks', tone: 'pink', anchor: 'topRight', x: 8, y: 6 },
          { shape: 'squiggle', tone: 'primary', anchor: 'bottomLeft' },
          { shape: 'triangle', tone: 'orange', anchor: 'bottomRight', rotate: 30 },
          { shape: 'halftone', tone: 'yellow', anchor: 'topLeft' },
          { shape: 'stairs', tone: 'cyan', anchor: 'topLeft', y: 20 },
        ]}
      />
    );

    const svgs = Array.from(container.querySelectorAll('svg'));
    expect(svgs).toHaveLength(5);
    svgs.forEach((svg) => expect(svg.getAttribute('aria-hidden')).toBe('true'));
    expect(container.querySelector('polygon')?.getAttribute('fill')).toBe(
      retro.skin.tones?.orange.fill
    );
  });
});
