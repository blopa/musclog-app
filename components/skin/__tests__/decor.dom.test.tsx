import { render } from '@testing-library/react';
import { Halftone } from 'platework/src/skin/decor/Halftone';
import { Sparks } from 'platework/src/skin/decor/Sparks';
import { Squiggle } from 'platework/src/skin/decor/Squiggle';
import { Stairs } from 'platework/src/skin/decor/Stairs';
import { Triangle } from 'platework/src/skin/decor/Triangle';
import type { ReactNode } from 'react';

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

describe('Squiggle', () => {
  it('renders an svg sized to its props with a viewBox of the same size', () => {
    const { container } = render(<Squiggle color="#ff0000" outline="#000000" />);

    const svg = container.querySelector('svg');
    expect(svg?.getAttribute('width')).toBe('56');
    expect(svg?.getAttribute('height')).toBe('14');
    expect(svg?.getAttribute('viewBox')).toBe('0 0 56 14');
  });

  it('draws the outline path first and the colour path on top', () => {
    const { container } = render(<Squiggle color="#ff0000" outline="#000000" />);

    const paths = container.querySelectorAll('path');
    expect(paths).toHaveLength(2);
    expect(paths[0].getAttribute('stroke')).toBe('#000000');
    expect(paths[1].getAttribute('stroke')).toBe('#ff0000');
  });
});

describe('Triangle', () => {
  it('draws a polygon filled with the colour and stroked with the outline', () => {
    const { container } = render(<Triangle color="#00ff00" outline="#111111" />);

    const polygon = container.querySelector('polygon');
    expect(polygon?.getAttribute('fill')).toBe('#00ff00');
    expect(polygon?.getAttribute('stroke')).toBe('#111111');
  });
});

describe('Halftone', () => {
  it('renders between 20 and 40 dots by default, each filled with the colour', () => {
    const { container } = render(<Halftone color="#222222" />);

    const circles = container.querySelectorAll('circle');
    expect(circles.length).toBeGreaterThanOrEqual(20);
    expect(circles.length).toBeLessThanOrEqual(40);
    circles.forEach((circle) => {
      expect(circle.getAttribute('fill')).toBe('#222222');
    });
  });

  it('never renders more than 40 dots even for a large grid', () => {
    const { container } = render(<Halftone color="#222222" columns={20} rows={20} />);

    expect(container.querySelectorAll('circle').length).toBeLessThanOrEqual(40);
  });

  it('places the largest dot in the top-right corner', () => {
    const { container } = render(<Halftone color="#222222" />);

    const circles = Array.from(container.querySelectorAll('circle')).map((circle) => ({
      cx: Number(circle.getAttribute('cx')),
      cy: Number(circle.getAttribute('cy')),
      r: Number(circle.getAttribute('r')),
    }));
    const largest = circles.reduce((best, circle) => (circle.r > best.r ? circle : best));
    const maxCx = Math.max(...circles.map((circle) => circle.cx));
    const minCy = Math.min(...circles.map((circle) => circle.cy));

    expect(largest.cx).toBe(maxCx);
    expect(largest.cy).toBe(minCy);
  });
});

describe('Sparks', () => {
  it('renders exactly three rays without an outline', () => {
    const { container } = render(<Sparks color="#ffcc00" />);

    expect(container.querySelectorAll('path')).toHaveLength(3);
  });

  it('renders an outline and a colour stroke for each ray when an outline is given', () => {
    const { container } = render(<Sparks color="#ffcc00" outline="#000000" />);

    expect(container.querySelectorAll('path')).toHaveLength(6);
  });
});

describe('Stairs', () => {
  it('draws two line segments per step', () => {
    const { container } = render(<Stairs steps={3} color="#0000ff" outline="#000000" />);

    const colourPath = container.querySelectorAll('path')[1];
    const segments = (colourPath.getAttribute('d') ?? '').match(/L /g) ?? [];
    expect(segments).toHaveLength(6);
  });
});

describe('decorative stickers', () => {
  it('marks every decor svg as hidden from assistive tech', () => {
    const { container: squiggle } = render(<Squiggle color="#f00" outline="#000" />);
    const { container: triangle } = render(<Triangle color="#f00" outline="#000" />);
    const { container: halftone } = render(<Halftone color="#f00" />);
    const { container: sparks } = render(<Sparks color="#f00" />);
    const { container: stairs } = render(<Stairs color="#f00" outline="#000" />);

    [squiggle, triangle, halftone, sparks, stairs].forEach((root) => {
      expect(root.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    });
  });
});
