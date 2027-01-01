import { act, fireEvent, render, screen } from '@testing-library/react';

import { WhatsNewCard } from '@/components/cards/WhatsNewCard';
import { WhatsNewModal } from '@/components/whatsNew/WhatsNewModal';
import { loadWhatsNewContext } from '@/utils/whatsNew/context';

let mockHasPages = true;
let mockNutritionLocked = false;

jest.mock('lucide-react-native', () => ({ Megaphone: () => null }));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('expo-router', () => ({ useRouter: () => ({ navigate: jest.fn() }) }));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').darkTheme,
}));
jest.mock('@/context/AppLockContext', () => ({
  useAppLock: () => ({ isLocked: () => mockNutritionLocked }),
}));
jest.mock('@/utils/whatsNew/context', () => ({ loadWhatsNewContext: jest.fn() }));
jest.mock('@/utils/appVersion', () => ({ getAppVersion: () => '2.24.11' }));
jest.mock('@/data/whatsNew/releases', () => ({ whatsNewReleases: [] }));
jest.mock('@/utils/whatsNew/flow', () => ({
  selectReplayFlow: ({ context }: { context?: { labelReaderMissing: boolean } }) => ({
    pages: mockHasPages
      ? [{ id: context?.labelReaderMissing ? 'labelReader' : 'unconditional', blocks: [] }]
      : [],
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
const load = loadWhatsNewContext as jest.Mock;

const replay = () =>
  act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'whatsNew.settingsCard.title' }));
  });

beforeEach(() => {
  mockHasPages = true;
  mockNutritionLocked = false;
  mockModal.mockClear();
  load.mockReset();
  load.mockResolvedValue({ labelReaderMissing: true });
});

it('shows nothing when no release has a page to replay', () => {
  mockHasPages = false;

  render(<WhatsNewCard />);

  expect(screen.queryByRole('button')).toBeNull();
});

it('reads the facts only when the row is tapped, then opens with their pages', async () => {
  render(<WhatsNewCard />);

  expect(load).not.toHaveBeenCalled();
  expect(lastModalProps()).toMatchObject({ visible: false });

  await replay();

  expect(load).toHaveBeenCalledWith({ isNutritionLocked: false });
  expect(lastModalProps()).toMatchObject({
    visible: true,
    flow: { pages: [{ id: 'labelReader' }] },
  });
});

it('tells the loader when the nutrition area is locked', async () => {
  mockNutritionLocked = true;
  render(<WhatsNewCard />);

  await replay();

  expect(load).toHaveBeenCalledWith({ isNutritionLocked: true });
});

it('keeps the pages it opened with', async () => {
  const { rerender } = render(<WhatsNewCard />);
  await replay();

  load.mockResolvedValue({ labelReaderMissing: false });
  rerender(<WhatsNewCard />);

  expect(lastModalProps()).toMatchObject({
    visible: true,
    flow: { pages: [{ id: 'labelReader' }] },
  });
});
