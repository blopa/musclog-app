import { render } from '@testing-library/react';
import NewNumericalInput from 'platework/src/components/NewNumericalInput';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

const mockedTheme = jest.mocked(useTheme);
const depth = THEMES['kinetic-depth'];

describe('NewNumericalInput skin', () => {
  it('keeps the flat row without a plate', () => {
    mockedTheme.mockReturnValue(depth);
    const { container, getByDisplayValue } = render(
      <NewNumericalInput label="Sets" value={3} onChange={jest.fn()} />
    );

    expect(container.querySelector('svg')).toBeNull();
    expect(getByDisplayValue('3')).toBeTruthy();
  });
});
