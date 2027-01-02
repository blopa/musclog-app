import { render, screen } from '@testing-library/react';

import LabelReaderScreen from '@/app/app/onboarding/label-reader';

let mockParams: { aiReadsPhotos?: string } = {};

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('expo-router', () => ({
  useRouter: () => ({ navigate: jest.fn() }),
  useLocalSearchParams: () => mockParams,
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').darkTheme,
}));
jest.mock('@/hooks/useTextReader', () => ({
  useTextReader: () => ({ canReadText: false, hasDownloadedReader: false }),
}));
let mockRequired = true;
jest.mock('@/services/textReader', () => ({
  get isTextReaderRequired() {
    return mockRequired;
  },
}));
jest.mock('@/hooks/useLocalModel', () => ({ useLocalModel: () => ({ state: {} }) }));
jest.mock('@/services/localModels/modelStore', () => ({
  localTextReaderStores: { large: {}, small: {} },
}));
jest.mock('@/utils/localModels/install', () => ({ isTransferState: () => false }));
jest.mock('@/components/localModels/LocalModelCard', () => ({ LocalModelCard: () => null }));
jest.mock('@/components/localModels/TextReaderCards', () => ({ TextReaderCards: () => null }));
jest.mock('@/components/onboarding/OnboardingScrollScaffold', () => ({
  OnboardingScrollScaffold: ({
    children,
    footer,
  }: {
    children: React.ReactNode;
    footer: React.ReactNode;
  }) => (
    <div>
      {children}
      {footer}
    </div>
  ),
}));

beforeEach(() => {
  mockParams = {};
  mockRequired = true;
});

it('explains the AI benefit when the configured AI reads photos', () => {
  mockParams = { aiReadsPhotos: 'true' };

  render(<LabelReaderScreen />);

  expect(screen.getByText('textReader.onboarding.introWithAi')).toBeTruthy();
  expect(screen.queryByText('textReader.onboarding.intro')).toBeNull();
});

it('shows the plain intro when no AI reads photos', () => {
  render(<LabelReaderScreen />);

  expect(screen.getByText('textReader.onboarding.intro')).toBeTruthy();
  expect(screen.queryByText('textReader.onboarding.introWithAi')).toBeNull();
});

it('offers a better reader, not a needed one, where the phone can already read labels', () => {
  mockRequired = false;
  mockParams = { aiReadsPhotos: 'true' };

  render(<LabelReaderScreen />);

  expect(screen.getByText('textReader.onboarding.upgradeHeading')).toBeTruthy();
  expect(screen.getByText('textReader.onboarding.upgradeIntro')).toBeTruthy();
  expect(screen.queryByText('textReader.onboarding.introWithAi')).toBeNull();
});
