import { render, screen } from '@testing-library/react';

import { AddExerciseToSessionModal } from '@/components/modals/AddExerciseToSessionModal';

const mockExercises = [
  {
    id: 'fx-plank',
    name: 'Plank',
    muscleGroup: 'core',
    equipmentType: 'bodyweight',
    mechanicType: 'isolation',
    imageUrl: undefined,
  },
  {
    id: 'fx-bench',
    name: 'Bench Press',
    muscleGroup: 'chest',
    equipmentType: 'barbell',
    mechanicType: 'compound',
    imageUrl: undefined,
  },
];

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/database/database-instance', () => ({ database: {} }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: jest.fn() }),
}));
jest.mock('@/database/services/WorkoutTemplateService', () => ({
  WorkoutTemplateService: { getSuggestedWeightAndRepsForExercise: jest.fn() },
}));
jest.mock('@/hooks/useExercises', () => ({
  useExercises: () => ({
    exercises: mockExercises,
    isLoading: false,
    isLoadingMore: false,
    hasMore: false,
    loadMore: jest.fn(),
  }),
}));
jest.mock('@/hooks/useExerciseRestrictions', () => ({
  useExerciseRestrictions: () => ({ active: [] }),
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    children,
    modals,
    renderScroller,
  }: {
    children?: React.ReactNode;
    modals?: React.ReactNode;
    renderScroller?: (scroller: object) => React.ReactNode;
  }) => (
    <div>
      {renderScroller?.({ contentContainerStyle: {} })}
      {children}
      {modals}
    </div>
  ),
}));
jest.mock('platework/src/components/Button', () => ({ Button: () => null }));
jest.mock('platework/src/components/StepperInlineInput', () => ({
  StepperInlineInput: () => null,
}));
jest.mock('platework/src/components/TextInput', () => ({ TextInput: () => null }));
jest.mock('@/components/workout/CreateExerciseButton', () => ({
  CreateExerciseButton: () => null,
}));
jest.mock('@/components/modals/CreateExerciseModal', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/components/cards/SelectedExerciseCard', () => ({ SelectedExerciseCard: () => null }));
jest.mock('react-native-keyboard-controller', () => ({
  KeyboardAwareScrollView: require('react-native').ScrollView,
}));
jest.mock('platework/src/components/OptionsSelector', () => ({
  OptionsSelectorItem: ({ option }: { option: { label: string } }) => <span>{option.label}</span>,
}));
jest.mock('platework/src/components/ScrollableChipRow', () => ({ ScrollableChipRow: () => null }));

describe('AddExerciseToSessionModal', () => {
  it('lists exercises whose muscle group has no tab under All', () => {
    render(<AddExerciseToSessionModal visible onClose={jest.fn()} workoutLogId="log-1" />);

    expect(screen.getByText('Plank')).toBeTruthy();
    expect(screen.getByText('Bench Press')).toBeTruthy();
  });
});
