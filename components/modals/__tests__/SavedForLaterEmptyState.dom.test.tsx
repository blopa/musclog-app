/**
 * @jest-environment jsdom
 */

import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { SavedForLaterModal } from '@/components/modals/SavedForLaterModal';

const mockNavigate = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ navigate: mockNavigate }),
}));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ intuitiveEatingMode: false }) }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({ formatEnergyWithUnit: (kcal: number) => `${kcal}` }),
}));
jest.mock('@/database/services/SavedForLaterService', () => ({
  SavedForLaterService: { getAllGroupsWithItems: jest.fn(() => Promise.resolve([])) },
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({ visible, children }: { visible: boolean; children: React.ReactNode }) =>
    visible ? <div>{children}</div> : null,
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/components/modals/TrackSavedForLaterFoodMealModal', () => ({
  TrackSavedForLaterFoodMealModal: () => null,
}));
jest.mock('@/components/modals/ConfirmationModal', () => ({ ConfirmationModal: () => null }));
jest.mock('@/components/BottomPopUpMenu', () => ({ BottomPopUpMenu: () => null }));
jest.mock('@/components/theme/EmptyStateCard', () => ({
  EmptyStateCard: ({
    buttonLabel,
    onButtonPress,
  }: {
    buttonLabel: string;
    onButtonPress: () => void;
  }) => <button onClick={onButtonPress}>{buttonLabel}</button>,
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));

describe('SavedForLaterModal empty state', () => {
  beforeEach(() => {
    mockNavigate.mockReset();
  });

  it('sends the person to the food diary, where meals are saved for later', async () => {
    const onClose = jest.fn();
    render(<SavedForLaterModal visible onClose={onClose} onTracked={jest.fn()} />);

    const button = await waitFor(() =>
      screen.getByText('food.mealGroup.savedForLaterModal.goToDiary')
    );
    fireEvent.click(button);

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(mockNavigate).toHaveBeenCalledWith('/app/nutrition/food');
  });
});
