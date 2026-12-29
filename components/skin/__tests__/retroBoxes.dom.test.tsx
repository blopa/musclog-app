import { fireEvent, render, screen } from '@testing-library/react';
import { StatStrip } from 'platework/src/components/StatStrip';
import { useMeasuredWidth } from 'platework/src/hooks/useMeasuredWidth';
import { PlatedStatTile } from 'platework/src/skin/PlatedStatTile';
import { Sticker } from 'platework/src/skin/Sticker';
import { isPlated } from 'platework/src/theme/skin';
import { Text } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { resolveTheme, THEMES } from '@/theme';

jest.mock('platework/src/hooks/useMeasuredWidth', () => ({ useMeasuredWidth: jest.fn() }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

const mockedTheme = jest.mocked(useTheme);
const mockedWidth = jest.mocked(useMeasuredWidth);
const depth = THEMES['kinetic-depth'];
const retro = THEMES['kinetic-retro'];
const items = [{ key: 'one', value: '1', label: 'One', valueColor: '#ffffff' }];

function cssColor(hex: string): string {
  const probe = document.createElement('div');
  probe.style.backgroundColor = hex;

  return probe.style.backgroundColor;
}

describe('Retro boxes', () => {
  beforeEach(() => {
    mockedWidth.mockReturnValue({ width: null, fontScale: 1, onLayout: jest.fn() });
  });

  it('keeps the plated energy line height stable across startup and a tightly allocated column', () => {
    mockedTheme.mockReturnValue(retro);
    if (!isPlated(retro.skin)) throw new Error('Expected plated skin');
    const strip = () => (
      <StatStrip
        items={[
          {
            key: 'burned',
            value: '2,659',
            unit: 'kcal',
            label: 'Burned so far',
            valueColor: '#fff',
          },
        ]}
      />
    );
    const { rerender } = render(strip());
    const figure = () => screen.getByText('2,659');
    const lineHeight = figure().style.lineHeight;
    const roomy = figure().style.fontSize;
    expect(lineHeight).not.toBe('');

    mockedWidth.mockReturnValue({ width: 31, fontScale: 1.3, onLayout: jest.fn() });
    rerender(strip());
    expect(parseFloat(figure().style.fontSize)).toBeLessThan(parseFloat(roomy));
    expect(figure().style.lineHeight).toBe(lineHeight);
    expect(screen.getByText('Burned so far')).toBeTruthy();

    mockedWidth.mockReturnValue({ width: 160, fontScale: 1, onLayout: jest.fn() });
    rerender(strip());
    expect(figure().style.fontSize).toBe(roomy);
    expect(figure().style.lineHeight).toBe(lineHeight);
  });

  it('keeps a readable number and label when a shared stat tile measures very narrow', () => {
    mockedTheme.mockReturnValue(retro);
    mockedWidth.mockReturnValue({ width: 4, fontScale: 1.3, onLayout: jest.fn() });
    render(<PlatedStatTile tone="cyan" label="Portion size" value="1,234 g" />);
    expect(screen.getByText('1,234 g').style.fontSize).toBe('14px');
    expect(screen.getByText('Portion size').style.fontSize).toBe('10px');
  });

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

  it.each(['tiles', 'strip', 'box'] as const)(
    'keeps the flat strip surface when plated as %s',
    (platedAs) => {
      mockedTheme.mockReturnValue(depth);
      const { container } = render(<StatStrip platedAs={platedAs} items={items} />);
      expect((container.firstElementChild as HTMLElement).style.backgroundColor).toBe(
        cssColor(depth.colors.background.card)
      );
    }
  );

  it.each([
    ['card', (colors: typeof depth.colors) => colors.background.card],
    ['page', (colors: typeof depth.colors) => colors.background.primary],
    ['colorfulCard', (colors: typeof depth.colors) => colors.colorfulCard.panel],
  ] as const)('paints the %s surface on a flat theme', (surface, expectedFill) => {
    mockedTheme.mockReturnValue(depth);
    const { container } = render(<StatStrip items={items} surface={surface} platedAs="strip" />);
    expect((container.firstElementChild as HTMLElement).style.backgroundColor).toBe(
      cssColor(expectedFill(depth.colors))
    );
  });

  it('adds a plate only to the boxed Retro strip', () => {
    mockedTheme.mockReturnValue(retro);
    const unboxed = render(<StatStrip platedAs="strip" items={items} />);
    expect((unboxed.container.firstElementChild as HTMLElement).style.backgroundColor).toBe(
      cssColor(retro.colors.background.card)
    );
    unboxed.unmount();
    const boxed = render(<StatStrip platedAs="box" items={items} />);
    const surface = boxed.container.firstElementChild!.firstElementChild as HTMLElement;
    expect(surface.style.paddingRight).toBe(`${retro.skin.plateOffset.sm}px`);
  });
  it.each([retro, resolveTheme('kinetic-depth', { isPlated: true })])(
    'only raises actionable stats in both plated palettes',
    (theme) => {
      mockedTheme.mockReturnValue(theme);
      const skin = theme.skin;
      if (!isPlated(skin)) {
        throw new Error('Expected plated skin');
      }
      const onPress = jest.fn();
      render(
        <StatStrip
          items={[
            {
              key: 'burned',
              value: '64',
              unit: 'kcal',
              label: 'Burned so far',
              valueColor: '#ffffff',
              plateTone: 'yellow',
            },
            {
              key: 'steps',
              value: '110',
              label: 'Steps',
              valueColor: '#ffffff',
              onPress,
              accessibilityLabel: 'Steps: 110',
            },
          ]}
        />
      );
      const burned = screen.getByTestId('stat-burned');
      expect(parseFloat(burned.style.paddingRight || '0')).toBe(0);
      expect(screen.getByText('Burned so far').parentElement?.style.backgroundColor).not.toBe('');
      expect(burned.closest('[role=button]')).toBeNull();
      expect(screen.getByTestId('stat-steps').style.paddingRight).toBe(`${skin.plateOffset.sm}px`);
      expect(screen.getByText('64').style.color).toBe('rgb(239, 239, 239)');
      expect(screen.getByText('64').textContent).toBe('64 kcal');
      expect(parseFloat(screen.getByText('kcal').style.fontSize)).toBeLessThan(
        parseFloat(screen.getByText('64').style.fontSize)
      );
      expect(screen.getAllByRole('button')).toHaveLength(1);
      fireEvent.click(screen.getByRole('button', { name: 'Steps: 110' }));
      expect(onPress).toHaveBeenCalledTimes(1);
    }
  );
});
