import { fireEvent, render, screen } from '@testing-library/react';
import { Text, View } from 'react-native';

import { PlateSlot, SkinSurface } from '@/components/skin/SkinSurface';
import { Chip, type ChipIdleStyle } from '@/components/theme/Chip';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

const mockedTheme = jest.mocked(useTheme);
const retro = THEMES['kinetic-retro'];
const depth = THEMES['kinetic-depth'];

describe('Chip skin', () => {
  it('renders the flat chip with no plate on the flat skin', () => {
    mockedTheme.mockReturnValue(depth);
    const { container } = render(<Chip label="Push" selected onPress={jest.fn()} />);

    expect(container.querySelector('svg')).toBeNull();
    expect(screen.getByRole('radio', { name: 'Push' }).textContent).toBe('Push');
  });

  it('draws the plate on a selected chip on the memphis skin and keeps its semantics', () => {
    mockedTheme.mockReturnValue(retro);
    const onPress = jest.fn();
    render(<Chip label="Push" selected onPress={onPress} testID="chip" />);

    const surface = screen.getByTestId('chip-surface');
    expect(surface.style.paddingRight).toBe(`${retro.skin.plateOffset.sm}px`);
    expect(screen.getByRole('radio', { name: 'Push' }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByTestId('chip'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('draws no plate on an unselected chip on the memphis skin', () => {
    mockedTheme.mockReturnValue(retro);
    render(<Chip label="Legs" testID="chip" />);

    expect(screen.getByTestId('chip-surface').style.paddingRight).toBe('0px');
    expect(screen.getByRole('radio', { name: 'Legs' }).getAttribute('aria-checked')).toBe('false');
  });

  it('keeps disabled chips without a plate on the memphis skin', () => {
    mockedTheme.mockReturnValue(retro);
    const onPress = jest.fn();
    render(<Chip label="Legs" selected disabled onPress={onPress} testID="chip" />);

    expect(screen.getByTestId('chip-surface').style.paddingRight).toBe('0px');
    fireEvent.click(screen.getByTestId('chip'));
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('Chip tab variant skin', () => {
  it('draws no plate on the flat skin and keeps its semantics', () => {
    mockedTheme.mockReturnValue(depth);
    const onPress = jest.fn();
    const { container } = render(
      <Chip
        variant="tab"
        label="Push"
        selected={false}
        role="radio"
        onPress={onPress}
        testID="tab"
      />
    );

    expect(container.querySelector('svg')).toBeNull();
    expect(screen.queryByTestId('tab-surface')).toBeNull();
    expect(screen.getByRole('radio', { name: 'Push' }).getAttribute('aria-checked')).toBe('false');
    fireEvent.click(screen.getByTestId('tab'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('plates only the selected tab on the memphis skin', () => {
    mockedTheme.mockReturnValue(retro);
    render(
      <Chip variant="tab" label="Push" selected role="button" onPress={jest.fn()} testID="tab" />
    );

    expect(screen.getByTestId('tab-surface').style.paddingRight).toBe(
      `${retro.skin.plateOffset.sm}px`
    );
  });

  it('leaves an idle tab bare on the memphis skin unless it is framed', () => {
    mockedTheme.mockReturnValue(retro);
    const tab = (idleStyle: ChipIdleStyle | undefined) => (
      <Chip
        variant="tab"
        label="Legs"
        selected={false}
        role="button"
        onPress={jest.fn()}
        testID="tab"
        idleStyle={idleStyle}
      />
    );
    const { rerender } = render(tab(undefined));

    expect(screen.queryByTestId('tab-surface')).toBeNull();
    rerender(tab('framed'));
    expect(screen.getByTestId('tab-surface').style.paddingRight).toBe('0px');
  });
});

describe('SkinSurface reservePlate & PlateSlot', () => {
  it('reserves plate padding on plated skins when plate is none and reservePlate is set without drawing a plate', () => {
    mockedTheme.mockReturnValue(retro);
    const { container } = render(
      <SkinSurface plate="none" reservePlate="sm" testID="reserved">
        <Text>Idle</Text>
      </SkinSurface>
    );

    const surface = screen.getByTestId('reserved');
    expect(surface.style.paddingRight).toBe(`${retro.skin.plateOffset.sm}px`);
    expect(surface.style.paddingBottom).toBe(`${retro.skin.plateOffset.sm}px`);
    expect(container.querySelector('svg')).toBeNull();
    expect(surface.children).toHaveLength(1);
  });

  it('does not reserve plate padding on flat skins', () => {
    mockedTheme.mockReturnValue(depth);
    render(
      <>
        <SkinSurface plate="none" reservePlate="sm" testID="flat-surface">
          <Text>Flat</Text>
        </SkinSurface>
        <PlateSlot reserve="sm" testID="flat-slot">
          <View />
        </PlateSlot>
      </>
    );

    expect(screen.getByTestId('flat-surface').style.paddingRight).toBe('');
    expect(screen.getByTestId('flat-slot').style.paddingRight).toBe('');
  });

  it('reserves plate padding via PlateSlot on plated skins', () => {
    mockedTheme.mockReturnValue(retro);
    render(
      <PlateSlot reserve="sm" testID="plated-slot">
        <View />
      </PlateSlot>
    );

    const slot = screen.getByTestId('plated-slot');
    expect(slot.style.paddingRight).toBe(`${retro.skin.plateOffset.sm}px`);
    expect(slot.style.paddingBottom).toBe(`${retro.skin.plateOffset.sm}px`);
  });
});
