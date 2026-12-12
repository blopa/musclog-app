import { render, screen } from '@testing-library/react';
import { Text } from 'react-native';

import { StatStrip } from '@/components/StatStrip';
import { Sticker } from '@/components/skin/Sticker';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

const mockedTheme = jest.mocked(useTheme);
const depth = THEMES['kinetic-depth'];
const retro = THEMES['kinetic-retro'];
const palette = { background: '#112233', border: '#334455', label: '#ffffff', unit: '#ffffff' };
const items = [{ key: 'one', value: '1', label: 'One', valueColor: '#ffffff' }];

describe('Retro boxes', () => {
  it('uses the flat Sticker style and ink on a flat theme', () => {
    mockedTheme.mockReturnValue(depth);
    const { container } = render(
      <Sticker flatStyle={{ backgroundColor: '#123456', borderRadius: 12 }} flatInk="#abcdef">
        {(ink) => <Text>{ink}</Text>}
      </Sticker>
    );
    const root = container.firstElementChild as HTMLElement;
    expect(root.style.backgroundColor).toBe('rgb(18, 52, 86)');
    expect(getComputedStyle(root).borderTopLeftRadius).toBe('12px');
    expect(screen.getByText('#abcdef')).toBeTruthy();
  });

  it('uses the Retro Sticker tone instead of flat props', () => {
    mockedTheme.mockReturnValue(retro);
    render(
      <Sticker tone="yellow" flatInk="#abcdef" flatStyle={{ backgroundColor: '#123456' }}>
        {(ink) => <Text>{ink}</Text>}
      </Sticker>
    );
    expect(screen.getByText(retro.skin.tones!.yellow.ink)).toBeTruthy();
    expect(screen.queryByText('#abcdef')).toBeNull();
  });

  it('holds its size in a stretching Retro row', () => {
    mockedTheme.mockReturnValue(retro);
    const { container } = render(<Sticker size={48}>{() => <Text>icon</Text>}</Sticker>);
    const outer = container.firstElementChild as HTMLElement;
    const footprint = `${48 + retro.skin.plateOffset.sm}px`;

    expect(outer.style.width).toBe(footprint);
    expect(outer.style.height).toBe(footprint);
  });

  it.each([false, true])('keeps the flat strip surface when boxed is %s', (boxed) => {
    mockedTheme.mockReturnValue(depth);
    const { container } = render(<StatStrip boxed={boxed} items={items} palette={palette} />);
    expect((container.firstElementChild as HTMLElement).style.backgroundColor).toBe(
      'rgb(17, 34, 51)'
    );
  });

  it('adds a plate only to the boxed Retro strip', () => {
    mockedTheme.mockReturnValue(retro);
    const unboxed = render(<StatStrip items={items} palette={palette} />);
    expect((unboxed.container.firstElementChild as HTMLElement).style.backgroundColor).toBe(
      'rgb(17, 34, 51)'
    );
    unboxed.unmount();
    const boxed = render(<StatStrip boxed items={items} palette={palette} />);
    const surface = boxed.container.firstElementChild!.firstElementChild as HTMLElement;
    expect(surface.style.paddingRight).toBe(`${retro.skin.plateOffset.sm}px`);
  });
});
