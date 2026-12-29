import { render } from '@testing-library/react';
import { StepperInlineInput } from 'platework/src/components/StepperInlineInput';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

const mockedTheme = jest.mocked(useTheme);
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
});
