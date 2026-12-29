import { fireEvent, render } from '@testing-library/react';
import NewNumericalInput from 'platework/src/components/NewNumericalInput';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

const mockedTheme = jest.mocked(useTheme);
const retro = THEMES['kinetic-retro'];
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

  it('draws the plated face and still steps the value', () => {
    mockedTheme.mockReturnValue(retro);
    const onChange = jest.fn();
    const { container, getByDisplayValue, getAllByRole } = render(
      <NewNumericalInput label="Sets" value={3} onChange={onChange} />
    );

    expect(container.innerHTML).toContain(`${retro.skin.outline.regular}px`);
    expect(getByDisplayValue('3')).toBeTruthy();
    fireEvent.click(getAllByRole('button')[1]);
    expect(onChange).toHaveBeenCalledWith(4);
  });
});
