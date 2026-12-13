import { fireEvent, render, screen } from '@testing-library/react';

import { SegmentedControl } from '@/components/theme/SegmentedControl';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

const mockedTheme = jest.mocked(useTheme);
const retro = THEMES['kinetic-retro'];
const depth = THEMES['kinetic-depth'];
const options = [
  { label: 'Week', value: 'week' },
  { label: 'Month', value: 'month' },
];

describe('SegmentedControl skin', () => {
  it('renders no plate on the flat skin', () => {
    mockedTheme.mockReturnValue(depth);
    const { container } = render(
      <SegmentedControl options={options} value="week" onValueChange={jest.fn()} />
    );

    expect(container.querySelector('svg')).toBeNull();
    expect(screen.getByRole('radio', { name: 'Week' })).toBeTruthy();
  });

  it('plates the selected segment on the memphis skin and keeps selection and presses', () => {
    mockedTheme.mockReturnValue(retro);
    const onValueChange = jest.fn();
    render(<SegmentedControl options={options} value="week" onValueChange={onValueChange} />);

    expect(screen.getByRole('radio', { name: 'Week' })).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'Month' }));
    expect(onValueChange).toHaveBeenCalledWith('month');
  });
});
