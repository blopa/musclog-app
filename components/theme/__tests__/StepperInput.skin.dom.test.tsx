import { render } from '@testing-library/react';
import { StepperInput } from 'platework/src/components/StepperInput';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

const mockedTheme = jest.mocked(useTheme);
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
});
