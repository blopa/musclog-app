import { fireEvent, render, screen } from '@testing-library/react';

import { WhatsNewCard } from '@/components/cards/WhatsNewCard';
import { WhatsNewModal } from '@/components/whatsNew/WhatsNewModal';

let mockCanReadText = false;

jest.mock('lucide-react-native', () => ({ Megaphone: () => null }));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('expo-router', () => ({ useRouter: () => ({ navigate: jest.fn() }) }));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').darkTheme,
}));
jest.mock('@/components/CameraView', () => ({ useHasCamera: () => true }));
jest.mock('@/components/MenstrualCycleContext', () => ({
  useMenstrualCycleContext: () => ({ isActive: false }),
}));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ trackingFocus: 'both', isAiConfigured: false }),
}));
jest.mock('@/hooks/useCanReadText', () => ({ useCanReadText: () => mockCanReadText }));
jest.mock('@/services/textReader', () => ({ isTextReaderRequired: true }));
jest.mock('@/hooks/useHidesIntake', () => ({ useHidesIntake: () => false }));
jest.mock('@/hooks/useOnDeviceStatus', () => ({ useOnDeviceStatus: () => ({}) }));
jest.mock('@/utils/onDeviceStatus', () => ({ hasLocalAiOption: () => false }));
jest.mock('@/utils/appVersion', () => ({ getAppVersion: () => '2.24.11' }));
jest.mock('@/data/whatsNew/releases', () => ({ whatsNewReleases: [] }));
jest.mock('@/services/cloud/cloudAvailability', () => ({ isCloudAvailable: () => false }));
jest.mock('@/utils/premium/premiumUiFlag', () => ({ isPremiumUiEnabled: () => false }));
jest.mock('@/utils/supporter/supporterAvailability', () => ({
  isSupporterSellingEnabled: () => false,
}));
jest.mock('@/utils/whatsNew/labelScanWithoutAi', () => ({
  offersLabelScanWithoutAi: () => false,
}));
jest.mock('@/utils/offersLabelReader', () => ({
  offersLabelReader: ({ hasReader }: { hasReader: boolean }) => !hasReader,
}));
jest.mock('@/utils/whatsNew/flow', () => ({
  selectReplayFlow: ({ context }: { context: { labelReaderMissing: boolean } }) => ({
    pages: context.labelReaderMissing ? [{ id: 'labelReader', blocks: [] }] : [],
  }),
}));
jest.mock('platework/src/components/SettingsCard', () => ({
  SettingsCard: ({ title, onPress }: { title: string; onPress: () => void }) => (
    <button onClick={onPress}>{title}</button>
  ),
}));
jest.mock('@/components/whatsNew/WhatsNewModal', () => ({ WhatsNewModal: jest.fn(() => null) }));

const mockModal = WhatsNewModal as unknown as jest.Mock;
const lastModalProps = () => mockModal.mock.calls.at(-1)?.[0];

beforeEach(() => {
  mockCanReadText = false;
  mockModal.mockClear();
});

it('shows nothing when no page is offered', () => {
  mockCanReadText = true;

  render(<WhatsNewCard />);

  expect(screen.queryByRole('button')).toBeNull();
});

it('keeps the pages it opened with when the reader finishes downloading inside the replay', () => {
  const { rerender } = render(<WhatsNewCard />);

  fireEvent.click(screen.getByRole('button', { name: 'whatsNew.settingsCard.title' }));
  expect(lastModalProps()).toMatchObject({
    visible: true,
    flow: { pages: [{ id: 'labelReader' }] },
  });

  mockCanReadText = true;
  rerender(<WhatsNewCard />);

  expect(lastModalProps()).toMatchObject({
    visible: true,
    flow: { pages: [{ id: 'labelReader' }] },
  });
});
