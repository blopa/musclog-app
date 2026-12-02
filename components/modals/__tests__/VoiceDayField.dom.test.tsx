import { fireEvent, render, screen } from '@testing-library/react';

import { VoiceDayField } from '@/components/modals/VoiceDayField';

jest.mock('@/components/modals/DatePickerInput', () => ({
  DatePickerInput: ({ selectedDate, onPress }: { selectedDate: Date; onPress: () => void }) => (
    <button onClick={onPress}>{`day:${selectedDate.getTime()}`}</button>
  ),
}));
jest.mock('@/components/modals/DatePickerModal', () => ({
  DatePickerModal: ({
    visible,
    maxDate,
    onDateSelect,
  }: {
    visible: boolean;
    maxDate?: Date;
    onDateSelect: (date: Date) => void;
  }) =>
    visible ? (
      <div data-testid="date-picker" data-max={maxDate?.getTime()}>
        <button onClick={() => onDateSelect(new Date(2026, 10, 20))}>pick-other-day</button>
      </div>
    ) : null,
}));

const DAY = new Date(2026, 10, 26);

describe('VoiceDayField', () => {
  it('opens the calendar from the day, passes the picked day up and closes', () => {
    const onChange = jest.fn();
    render(<VoiceDayField day={DAY} onChange={onChange} />);
    expect(screen.queryByTestId('date-picker')).toBeNull();

    fireEvent.click(screen.getByText(`day:${DAY.getTime()}`));
    const picker = screen.getByTestId('date-picker');
    expect(Number(picker.getAttribute('data-max'))).toBeLessThanOrEqual(Date.now());
    expect(Number(picker.getAttribute('data-max'))).toBeGreaterThan(Date.now() - 60_000);

    fireEvent.click(screen.getByText('pick-other-day'));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(new Date(2026, 10, 20));
    expect(screen.queryByTestId('date-picker')).toBeNull();
  });
});
