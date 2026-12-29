import { render } from '@testing-library/react';
import { NumericInput } from 'platework/src/components/NumericInput';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

const mockedTheme = jest.mocked(useTheme);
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
