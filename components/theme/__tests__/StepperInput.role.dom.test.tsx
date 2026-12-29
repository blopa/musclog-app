/** @jest-environment jsdom */
import { render } from '@testing-library/react';
import { StepperInput } from 'platework/src/components/StepperInput';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

const mockedTheme = jest.mocked(useTheme);

describe('StepperInput roles', () => {
  it('exposes the flat decrement and increment controls as buttons', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
    const { getByRole } = render(
      <StepperInput label="Meal budget" value={2} onIncrement={jest.fn()} onDecrement={jest.fn()} />
    );

    expect(getByRole('button', { name: 'Decrease value' })).toBeTruthy();
    expect(getByRole('button', { name: 'Increase value' })).toBeTruthy();
  });
});
