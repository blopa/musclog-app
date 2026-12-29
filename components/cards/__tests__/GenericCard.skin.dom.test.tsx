import { fireEvent, render, screen } from '@testing-library/react';
import { type CardVariant, GenericCard } from 'platework/src/components/GenericCard';
import { useSurfaceColor } from 'platework/src/context/SurfaceColorContext';
import { Text } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

const mockedTheme = jest.mocked(useTheme);
const depth = THEMES['kinetic-depth'];
const retro = THEMES['kinetic-retro'];

function Probe() {
  return <Text>{useSurfaceColor()}</Text>;
}

describe('GenericCard skin', () => {
  it.each(['flat', 'raised', 'hero'] as CardVariant[])(
    'keeps the flat %s card as a single surface',
    (variant) => {
      mockedTheme.mockReturnValue(depth);
      const { container } = render(
        <GenericCard variant={variant} isPressable accessibilityRole="button">
          <Text>Card</Text>
        </GenericCard>
      );

      expect(screen.getByRole('button').textContent).toBe('Card');
      expect(container.querySelector('svg')).toBeNull();
      expect(screen.getByRole('button').children).toHaveLength(1);
    }
  );

  it.each([
    ['flat', 'sm'],
    ['raised', 'md'],
    ['hero', 'lg'],
  ] as const)('draws the %s face and plate', (variant, plate) => {
    mockedTheme.mockReturnValue(retro);
    const color =
      variant === 'hero' ? retro.colors.colorfulCard.background : retro.skin.tones!.dark.fill;
    const { container } = render(
      <GenericCard variant={variant}>
        <Probe />
      </GenericCard>
    );
    const outer = container.firstElementChild as HTMLElement;
    const plateLayer = outer.firstElementChild as HTMLElement;
    const face = screen.getByText(color).parentElement as HTMLElement;
    const expectedFill = document.createElement('div');
    expectedFill.style.backgroundColor = color;
    const expectedPlate = document.createElement('div');
    expectedPlate.style.backgroundColor =
      variant === 'hero' ? retro.skin.tones!.pink.fill : retro.skin.tones!.dark.plate;

    expect(container.querySelector('svg')).toBeNull();
    expect(outer.style.paddingRight).toBe(`${retro.skin.plateOffset[plate]}px`);
    expect(outer.style.paddingBottom).toBe(`${retro.skin.plateOffset[plate]}px`);
    expect(plateLayer.style.backgroundColor).toBe(expectedPlate.style.backgroundColor);
    expect(face.style.backgroundColor).toBe(expectedFill.style.backgroundColor);
    expect(getComputedStyle(face).borderTopWidth).toBe(
      `${retro.skin.outline[variant === 'hero' ? 'strong' : 'regular']}px`
    );
  });

  it.each([false, true])(
    'places the card from containerStyle and lays its content out inside the face (pressable: %s)',
    (isPressable) => {
      mockedTheme.mockReturnValue(retro);
      const { container } = render(
        <GenericCard
          isPressable={isPressable}
          accessibilityRole={isPressable ? 'button' : undefined}
          containerStyle={{
            flex: 1,
            marginBottom: 8,
            alignItems: 'center',
            padding: 12,
            borderWidth: 1,
            borderColor: '#ff0000',
          }}
        >
          <Probe />
        </GenericCard>
      );
      const placed = container.firstElementChild as HTMLElement;
      const surface = isPressable ? (placed.firstElementChild as HTMLElement) : placed;
      const face = screen.getByText(retro.skin.tones!.dark.fill).parentElement as HTMLElement;

      expect(getComputedStyle(placed).marginBottom).toBe('8px');
      expect(getComputedStyle(placed).alignItems).not.toBe('center');
      expect(getComputedStyle(placed).paddingTop).not.toBe('12px');
      expect(getComputedStyle(surface).alignItems).not.toBe('center');
      expect(getComputedStyle(placed).borderTopWidth).not.toBe('1px');
      expect(getComputedStyle(face).alignItems).toBe('center');
      expect(getComputedStyle(face).paddingTop).toBe('12px');
      expect(getComputedStyle(face).borderTopWidth).toBe(`${retro.skin.outline.regular}px`);
    }
  );

  it('preserves selection, press handling and fill sizing', () => {
    mockedTheme.mockReturnValue(retro);
    const onPress = jest.fn();
    const onLongPress = jest.fn();
    render(
      <GenericCard
        isPressable
        accessibilityRole="button"
        selected
        fill
        onPress={onPress}
        onLongPress={onLongPress}
      >
        <Text>Choose</Text>
      </GenericCard>
    );
    const button = screen.getByRole('button', { name: 'Choose' });
    const outer = button.firstElementChild as HTMLElement;
    const plate = outer.firstElementChild as HTMLElement;
    const expected = document.createElement('div');
    expected.style.backgroundColor = retro.skin.tones!.primary.fill;

    expect(button.style.flex).toBe('1');
    expect(plate.style.backgroundColor).toBe(expected.style.backgroundColor);
    fireEvent.click(button);
    expect(onPress).toHaveBeenCalledTimes(1);
    const selectedState = button.getAttribute('aria-selected');

    mockedTheme.mockReturnValue(depth);
    const flat = render(
      <GenericCard isPressable accessibilityRole="button" selected onLongPress={onLongPress}>
        <Text>Flat</Text>
      </GenericCard>
    );
    expect(flat.getByRole('button', { name: 'Flat' }).getAttribute('aria-selected')).toBe(
      selectedState
    );
  });
});
