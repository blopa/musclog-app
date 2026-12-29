import { fireEvent, render } from '@testing-library/react';
import { StepperInput } from 'platework/src/components/StepperInput';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

const mockedTheme = jest.mocked(useTheme);
const retro = THEMES['kinetic-retro'];
const depth = THEMES['kinetic-depth'];

describe('StepperInput skin', () => {
  it('keeps the flat buttons without a plate', () => {
    mockedTheme.mockReturnValue(depth);
    const { container, getByText } = render(
      <StepperInput
        label="Weight"
        value={60}
        unit="kg"
        onIncrement={jest.fn()}
        onDecrement={jest.fn()}
      />
    );

    expect(container.querySelector('svg')).toBeNull();
    expect(getByText('kg')).toBeTruthy();
  });

  it('draws plated buttons and calls the handlers', () => {
    mockedTheme.mockReturnValue(retro);
    const onIncrement = jest.fn();
    const onDecrement = jest.fn();
    const { container, getByLabelText, getByText } = render(
      <StepperInput
        label="Weight"
        value={60}
        unit="kg"
        onIncrement={onIncrement}
        onDecrement={onDecrement}
      />
    );

    expect(container.innerHTML).toContain(`${retro.skin.outline.regular}px`);
    expect(getByText('kg')).toBeTruthy();
    fireEvent.click(getByLabelText('Decrease value'));
    fireEvent.click(getByLabelText('Increase value'));
    expect(onDecrement).toHaveBeenCalledTimes(1);
    expect(onIncrement).toHaveBeenCalledTimes(1);
  });
});
