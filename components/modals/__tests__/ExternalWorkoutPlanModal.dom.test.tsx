import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { ExternalWorkoutPlanModal } from '@/components/modals/ExternalWorkoutPlanModal';
import { importShareEnvelope } from '@/database/share/importShareEnvelope';
import { useExternalAssistantImport } from '@/hooks/useExternalAssistantImport';
import { parseWorkoutShareFile } from '@/utils/share/parseWorkoutShareFile';
import { MusclogShareError, type WorkoutShareEnvelope } from '@/utils/share/shareEnvelope';

jest.mock('react-i18next', () => ({
  ...jest.requireActual('react-i18next'),
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => ({}) }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: (value: number) => String(value) }),
}));
const mockShowSnackbar = jest.fn();
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));
jest.mock('@/hooks/useSubModalVisibility', () => ({
  useSubModalVisibility: () => [false, jest.fn()],
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/modals/AssistantFilesSheet', () => ({
  AssistantFilesSheet: () => null,
}));
jest.mock('@/components/aiOnboarding/PasteJsonSheet', () => ({
  PasteJsonSheet: () => null,
}));
jest.mock('@/components/externalAssistant/ExternalAssistantHandoff', () => ({
  ExternalAssistantHandoff: () => null,
}));
jest.mock('@/components/ai/AiOutputNotice', () => ({ AiOutputNotice: () => null }));
jest.mock('@/components/optical/ShareImportPanel', () => ({
  ShareImportPanel: ({ actions, preview }: { actions: ReactNode; preview: ReactNode }) => (
    <div>
      {preview}
      {actions}
    </div>
  ),
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('@/components/theme/SectionLabel', () => ({ SectionLabel: () => null }));
jest.mock('@/components/theme/TextButton', () => ({ TextButton: () => null }));
jest.mock('@/data/exerciseCatalogue', () => ({
  getAllLocaleExerciseNamesBySlug: () => [],
  getExerciseCatalogue: () => [],
}));
jest.mock('@/database/services/ExerciseService', () => ({ ExerciseService: {} }));
jest.mock('@/database/services/WorkoutTemplateService', () => ({
  WorkoutTemplateService: {},
}));
jest.mock('@/database/share/importShareEnvelope', () => ({
  importShareEnvelope: jest.fn(),
}));
jest.mock('@/utils/share/parseWorkoutShareFile', () => ({
  ...jest.requireActual('@/utils/share/parseWorkoutShareFile'),
  parseWorkoutShareFile: jest.fn(),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/hooks/useExternalAssistantImport', () => ({
  EMPTY_IMPORT_ERROR_KEY: 'empty',
  SHARED_HANDOFF_COPY: {},
  useExternalAssistantImport: jest.fn(),
}));

const mockedUseImport = jest.mocked(useExternalAssistantImport);
const mockedParse = jest.mocked(parseWorkoutShareFile);
const mockedImport = jest.mocked(importShareEnvelope);

const envelope = {
  kind: 'workout',
  summary: {
    name: 'Push day',
    description: null,
    workouts: [{ name: 'Push day', exerciseCount: 3 }],
  },
} as unknown as WorkoutShareEnvelope;

describe('ExternalWorkoutPlanModal shared workout', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('saves a shared workout from the envelope it already parsed', async () => {
    let accept: ((text: string) => Promise<string | null>) | undefined;
    mockedUseImport.mockImplementation((options) => {
      accept = options.accept;
      return { reset: jest.fn(), pasteSheetProps: {} } as unknown as ReturnType<
        typeof useExternalAssistantImport
      >;
    });
    mockedParse.mockReturnValue(envelope);
    mockedImport.mockResolvedValue({
      kind: 'workout',
      replaced: 0,
      reused: [],
    } as Awaited<ReturnType<typeof importShareEnvelope>>);

    render(<ExternalWorkoutPlanModal visible onClose={jest.fn()} />);
    await act(async () => {
      await accept?.('{"schema":"musclog-share"}');
    });

    fireEvent.click(screen.getByText('opticalTransfer.workoutShare.saveWorkout'));
    await act(async () => {});

    expect(mockedParse).toHaveBeenCalledTimes(1);
    expect(mockedImport).toHaveBeenCalledWith({ envelope });
    expect(mockShowSnackbar).toHaveBeenCalledWith(
      'success',
      'opticalTransfer.workoutShare.savedWorkout'
    );
  });

  it('maps unsupported-kind-version to newerVersion and unsupported-kind to invalidPlan', async () => {
    let accept: ((text: string) => Promise<string | null>) | undefined;
    mockedUseImport.mockImplementation((options) => {
      accept = options.accept;
      return { reset: jest.fn(), pasteSheetProps: {} } as unknown as ReturnType<
        typeof useExternalAssistantImport
      >;
    });

    render(<ExternalWorkoutPlanModal visible onClose={jest.fn()} />);

    mockedParse.mockImplementationOnce(() => {
      throw new MusclogShareError('unsupported-kind-version', 'newer');
    });
    await expect(accept?.('{}')).resolves.toBe('workouts.externalPlan.errors.newerVersion');

    mockedParse.mockImplementationOnce(() => {
      throw new MusclogShareError('unsupported-kind', 'not a workout');
    });
    await expect(accept?.('{}')).resolves.toBe('workouts.externalPlan.errors.invalidPlan');
  });
});
