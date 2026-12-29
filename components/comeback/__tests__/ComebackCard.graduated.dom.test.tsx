import { fireEvent, render } from '@testing-library/react';
import type { ReactNode } from 'react';

import { ComebackCard } from '@/components/comeback/ComebackCard';

const mockPush = jest.fn();

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/lang/lang', () => ({ __esModule: true, default: { t: (key: string) => key } }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: jest.fn() }),
}));
jest.mock('@/database/services/ComebackService', () => ({ ComebackService: {} }));
jest.mock('@/hooks/useComebackOffer', () => ({
  useComebackOffer: () => ({ lapse: null, shouldOffer: false, refresh: jest.fn() }),
}));
jest.mock('@/hooks/useComebackState', () => ({
  useComebackState: () => ({
    state: {
      ...jest.requireActual('@/utils/comeback/comebackState').DEFAULT_COMEBACK_STATE,
      status: 'active',
      startedAt: 0,
    },
    phase: 'graduated',
    week: 5,
    rampWeeks: 4,
    today: 0,
    isLoading: false,
  }),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('platework/src/hooks/useIsCramped', () => ({ useIsCramped: () => false }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => ({}) }));
jest.mock('@/hooks/useWeeklyWorkoutProgress', () => ({
  useWeeklyWorkoutProgress: () => ({ workoutsThisWeek: 0 }),
}));
jest.mock('@/components/comeback/ComebackSetupModal', () => ({ ComebackSetupModal: () => null }));
jest.mock('@/components/LoggyPose', () => ({ LoggyPose: () => null }));
jest.mock('platework/src/components/ChevronIndicator', () => ({ ChevronIndicator: () => null }));
jest.mock('platework/src/components/TextButton', () => ({ TextButton: () => null }));
jest.mock('platework/src/skin/SkinBox', () => ({
  SkinBox: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));

describe('ComebackCard once the comeback has graduated', () => {
  it('says so and leads to the summary', () => {
    const { getByText } = render(<ComebackCard />);

    expect(getByText('comeback.screen.graduatedTitle')).toBeTruthy();
    fireEvent.click(getByText('comeback.support.open'));

    expect(mockPush).toHaveBeenCalledWith('/app/comeback');
  });
});
