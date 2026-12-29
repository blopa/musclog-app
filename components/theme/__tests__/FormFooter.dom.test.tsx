import { fireEvent, render, screen } from '@testing-library/react';
import { FormFooter } from 'platework/src/components/FormFooter';

jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').darkTheme,
}));

describe('FormFooter', () => {
  it('shows its label as the button name', () => {
    render(<FormFooter label="Save food" onPress={jest.fn()} />);

    expect(screen.getByRole('button', { name: 'Save food' })).toBeTruthy();
  });

  it('calls onPress when tapped', () => {
    const onPress = jest.fn();
    render(<FormFooter label="Save food" onPress={onPress} testID="save" />);

    fireEvent.click(screen.getByTestId('save'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not call onPress while disabled', () => {
    const onPress = jest.fn();
    render(<FormFooter label="Save food" onPress={onPress} testID="save" disabled />);

    fireEvent.click(screen.getByTestId('save'));

    expect(onPress).not.toHaveBeenCalled();
  });

  it('does not call onPress while loading', () => {
    const onPress = jest.fn();
    render(<FormFooter label="Save food" onPress={onPress} testID="save" loading />);

    fireEvent.click(screen.getByTestId('save'));

    expect(onPress).not.toHaveBeenCalled();
  });
});
