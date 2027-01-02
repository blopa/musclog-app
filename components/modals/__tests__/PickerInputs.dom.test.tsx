import { fireEvent, render, screen } from '@testing-library/react';

import { DatePickerInput } from '@/components/modals/DatePickerInput';
import { TimePickerInput } from '@/components/modals/TimePickerInput';

let mockDateFnsLocale: unknown;
let mockFoodTodayMs = 0;

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@/hooks/useFoodDay', () => ({
  useFoodDay: () => ({ todayMs: mockFoodTodayMs, dayStartMinutes: 0, key: '' }),
}));
jest.mock('@/hooks/useDateFnsLocale', () => ({ useDateFnsLocale: () => mockDateFnsLocale }));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    skin: require('platework/theme/skin').FLAT_SKIN,
    iconSize: { xs: 16, sm: 20, md: 24 },
    colors: {
      accent: { primary: 'green' },
      text: { secondary: 'gray' },
      tint: { indigo20: 'navy' },
    },
  }),
}));
jest.mock('lucide-react-native', () => ({
  Calendar: () => <span data-testid="calendar-icon" />,
  Clock: () => <span data-testid="clock-icon" />,
  Pencil: () => <span data-testid="edit-icon" />,
  X: () => <span data-testid="clear-icon" />,
}));

const selected = new Date(2020, 0, 15, 14, 10);

describe.each([
  [
    'DatePickerInput',
    'datePicker.clearDate',
    (onPress: () => void, onClear?: () => void) => (
      <DatePickerInput
        selectedDate={selected}
        onPress={onPress}
        onClear={onClear}
        showClearButton={Boolean(onClear)}
        variant="default"
      />
    ),
  ],
  [
    'TimePickerInput',
    'timePicker.clearTime',
    (onPress: () => void, onClear?: () => void) => (
      <TimePickerInput
        selectedTime={selected}
        onPress={onPress}
        onClear={onClear}
        showClearButton={Boolean(onClear)}
        variant="default"
      />
    ),
  ],
])('%s', (_name, clearKey, renderField) => {
  it('opens the picker from the edit icon', () => {
    const onPress = jest.fn();
    render(renderField(onPress));

    fireEvent.click(screen.getByTestId('edit-icon'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('keeps the clear button separate from the picker button', () => {
    const onPress = jest.fn();
    const onClear = jest.fn();
    render(renderField(onPress, onClear));

    const clear = screen.getByRole('button', { name: clearKey });
    fireEvent.click(clear);

    expect(onClear).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
    expect(clear.parentElement?.closest('button, [role="button"]')).toBeNull();
  });
});

describe('DatePickerInput in a non-US locale', () => {
  beforeEach(() => {
    mockDateFnsLocale = require('date-fns/locale').de;
  });

  afterEach(() => {
    mockDateFnsLocale = undefined;
  });

  it('shows the stacked date day-first', () => {
    render(<DatePickerInput selectedDate={selected} onPress={jest.fn()} variant="default" />);

    expect(screen.getByText('15. Januar 2020')).toBeTruthy();
  });

  it('shows the single-line date day-first', () => {
    render(
      <DatePickerInput
        selectedDate={selected}
        onPress={jest.fn()}
        variant="default"
        dateDisplay="single-line"
      />
    );

    expect(screen.getByText('15. Jan. 2020')).toBeTruthy();
  });

  it('shows the inline navigation date day-first', () => {
    render(<DatePickerInput selectedDate={selected} onPress={jest.fn()} variant="inlineNav" />);

    expect(screen.getByText('15. Jan. 2020')).toBeTruthy();
  });
});

describe('DatePickerInput food calendar', () => {
  it('reads today from the food day when calendar is food', () => {
    mockFoodTodayMs = new Date(2020, 0, 15, 3).getTime();
    render(
      <DatePickerInput
        selectedDate={selected}
        onPress={() => undefined}
        variant="inlineNav"
        calendar="food"
      />
    );
    expect(screen.getByText('datePicker.today')).toBeTruthy();
  });

  it('uses the device day without calendar', () => {
    mockFoodTodayMs = new Date(2020, 0, 15, 3).getTime();
    render(
      <DatePickerInput selectedDate={selected} onPress={() => undefined} variant="inlineNav" />
    );
    expect(screen.queryByText('datePicker.today')).toBeNull();
  });
});
