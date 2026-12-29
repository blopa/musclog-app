import { fireEvent, render, screen } from '@testing-library/react';
import { ListAddButton } from 'platework/src/components/ListAddButton';

import { darkTheme, lightTheme } from '@/theme';

let mockTheme = darkTheme;

jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => mockTheme,
}));

describe('ListAddButton', () => {
  afterEach(() => {
    mockTheme = darkTheme;
  });

  it.each([
    ['dark', darkTheme, 'rgba(133,133,133,1.00)'],
    ['light', lightTheme, 'rgba(94,94,94,1.00)'],
  ] as const)('shows a dashed outline in %s mode', (_mode, theme, color) => {
    mockTheme = theme;
    render(<ListAddButton label="Add set" onPress={jest.fn()} />);

    const style = getComputedStyle(screen.getByRole('button', { name: 'Add set' }));
    for (const edge of ['Top', 'Right', 'Bottom', 'Left'] as const) {
      expect(style[`border${edge}Style`]).toBe('dashed');
      expect(style[`border${edge}Width`]).toBe('2px');
      expect(style[`border${edge}Color`]).toBe(color);
    }
  });

  it('shows its label as the accessible button name', () => {
    render(<ListAddButton label="Add set" onPress={jest.fn()} />);

    expect(screen.getByRole('button', { name: 'Add set' })).toBeTruthy();
  });

  it('calls onPress when tapped', () => {
    const onPress = jest.fn();
    render(<ListAddButton label="Add set" onPress={onPress} testID="add-set" />);

    fireEvent.click(screen.getByTestId('add-set'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('uses the given accessibility label over the visible one', () => {
    render(<ListAddButton label="Add" accessibilityLabel="Add plate" onPress={jest.fn()} />);

    expect(screen.getByRole('button', { name: 'Add plate' })).toBeTruthy();
  });

  it('does not call onPress while disabled', () => {
    const onPress = jest.fn();
    render(<ListAddButton label="Add set" onPress={onPress} disabled testID="add-set" />);

    fireEvent.click(screen.getByTestId('add-set'));

    expect(onPress).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Add set' }).getAttribute('aria-disabled')).toBe(
      'true'
    );
  });
});
