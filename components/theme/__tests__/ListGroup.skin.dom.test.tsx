import { render } from '@testing-library/react';
import { ListGroup } from 'platework/src/components/ListGroup';
import type { ReactNode } from 'react';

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

  return { __esModule: true, default: host('svg'), Path: host('path') };
});

const mockedTheme = jest.mocked(useTheme);
const retro = THEMES['kinetic-retro'];
const depth = THEMES['kinetic-depth'];

const rows = (n: number) =>
  Array.from({ length: n }, (_, i) => <div key={`row-${i}`}>{`Row ${i + 1}`}</div>);

const countDividers = (container: HTMLElement, height: number) =>
  Array.from(container.querySelectorAll('div')).filter(
    (d) => d.style.height === `${height}px` && d.textContent === ''
  ).length;

describe('ListGroup on the flat skin', () => {
  it('draws its rows with no plate padding', () => {
    mockedTheme.mockReturnValue(depth);
    const { container, getByText } = render(<ListGroup>{rows(2)}</ListGroup>);

    expect(getByText('Row 1')).toBeTruthy();
    expect(getByText('Row 2')).toBeTruthy();
    expect(
      Array.from(container.querySelectorAll('div')).some((d) => d.style.paddingRight !== '')
    ).toBe(false);
  });
});

describe('ListGroup on the memphis skin', () => {
  it('draws a plate wrapper with the medium plate offset', () => {
    mockedTheme.mockReturnValue(retro);
    const { container } = render(<ListGroup>{rows(2)}</ListGroup>);

    expect(
      Array.from(container.querySelectorAll('div')).some(
        (d) => d.style.paddingRight === `${retro.skin.plateOffset.md}px`
      )
    ).toBe(true);
  });

  it('draws one outline-height divider between each pair of rows', () => {
    mockedTheme.mockReturnValue(retro);
    const { container, getByText } = render(<ListGroup>{rows(3)}</ListGroup>);

    expect(getByText('Row 3')).toBeTruthy();
    expect(countDividers(container, retro.skin.outline.regular)).toBe(2);
  });

  it('draws no plate when flush', () => {
    mockedTheme.mockReturnValue(retro);
    const { container, getByText } = render(<ListGroup flush>{rows(2)}</ListGroup>);

    expect(getByText('Row 1')).toBeTruthy();
    expect(
      Array.from(container.querySelectorAll('div')).some(
        (d) => d.style.paddingRight === `${retro.skin.plateOffset.md}px`
      )
    ).toBe(false);
  });
});
