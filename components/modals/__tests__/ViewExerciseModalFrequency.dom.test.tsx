/**
 * @jest-environment jsdom
 */

import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import ViewExerciseModal from '@/components/modals/ViewExerciseModal';

let mockStrings: Record<string, unknown> = {};

const mockT = (key: string, options?: { value?: string }) => {
  const text = key
    .split('.')
    .reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], mockStrings);

  return typeof text === 'string' ? text.replace('{{value}}', options?.value ?? '') : key;
};

const mockExercise = { id: 'fx-bench', name: 'Bench Press', muscleGroup: 'chest' };
const mockGrades = new Map();

const mockNothing = () => null;
const mockChildren = ({ children }: { children?: ReactNode }) => <div>{children}</div>;

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: mockT }),
}));
jest.mock('lucide-react-native', () => ({
  Copy: () => null,
  Pencil: () => null,
  Share2: () => null,
  Trash2: () => null,
  Video: () => null,
  Zap: () => null,
}));
jest.mock('expo-router', () => ({ useRouter: () => ({ navigate: jest.fn() }) }));
jest.mock('expo-linear-gradient', () => ({
  LinearGradient: (props: { children?: ReactNode }) => mockChildren(props),
}));
jest.mock('react-native-keyboard-controller', () => ({
  KeyboardAwareScrollView: (props: { children?: ReactNode }) => mockChildren(props),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ units: 'metric' }) }));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('@/hooks/useExerciseImageSource', () => ({ useExerciseImageSource: () => undefined }));
jest.mock('@/hooks/useNativeShareText', () => ({
  useNativeShareText: () => ({ shareText: jest.fn() }),
}));
jest.mock('@/hooks/useStrengthLevels', () => ({
  useStrengthLevels: () => ({ grades: mockGrades }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ locale: 'en-US', formatRoundedDecimal: (n: number) => String(n) }),
}));
jest.mock('@/hooks/useNestedModalGuard', () => ({
  useCloseAfterNestedModals: () => ({ closeAfterNested: jest.fn() }),
  NestedModalScope: (props: { children?: ReactNode }) => mockChildren(props),
}));
jest.mock('@/context/AppLockContext', () => ({ useAppLock: () => ({ isLocked: () => false }) }));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: jest.fn() }),
}));
jest.mock('@/database', () => ({
  database: { get: () => ({ query: () => ({ fetch: () => Promise.resolve([]) }) }) },
}));
jest.mock('@/database/services/ExerciseService', () => ({
  ExerciseService: { getExerciseById: () => Promise.resolve(mockExercise) },
}));
jest.mock('@/database/services/WorkoutAnalytics', () => ({
  WorkoutAnalytics: {
    getPersonalBestForExercise: () => Promise.resolve(null),
    getAverageFrequencyPerWeek: () => Promise.resolve({ value: 3.5, unit: 'perWeek' }),
    getProgressiveOverloadData: () => Promise.resolve([]),
  },
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: (props: { children?: ReactNode }) => mockChildren(props),
}));
jest.mock('platework/src/components/GenericCard', () => ({
  GenericCard: (props: { children?: ReactNode }) => mockChildren(props),
}));
jest.mock('platework/src/components/ListGroup', () => ({
  ListGroup: (props: { children?: ReactNode }) => mockChildren(props),
}));
jest.mock('@/components/BottomPopUpMenu', () => ({ BottomPopUpMenu: () => mockNothing() }));
jest.mock('platework/src/components/SettingsCard', () => ({ SettingsCard: () => mockNothing() }));
jest.mock('@/components/charts/LineChart', () => ({ LineChart: () => mockNothing() }));
jest.mock('@/components/strength/StrengthLevelSummary', () => ({
  StrengthHowItWorks: () => mockNothing(),
  StrengthLevelSummary: () => mockNothing(),
}));
jest.mock('platework/src/components/Button', () => ({ Button: () => mockNothing() }));
jest.mock('platework/src/components/HeaderMenuButton', () => ({
  HeaderMenuButton: () => mockNothing(),
}));
jest.mock('@/components/workout/ExerciseAliasesSection', () => ({
  ExerciseAliasesSection: () => mockNothing(),
}));
jest.mock('@/components/workout/ExerciseRestrictionSection', () => ({
  ExerciseRestrictionSection: () => mockNothing(),
}));
jest.mock('@/components/workout/ExerciseUserSettingsSection', () => ({
  ExerciseUserSettingsSection: () => mockNothing(),
}));
jest.mock('@/components/modals/ConfirmationModal', () => ({
  ConfirmationModal: () => mockNothing(),
}));
jest.mock('@/components/modals/ExerciseFactChips', () => ({
  ExerciseFactChips: () => mockNothing(),
}));
jest.mock('@/components/modals/GenericEditModal', () => ({
  GenericEditModal: () => mockNothing(),
}));
jest.mock('@/components/modals/GenericEditModal/entityEditConfig', () => ({
  getEditFields: () => [],
}));
jest.mock('@/components/modals/GenericEditModal/useEditRecord', () => ({
  useEditRecord: () => ({ initialValues: {}, isLoading: false, error: null, save: jest.fn() }),
}));

const LOCALES = [
  'de-de',
  'en-us',
  'es-es',
  'fr-fr',
  'it-it',
  'nl-nl',
  'pl-pl',
  'pt-br',
  'ru-ru',
  'tr-tr',
  'zh-cn',
];

describe('ViewExerciseModal average frequency', () => {
  it.each(LOCALES)('states the figure once in %s', async (locale) => {
    mockStrings = require(`@/lang/locales/${locale}/exercises.json`);
    render(<ViewExerciseModal visible onClose={jest.fn()} exercise={mockExercise as never} />);

    const card = (await screen.findByText('3.5')).parentElement;

    expect(card?.textContent?.match(/3\.5/g)).toHaveLength(1);
    expect(card?.textContent).toMatch(locale === 'zh-cn' ? /^3\.5次 \/ 周$/ : /^3\.5x \/ /);
  });
});
