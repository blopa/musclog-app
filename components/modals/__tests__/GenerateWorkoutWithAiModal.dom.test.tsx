import { fireEvent, render, screen } from '@testing-library/react';

import { GenerateWorkoutWithAiModal } from '@/components/modals/GenerateWorkoutWithAiModal';
import AiService from '@/services/AiService';
import { generateWorkoutPlan } from '@/utils/coachFeatures';

const mockShowSnackbar = jest.fn();
jest.mock('@/components/modals/DiscardChangesModal', () => ({
  DiscardChangesModal: ({ visible, onConfirm }: { visible: boolean; onConfirm: () => void }) =>
    visible ? <button onClick={onConfirm}>Discard changes</button> : null,
}));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    colors: {
      accent: { primary: '#000' },
      tint: { primary10: '#111' },
      text: { primary: '#fff', secondary: '#888' },
      status: { error: '#f00' },
    },
    iconSize: { xs: 1, '4xl': 1 },
    typography: { fontSize: { lg: 1 } },
  }),
}));
jest.mock('@/hooks/useKeepScreenAwake', () => ({ useKeepScreenAwake: jest.fn() }));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ units: 'metric' }) }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: (n: number) => String(n) }),
}));
jest.mock('@/components/modals/EditTemplateExerciseModal', () => ({
  EditTemplateExerciseModal: () => null,
}));
jest.mock('@/components/planReview/PlanReviewAddModal', () => ({
  PlanReviewAddModal: () => null,
}));
jest.mock('platework/src/components/ListAddButton', () => ({ ListAddButton: () => null }));
jest.mock('@/lang/lang', () => ({ __esModule: true, default: { t: (key: string) => key } }));
jest.mock('@/database/database-instance', () => ({ database: {} }));
jest.mock('@/hooks/useExerciseUserSettings', () => ({
  useExerciseUserSettings: () => ({ unitsFor: () => 'metric' }),
}));
jest.mock('@/components/ai/AiOutputNotice', () => ({ AiOutputNotice: () => null }));
jest.mock('@/services/AiService', () => ({
  __esModule: true,
  default: { getAiConfig: jest.fn() },
}));
jest.mock('@/utils/coachFeatures', () => ({ generateWorkoutPlan: jest.fn() }));
jest.mock('@/utils/workoutAI', () => ({
  prepareWorkoutPlan: jest.fn(),
  saveWorkoutPlan: jest.fn(),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    visible,
    children,
    footer,
  }: {
    visible: boolean;
    children: React.ReactNode;
    footer: React.ReactNode;
  }) =>
    visible ? (
      <div>
        {children}
        {footer}
      </div>
    ) : null,
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({
    label,
    onPress,
    disabled,
  }: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
  }) => (
    <button onClick={onPress} disabled={disabled}>
      {label}
    </button>
  ),
}));
jest.mock('platework/src/components/TextInput', () => ({
  TextInput: ({
    label,
    value,
    onChangeText,
  }: {
    label: string;
    value: string;
    onChangeText: (text: string) => void;
  }) => (
    <label>
      {label}
      <textarea aria-label={label} value={value} onChange={(e) => onChangeText(e.target.value)} />
    </label>
  ),
}));

const mockGetAiConfig = AiService.getAiConfig as jest.Mock;
const mockGenerateWorkoutPlan = generateWorkoutPlan as jest.Mock;

const typePreferences = (text: string) =>
  fireEvent.change(screen.getByLabelText('workouts.aiGeneration.preferencesLabel'), {
    target: { value: text },
  });

const generate = () => {
  typePreferences('three days at home');
  fireEvent.click(screen.getByText('workouts.aiGeneration.generateButton'));
};

describe('GenerateWorkoutWithAiModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetAiConfig.mockResolvedValue({ provider: 'gemini' });
  });

  it('shows the generation error on screen after a failed generation', async () => {
    mockGenerateWorkoutPlan.mockResolvedValue(null);

    render(<GenerateWorkoutWithAiModal visible onClose={jest.fn()} />);
    generate();

    expect(await screen.findByText('workouts.aiGeneration.errorMessage')).toBeTruthy();
    expect(mockShowSnackbar).not.toHaveBeenCalledWith(
      'error',
      'workouts.aiGeneration.errorMessage'
    );
  });

  it('clears the generation error when the preferences change', async () => {
    mockGenerateWorkoutPlan.mockResolvedValue(null);

    render(<GenerateWorkoutWithAiModal visible onClose={jest.fn()} />);
    generate();
    await screen.findByText('workouts.aiGeneration.errorMessage');

    typePreferences('legs');

    expect(screen.queryByText('workouts.aiGeneration.errorMessage')).toBeNull();
  });

  it('generates only while the preferences are long enough', () => {
    render(<GenerateWorkoutWithAiModal visible onClose={jest.fn()} />);
    const button = screen.getByText('workouts.aiGeneration.generateButton') as HTMLButtonElement;

    expect(button.disabled).toBe(true);
    typePreferences('   legs      ');
    expect(button.disabled).toBe(true);
    typePreferences('ten chars!');
    expect(button.disabled).toBe(false);
    typePreferences('');
    expect(button.disabled).toBe(true);
    expect(screen.getByText('workouts.aiGeneration.requirement')).toBeTruthy();
    expect(mockGenerateWorkoutPlan).not.toHaveBeenCalled();
  });
});
