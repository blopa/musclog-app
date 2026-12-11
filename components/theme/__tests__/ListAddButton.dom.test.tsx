import { fireEvent, render, screen } from '@testing-library/react';

import { ListAddButton } from '@/components/theme/ListAddButton';

jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').darkTheme,
}));

describe('ListAddButton', () => {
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
