import { fireEvent, render, screen } from '@testing-library/react';
import { NavBarCenterButton } from 'platework/src/components/NavBarCenterButton';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('react-native', () => {
  const native = jest.requireActual('react-native-web');
  const React = require('react');
  const Component = native.Pressable;

  return {
    ...native,
    Pressable: ({ accessibilityState, ...props }: any) =>
      React['createElement'](
        'div',
        {
          'data-selected': accessibilityState?.selected,
          'data-disabled': accessibilityState?.disabled,
        },
        React['createElement'](Component, props)
      ),
  };
});
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

const Icon = ({ color }: { color: string }) => <span data-testid="icon" style={{ color }} />;
const theme = jest.mocked(useTheme);

describe('NavBarCenterButton skin', () => {
  it('keeps the flat button and its action', () => {
    theme.mockReturnValue(THEMES['kinetic-depth']);
    const onPress = jest.fn();
    const { container } = render(
      <NavBarCenterButton
        icon={Icon as never}
        accessibilityLabel="Camera"
        active={false}
        onPress={onPress}
      />
    );
    expect(container.querySelector('svg')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Camera' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('draws the coin and keeps the button action and disabled state', () => {
    const retro = THEMES['kinetic-retro'];
    theme.mockReturnValue(retro);
    const onPress = jest.fn();
    const { container } = render(
      <NavBarCenterButton
        icon={Icon as never}
        accessibilityLabel="Camera"
        active={false}
        unavailable
        onPress={onPress}
      />
    );
    const button = screen.getByRole('button', { name: 'Camera' });
    expect(button.parentElement?.getAttribute('data-disabled')).toBe('true');
    const face = screen.getByTestId('icon').parentElement as HTMLElement;
    expect(face.style.backgroundColor).toBe('rgb(247, 203, 70)');
    expect(face.style.borderTopWidth).toBe(`${retro.skin.outline.strong}px`);
    expect(face.style.borderTopColor).toBe('rgba(0,0,0,1.00)');
    expect(screen.getByTestId('icon').style.color).toBe('rgb(0, 0, 0)');
    expect((face.parentElement?.parentElement as HTMLElement).style.paddingRight).toBe(
      `${retro.skin.plateOffset.md}px`
    );
    expect(container.querySelector('svg')).toBeNull();
    fireEvent.click(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
