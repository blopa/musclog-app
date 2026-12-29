import { fireEvent, render, screen } from '@testing-library/react';

import { AddFoodModal } from '@/components/modals/AddFoodModal';

jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ foodQuickActions: 'scan,search,myMeals' }),
}));
jest.mock('@/components/nutrition/FavoriteMealShortcuts', () => ({
  FavoriteMealShortcuts: () => null,
}));
jest.mock('react-i18next', () => {
  const value = { t: (key: string) => key, i18n: { language: 'en-US' } };
  return { useTranslation: () => value };
});
jest.mock('@/hooks/useTheme', () => {
  const theme: unknown = new Proxy(function () {}, {
    get: (_target, property) => (property === Symbol.toPrimitive ? () => 0 : theme),
  });
  return { useTheme: () => theme };
});
jest.mock('@/components/BottomPopUpMenu', () => ({
  BottomPopUpMenu: ({ visible, children }: { visible: boolean; children: React.ReactNode }) =>
    visible ? <div>{children}</div> : null,
}));
jest.mock('platework/src/components/ScrollableChipRow', () => ({ ScrollableChipRow: () => null }));
jest.mock('platework/src/components/Button', () => ({ Button: () => null }));
jest.mock('platework/src/components/ListGroup', () => ({
  ListGroup: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/components/SectionLabel', () => ({ SectionLabel: () => null }));
jest.mock('@/components/TrackingMethodButton', () => ({
  TrackingMethodButton: ({ title, onPress }: { title: string; onPress: () => void }) => (
    <button type="button" onClick={onPress}>
      {title}
    </button>
  ),
}));

describe('AddFoodModal meal planning row', () => {
  it('is not shown without a planner handler', () => {
    render(<AddFoodModal visible onClose={jest.fn()} />);

    expect(screen.queryByText('meals.prep.planningTitle')).toBeNull();
  });

  it('calls the planner handler and closes when pressed', () => {
    const onOpenPlannerPress = jest.fn();
    const onClose = jest.fn();

    render(<AddFoodModal visible onClose={onClose} onOpenPlannerPress={onOpenPlannerPress} />);

    fireEvent.click(screen.getByText('meals.prep.planningTitle'));

    expect(onOpenPlannerPress).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
