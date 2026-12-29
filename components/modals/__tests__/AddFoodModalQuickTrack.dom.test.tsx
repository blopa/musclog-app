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

describe('AddFoodModal quick track meal row', () => {
  it('is not shown without a quick track handler', () => {
    render(<AddFoodModal visible onClose={jest.fn()} />);

    expect(screen.queryByText('food.addFoodModal.quickTrackMeal')).toBeNull();
  });

  it('calls the handler and closes when pressed', () => {
    const onQuickTrackMealPress = jest.fn();
    const onClose = jest.fn();

    render(
      <AddFoodModal
        visible
        onClose={onClose}

        onQuickTrackMealPress={onQuickTrackMealPress}
      />
    );

    fireEvent.click(screen.getByText('food.addFoodModal.quickTrackMeal'));

    expect(onQuickTrackMealPress).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
