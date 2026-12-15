import { render, screen } from '@testing-library/react';

import SetupMethodScreen from '@/app/app/onboarding/setup-method';
import { type TrackingFocus } from '@/constants/trackingFocus';

let mockParams: { focus?: string } = {};
let mockStoredFocus: TrackingFocus = 'both';

jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ trackingFocus: mockStoredFocus }),
}));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}|${JSON.stringify(options)}` : key,
  }),
}));
jest.mock('expo-router', () => ({
  useRouter: () => ({ navigate: jest.fn() }),
  useLocalSearchParams: () => mockParams,
}));
jest.mock('@/components/onboarding/OnboardingScrollScaffold', () => ({
  OnboardingScrollScaffold: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/theme/ScreenHeader', () => ({ ScreenHeader: () => null }));
jest.mock('@/components/theme/Button', () => ({
  Button: ({ label }: { label: string }) => <button>{label}</button>,
}));

const renderScreen = () => render(<SetupMethodScreen />);

const stepsOption = (count: number) => `onboarding.setupMethod.steps|${JSON.stringify({ count })}`;

const noteText = (second: string, count: number) =>
  `common.joinBullet|${JSON.stringify({ first: stepsOption(count), second })}`;

describe('SetupMethodScreen', () => {
  beforeEach(() => {
    mockParams = {};
    mockStoredFocus = 'both';
  });

  it.each([
    ['both', 11, 7],
    ['workout', 9, 5],
    ['nutrition', 9, 5],
  ] as const)('shows the %s step counts and personalized note', (focus, personalized, quick) => {
    mockStoredFocus = focus;
    renderScreen();

    expect(
      screen.getByText(noteText(`onboarding.setupMethod.personalizedNote.${focus}`, personalized))
    ).toBeTruthy();
    expect(screen.getByText(noteText('onboarding.landing.quickSetupSubtitle', quick))).toBeTruthy();
  });

  it('lets the focus param win over the stored setting', () => {
    mockStoredFocus = 'both';
    mockParams = { focus: 'workout' };
    renderScreen();

    expect(
      screen.getByText(noteText('onboarding.setupMethod.personalizedNote.workout', 9))
    ).toBeTruthy();
  });

  it('falls back to the stored setting for an invalid param', () => {
    mockStoredFocus = 'nutrition';
    mockParams = { focus: 'everything' };
    renderScreen();

    expect(
      screen.getByText(noteText('onboarding.setupMethod.personalizedNote.nutrition', 9))
    ).toBeTruthy();
  });
});
