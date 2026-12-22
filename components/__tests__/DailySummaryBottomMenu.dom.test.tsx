import { fireEvent, render, screen } from '@testing-library/react';

import type { BottomPopUpMenuItem } from '@/components/BottomPopUpMenu';
import { DailySummaryBottomMenu } from '@/components/DailySummaryBottomMenu';

jest.mock('react-i18next', () => ({
  ...jest.requireActual('react-i18next'),
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('lucide-react-native', () => ({
  CalendarPlus: () => null,
  Coffee: () => null,
  Pencil: () => null,
  QrCode: () => null,
  Scale: () => null,
  Target: () => null,
}));
jest.mock('@/components/BottomPopUpMenu', () => ({
  BottomPopUpMenu: ({ items }: { items: BottomPopUpMenuItem[] }) => (
    <div>
      {items.map((item) => (
        <button key={item.title} onClick={item.onPress}>
          {item.title}
        </button>
      ))}
    </div>
  ),
}));

describe('DailySummaryBottomMenu', () => {
  it('opens the supplied fasting confirmation when the optional action is present', () => {
    const onMarkFastingDayPress = jest.fn();
    render(
      <DailySummaryBottomMenu
        visible
        onClose={jest.fn()}
        onGoalsManagementPress={jest.fn()}
        onMarkFastingDayPress={onMarkFastingDayPress}
      />
    );

    expect(onMarkFastingDayPress).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'food.fastingDay.markButton' }));
    expect(onMarkFastingDayPress).toHaveBeenCalledTimes(1);
  });

  it('omits the fasting action when not supplied, including on Home', () => {
    render(
      <DailySummaryBottomMenu visible onClose={jest.fn()} onGoalsManagementPress={jest.fn()} />
    );

    expect(screen.queryByRole('button', { name: 'food.fastingDay.markButton' })).toBeNull();
    expect(
      screen.getByRole('button', { name: 'settings.advancedSettings.manageGoalsData' })
    ).toBeTruthy();
  });
});
