import { fireEvent, render } from '@testing-library/react';
import { NumericInput } from 'platework/src/components/NumericInput';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

const mockedTheme = jest.mocked(useTheme);
const retro = THEMES['kinetic-retro'];
const depth = THEMES['kinetic-depth'];

const props = {
  label: 'Reps',
  value: '8',
  unit: 'reps',
  onChangeText: jest.fn(),
  onIncrement: jest.fn(),
  onDecrement: jest.fn(),
};

describe('NumericInput on the flat skin', () => {
  it('draws no plated face and keeps its label, value and unit', () => {
    mockedTheme.mockReturnValue(depth);
    const { container, getByLabelText, getByText } = render(<NumericInput {...props} />);

    expect(container.querySelector('svg')).toBeNull();
    expect((getByLabelText('Reps') as HTMLInputElement).value).toBe('8');
    expect(getByText('reps')).toBeTruthy();
  });
});

describe('NumericInput on the memphis skin', () => {
  it('draws the plated field and keeps the value, unit and step handlers', () => {
    mockedTheme.mockReturnValue(retro);
    const { container, getByLabelText, getAllByRole } = render(<NumericInput {...props} />);

    expect(container.innerHTML).toContain(`${retro.skin.outline.regular}px`);
    expect((getByLabelText('Reps') as HTMLInputElement).value).toBe('8');
    const buttons = getAllByRole('button');
    fireEvent.click(buttons[0]);
    fireEvent.click(buttons[1]);
    expect(props.onIncrement).toHaveBeenCalledTimes(1);
    expect(props.onDecrement).toHaveBeenCalledTimes(1);
  });
});
