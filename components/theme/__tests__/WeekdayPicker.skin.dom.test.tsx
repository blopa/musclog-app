import { fireEvent, render } from '@testing-library/react';
import { WeekdayPicker } from 'platework/src/components/WeekdayPicker';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

const mockedTheme = jest.mocked(useTheme);
const days = ['M', 'T', 'W'];

describe('WeekdayPicker', () => {
  it('keeps the day labels and toggles on the flat skin without an svg', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
    const onToggleDay = jest.fn();
    const { container, getByText } = render(
      <WeekdayPicker days={days} selectedDays={[1]} onToggleDay={onToggleDay} />
    );

    expect(container.querySelector('svg')).toBeNull();
    fireEvent.click(getByText('W'));
    expect(onToggleDay).toHaveBeenCalledWith(2);
  });

  it('outlines each day with the skin outline on the memphis skin', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-retro']);
    const onToggleDay = jest.fn();
    const { container, getByText } = render(
      <WeekdayPicker days={days} selectedDays={[1]} onToggleDay={onToggleDay} />
    );

    expect(container.innerHTML).toContain(`${THEMES['kinetic-retro'].skin.outline.regular}px`);
    expect(getByText('T')).toBeTruthy();
    fireEvent.click(getByText('M'));
    expect(onToggleDay).toHaveBeenCalledWith(0);
  });
});
