import { fireEvent, render, screen } from '@testing-library/react';
import { Text } from 'react-native';

import { DiaryLogFields } from '@/components/nutrition/DiaryLogFields';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useDateFnsLocale', () => ({
  useDateFnsLocale: () => require('date-fns/locale').enUS,
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  }),
}));

describe('DiaryLogFields', () => {
  const sampleDate = new Date(2026, 4, 15, 0, 0, 0);
  const sampleTime = new Date(2026, 4, 15, 13, 30, 0);

  it('renders amount, meal type, date, and time in canonical order', () => {
    const { container } = render(
      <DiaryLogFields
        amount={<Text>AMOUNT_CONTROL</Text>}
        mealType="lunch"
        onMealTypeChange={jest.fn()}
        date={sampleDate}
        onPressDate={jest.fn()}
        time={sampleTime}
        onPressTime={jest.fn()}
      />
    );

    const text = container.textContent ?? '';
    const amountPos = text.indexOf('AMOUNT_CONTROL');
    const mealTypePos = text.indexOf('meals.mealType');
    const datePos = text.indexOf('food.foodDetails.date');
    const timePos = text.indexOf('food.foodDetails.time');

    expect(amountPos).toBeGreaterThanOrEqual(0);
    expect(mealTypePos).toBeGreaterThan(amountPos);
    expect(datePos).toBeGreaterThan(mealTypePos);
    expect(timePos).toBeGreaterThan(datePos);
  });

  it('omits time when time or onPressTime is not provided', () => {
    render(
      <DiaryLogFields
        mealType="dinner"
        onMealTypeChange={jest.fn()}
        date={sampleDate}
        onPressDate={jest.fn()}
      />
    );

    expect(screen.getByText('meals.mealType')).toBeTruthy();
    expect(screen.getByText('food.foodDetails.date')).toBeTruthy();
    expect(screen.queryByText('food.foodDetails.time')).toBeNull();
  });

  it('invokes meal type, date, and time callbacks when enabled and ignores them when disabled', () => {
    const onMealTypeChange = jest.fn();
    const onPressDate = jest.fn();
    const onPressTime = jest.fn();

    const { rerender } = render(
      <DiaryLogFields
        mealType="lunch"
        onMealTypeChange={onMealTypeChange}
        date={sampleDate}
        onPressDate={onPressDate}
        time={sampleTime}
        onPressTime={onPressTime}
      />
    );

    fireEvent.click(screen.getByText('food.meals.dinner'));
    expect(onMealTypeChange).toHaveBeenCalledWith('dinner');

    const buttons = screen.getAllByRole('button');
    fireEvent.click(buttons[0]);
    fireEvent.click(buttons[1]);
    expect(onPressDate).toHaveBeenCalledTimes(1);
    expect(onPressTime).toHaveBeenCalledTimes(1);

    rerender(
      <DiaryLogFields
        mealType="lunch"
        onMealTypeChange={onMealTypeChange}
        date={sampleDate}
        onPressDate={onPressDate}
        time={sampleTime}
        onPressTime={onPressTime}
        disabled
      />
    );

    onMealTypeChange.mockClear();
    fireEvent.click(screen.getByText('food.meals.breakfast'));
    expect(onMealTypeChange).not.toHaveBeenCalled();
  });
});
