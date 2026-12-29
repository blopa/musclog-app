import { fireEvent, render, screen } from '@testing-library/react';
import { Chip } from 'platework/src/components/Chip';
import { PlateSlot } from 'platework/src/skin/SkinSurface';
import { View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

const mockedTheme = jest.mocked(useTheme);
const depth = THEMES['kinetic-depth'];

describe('Chip skin', () => {
  it('renders the flat chip with no plate on the flat skin', () => {
    mockedTheme.mockReturnValue(depth);
    const { container } = render(<Chip label="Push" selected onPress={jest.fn()} />);

    expect(container.querySelector('svg')).toBeNull();
    expect(screen.getByRole('radio', { name: 'Push' }).textContent).toBe('Push');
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
});

describe('PlateSlot', () => {
  it('does not reserve plate padding on flat skins', () => {
    mockedTheme.mockReturnValue(depth);
    render(
      <PlateSlot reserve="sm" testID="flat-slot">
        <View />
      </PlateSlot>
    );

    expect(screen.getByTestId('flat-slot').style.paddingRight).toBe('');
  });
});
