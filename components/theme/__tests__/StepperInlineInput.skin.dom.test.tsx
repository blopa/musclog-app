import { fireEvent, render } from '@testing-library/react';
import { StepperInlineInput } from 'platework/src/components/StepperInlineInput';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

const mockedTheme = jest.mocked(useTheme);
const retro = THEMES['kinetic-retro'];
const depth = THEMES['kinetic-depth'];

describe('StepperInlineInput skin', () => {
  it('keeps the flat card without a plate', () => {
    mockedTheme.mockReturnValue(depth);
    const { container, getByText } = render(
      <StepperInlineInput label="Rest" value={90} onIncrement={jest.fn()} onDecrement={jest.fn()} />
    );

    expect(container.querySelector('svg')).toBeNull();
    expect(getByText('Rest')).toBeTruthy();
  });

  it('draws the plated card and keeps the stepper handlers', () => {
    mockedTheme.mockReturnValue(retro);
    const onIncrement = jest.fn();
    const onDecrement = jest.fn();
    const { container, getByText, getAllByRole } = render(
      <StepperInlineInput
        label="Rest"
        value={90}
        onIncrement={onIncrement}
        onDecrement={onDecrement}
      />
    );

    expect(container.innerHTML).toContain(`${retro.skin.outline.regular}px`);
    expect(getByText('Rest')).toBeTruthy();
    const buttons = getAllByRole('button');
    fireEvent.click(buttons[0]);
    fireEvent.click(buttons[buttons.length - 1]);
    expect(onDecrement).toHaveBeenCalledTimes(1);
    expect(onIncrement).toHaveBeenCalledTimes(1);
  });
});
