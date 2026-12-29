import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';

import { ExternalWorkoutPlanModal } from '@/components/modals/ExternalWorkoutPlanModal';
import { ExerciseService } from '@/database/services/ExerciseService';
import { WorkoutTemplateService } from '@/database/services/WorkoutTemplateService';
import { importShareEnvelope } from '@/database/share/importShareEnvelope';
import { useExternalAssistantImport } from '@/hooks/useExternalAssistantImport';
import { buildOpenHttpsUrl, parseOpenLink } from '@/utils/openLink';
import { parseWorkoutShareFile } from '@/utils/share/parseWorkoutShareFile';
import { MusclogShareError, type WorkoutShareEnvelope } from '@/utils/share/shareEnvelope';

jest.mock('@/components/modals/DiscardChangesModal', () => ({
  DiscardChangesModal: ({ visible, onConfirm }: { visible: boolean; onConfirm: () => void }) =>
    visible ? <button onClick={onConfirm}>Discard changes</button> : null,
}));
jest.mock('lucide-react-native', () => ({
  AlertCircle: () => null,
  Check: () => null,
  ChevronRight: () => null,
  Dumbbell: () => null,
  Paperclip: () => null,
}));
jest.mock('react-i18next', () => ({
  ...jest.requireActual('react-i18next'),
  useTranslation: () => ({
    t: (key: string, values?: Record<string, string>) =>
      key === 'common.joinDot' ? `${values?.first} · ${values?.second}` : key,
    i18n: { language: 'en-US' },
  }),
}));
jest.mock('@/lang/lang', () => ({ __esModule: true, default: { t: (key: string) => key } }));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').THEMES['kinetic-depth'],
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    formatInteger: (value: number) => String(value),
    formatDecimal: (value: number) => String(value),
  }),
}));
const mockShowSnackbar = jest.fn();
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));
jest.mock('@/hooks/useSubModalVisibility', () => ({
  useSubModalVisibility: () => [false, jest.fn()],
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    children,
    title,
    footer,
    modals,
    scrollViewKey,
  }: {
    children: ReactNode;
    title: string;
    footer?: ReactNode;
    modals?: ReactNode;
    scrollViewKey?: string;
  }) => (
    <div>
      <h1>{title}</h1>
      <div key={scrollViewKey} data-testid="modal-body">
        {children}
      </div>
      <div data-testid="modal-footer">{footer}</div>
      {modals}
    </div>
  ),
}));
jest.mock('@/components/modals/AssistantFilesSheet', () => ({
  AssistantFilesSheet: () => null,
}));
jest.mock('@/components/aiOnboarding/PasteJsonSheet', () => ({
  PasteJsonSheet: () => <span data-testid="paste-sheet" />,
}));
jest.mock('@/components/externalAssistant/ExternalAssistantHandoff', () => ({
  ExternalAssistantHandoff: ({
    handoff,
  }: {
    handoff: ReturnType<typeof useExternalAssistantImport>;
  }) => <div>{handoff.linkError ?? 'Assistant handoff'}</div>,
}));
jest.mock('@/components/modals/EditTemplateExerciseModal', () => ({
  EditTemplateExerciseModal: () => null,
}));
jest.mock('@/components/modals/ExercisesModal', () => ({
  __esModule: true,
  default: ({
    onSelectExercise,
  }: {
    onSelectExercise: (exercise: { id: string; name: string }) => void;
  }) => (
    <button onClick={() => onSelectExercise({ id: 'own-row', name: 'My row' })}>Pick My row</button>
  ),
}));
jest.mock('@/components/modals/CreateExerciseModal', () => ({
  __esModule: true,
  default: ({
    initialName,
    onCreated,
  }: {
    initialName: string;
    onCreated: (exercise: { id: string; name: string }) => void;
  }) => (
    <button onClick={() => onCreated({ id: 'new-lift', name: initialName })}>
      Save {initialName}
    </button>
  ),
}));
jest.mock('@/components/planReview/PlanReviewAddModal', () => ({
  PlanReviewAddModal: () => null,
}));
jest.mock('platework/src/components/ListAddButton', () => ({ ListAddButton: () => null }));
jest.mock('@/database/database-instance', () => ({ database: { get: jest.fn() } }));
jest.mock('@/hooks/useExerciseUserSettings', () => ({
  useExerciseUserSettings: () => ({ unitsFor: () => 'metric' }),
}));
jest.mock('platework/src/skin/SkinBox', () => ({
  SkinBox: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/components/ChevronIndicator', () => ({ ChevronIndicator: () => null }));
jest.mock('platework/src/components/FieldError', () => ({ FieldError: () => null }));
jest.mock('@/components/ai/AiOutputNotice', () => ({
  AiOutputNotice: () => <div>AI output notice</div>,
}));
jest.mock('@/components/optical/FoodShareReview', () => ({
  FoodShareReview: () => null,
}));
jest.mock('@/components/optical/MealShareReview', () => ({
  MealShareReview: () => null,
}));
jest.mock('@/components/optical/NutritionDayShareReview', () => ({
  NutritionDayShareReview: () => null,
}));
jest.mock('@/components/optical/ShareSavedView', () => ({
  ShareSavedView: () => null,
}));
jest.mock('@/components/optical/ShareImportPanel', () => ({
  ShareImportPanel: ({ actions, preview }: { actions: ReactNode; preview: ReactNode }) => (
    <div>
      {preview}
      {actions}
    </div>
  ),
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({
    label,
    accessibilityLabel,
    disabled,
    onPress,
  }: {
    label: string;
    accessibilityLabel?: string;
    disabled?: boolean;
    onPress: () => void;
  }) => (
    <button aria-label={accessibilityLabel} disabled={disabled} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('platework/src/components/SectionLabel', () => ({ SectionLabel: () => null }));
jest.mock('platework/src/components/TextButton', () => ({ TextButton: () => null }));
jest.mock('@/data/exerciseCatalogue', () => ({
  getAllLocaleExerciseNamesBySlug: () => new Map([['push-up', ['Push-up']]]),
  getExerciseCatalogue: () => [{ exerciseSlug: 'push-up', name: 'Push-up' }],
}));
jest.mock('@/database/services/ExerciseService', () => ({
  ExerciseService: { getAllExercises: jest.fn() },
}));
jest.mock('@/database/services/WorkoutTemplateService', () => ({
  WorkoutTemplateService: {
    prepareWorkoutsFromJsonTemplate: jest.fn(),
    createPlanWithTemplates: jest.fn(),
  },
}));
jest.mock('@/database/services/ExerciseSuggestionService', () => ({
  ExerciseSuggestionService: {},
}));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));
jest.mock('@/utils/pickTextFile', () => ({ pickTextFile: jest.fn() }));
jest.mock('@/database/share/importShareEnvelope', () => ({
  importShareEnvelope: jest.fn(),
}));
jest.mock('@/utils/share/parseWorkoutShareFile', () => ({
  ...jest.requireActual('@/utils/share/parseWorkoutShareFile'),
  parseWorkoutShareFile: jest.fn(),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/hooks/useExternalAssistantImport', () => ({
  ...jest.requireActual('@/hooks/useExternalAssistantImport'),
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
  records: {},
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

    expect(screen.getByTestId('modal-footer').childElementCount).toBe(0);
    fireEvent.click(screen.getByText('opticalTransfer.workoutShare.saveWorkout'));
    await act(async () => {});

    expect(mockedParse).toHaveBeenCalledTimes(1);
    expect(mockedImport).toHaveBeenCalledWith({ envelope, localExerciseIds: [] });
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

const planPayload = (source?: unknown) =>
  JSON.stringify({
    schema: 'musclog-workout-plan',
    version: 1,
    title: 'Push-up plan',
    weekdays: ['thursday'],
    workouts: [{ name: 'Push day', exercises: [{ exerciseSlug: 'push-up', sets: 3, reps: 8 }] }],
    source,
  });

function workoutIncoming(payload: string, key = 1) {
  const parsed = parseOpenLink(buildOpenHttpsUrl({ kind: 'workout', payload }));
  if (!parsed.matches || !parsed.link) {
    throw new Error('Expected the workout deep link to be parsed');
  }

  return { text: parsed.link.payload, key };
}

describe('ExternalWorkoutPlanModal incoming workout links', () => {
  const preparePlan = jest.mocked(WorkoutTemplateService.prepareWorkoutsFromJsonTemplate);
  const createPlan = jest.mocked(WorkoutTemplateService.createPlanWithTemplates);
  const planData = { name: 'Push-up plan', cycleType: 'weekly' as const };
  const templates = [
    {
      template: {
        name: 'Push day',
        exercises: [
          {
            id: 'fx-push-up',
            label: 'Push-up',
            isBodyweight: true,
            sets: [
              { reps: 8, weight: 0 },
              { reps: 8, weight: 0 },
              { reps: 8, weight: 0 },
            ],
          },
        ],
      },
    },
  ] as unknown as Awaited<
    ReturnType<typeof WorkoutTemplateService.prepareWorkoutsFromJsonTemplate>
  >['templates'];

  const suggestedTemplates = [
    {
      template: {
        name: 'Push day',
        exercises: [
          {
            id: 'fx-push-up',
            label: 'Push-up',
            isBodyweight: false,
            suggestedWeightKg: 60,
            sets: [
              { reps: 8, weight: 60 },
              { reps: 8, weight: 60 },
              { reps: 8, weight: 60 },
            ],
          },
        ],
      },
    },
  ] as unknown as typeof templates;

  beforeEach(() => {
    jest.clearAllMocks();
    mockedUseImport.mockImplementation(
      jest.requireActual<typeof import('@/hooks/useExternalAssistantImport')>(
        '@/hooks/useExternalAssistantImport'
      ).useExternalAssistantImport
    );
    mockedParse.mockImplementation(
      jest.requireActual<typeof import('@/utils/share/parseWorkoutShareFile')>(
        '@/utils/share/parseWorkoutShareFile'
      ).parseWorkoutShareFile
    );
    jest.mocked(ExerciseService.getAllExercises).mockResolvedValue([]);
    preparePlan.mockResolvedValue({ planData, templates });
    createPlan.mockResolvedValue({
      plan: { id: 'qa-plan' },
      templates: [],
    } as Awaited<ReturnType<typeof WorkoutTemplateService.createWorkoutsFromJsonTemplate>>);
  });

  it('reviews a tagged Musclog plan without AI wording and waits for explicit save', async () => {
    const onCreated = jest.fn();
    const onClose = jest.fn();
    render(
      <ExternalWorkoutPlanModal
        visible
        incoming={workoutIncoming(planPayload('musclog'))}
        onClose={onClose}
        onCreated={onCreated}
      />
    );

    await screen.findByText('Push-up plan');
    expect(screen.getByRole('heading', { name: 'workouts.plans.title' })).toBeTruthy();
    expect(screen.queryByText('AI output notice')).toBeNull();
    expect(screen.getByText('workouts.externalPlan.review.intro')).toBeTruthy();
    expect(screen.queryByText('workouts.externalPlan.review.tooFewDays')).toBeNull();
    expect(screen.getByText('Push-up')).toBeTruthy();
    expect(createPlan).not.toHaveBeenCalled();

    const footer = within(screen.getByTestId('modal-footer'));
    expect(
      footer.getByRole('button', { name: 'workouts.externalPlan.review.differentFile' })
    ).toBeTruthy();
    fireEvent.click(footer.getByRole('button', { name: 'workouts.externalPlan.review.create' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));

    expect(createPlan).toHaveBeenCalledWith(planData, templates);
    expect(preparePlan).toHaveBeenCalledWith(
      {
        title: 'Push-up plan',
        dayNames: { '1': 'Push day' },
        exercises: [{ day: 1, exerciseId: 'fx-push-up', reps: 8, sets: 3 }],
      },
      { cycleType: 'weekly', weekDays: [3] }
    );
    expect(onCreated).toHaveBeenCalledTimes(1);
  });

  it('says suggested for a tagged plan that carries a weight', async () => {
    const payload = JSON.parse(planPayload('musclog'));
    payload.workouts[0].exercises[0].weightKg = 20;
    preparePlan.mockResolvedValue({ planData, templates: suggestedTemplates });
    render(
      <ExternalWorkoutPlanModal
        visible
        incoming={workoutIncoming(JSON.stringify(payload))}
        onClose={jest.fn()}
      />
    );
    await screen.findByText('Push-up plan');

    expect(screen.getAllByText(/workouts\.planReview\.suggestedWeight/).length).toBeGreaterThan(0);
  });

  it('does not say suggested for a Musclog export without any weight', async () => {
    preparePlan.mockResolvedValue({ planData, templates: suggestedTemplates });
    render(
      <ExternalWorkoutPlanModal
        visible
        incoming={workoutIncoming(planPayload('musclog'))}
        onClose={jest.fn()}
      />
    );
    await screen.findByText('Push-up plan');

    expect(screen.getByText(/60 kg/)).toBeTruthy();
    expect(screen.queryByText(/workouts\.planReview\.suggestedWeight/)).toBeNull();
  });

  it('reviews a plan with fewer weekdays than workouts as rotating', async () => {
    const payload = JSON.parse(planPayload('assistant'));
    payload.weekdays = ['monday'];
    payload.workouts.push({ ...payload.workouts[0], name: 'Second day' });
    preparePlan.mockResolvedValue({ planData, templates: suggestedTemplates });
    render(
      <ExternalWorkoutPlanModal
        visible
        incoming={workoutIncoming(JSON.stringify(payload))}
        onClose={jest.fn()}
      />
    );
    await screen.findByText('Push-up plan');

    expect(screen.getByText('workouts.externalPlan.review.rotating')).toBeTruthy();
    expect(screen.queryByText('workouts.externalPlan.review.weeklyOn')).toBeNull();
    expect(screen.getByText('workouts.externalPlan.review.tooFewDays')).toBeTruthy();
    expect(preparePlan).toHaveBeenCalledWith(expect.anything(), {});
    expect(screen.getAllByText(/workouts\.planReview\.suggestedWeight/).length).toBeGreaterThan(0);
  });

  it('opens the review on a fresh scroller and keeps the sheets mounted', async () => {
    const view = render(<ExternalWorkoutPlanModal visible onClose={jest.fn()} />);
    const handoffBody = screen.getByTestId('modal-body');
    const sheet = screen.getByTestId('paste-sheet');

    view.rerender(
      <ExternalWorkoutPlanModal
        visible
        incoming={workoutIncoming(planPayload('assistant'))}
        onClose={jest.fn()}
      />
    );
    await screen.findByText('Push-up plan');

    expect(screen.getByTestId('modal-body')).not.toBe(handoffBody);
    expect(screen.getByTestId('paste-sheet')).toBe(sheet);
  });

  it.each([undefined, 'assistant', 'MUSCLOG'])(
    'keeps the AI wording for an untagged or unrecognized source (%s)',
    async (source) => {
      render(
        <ExternalWorkoutPlanModal
          visible
          incoming={workoutIncoming(planPayload(source))}
          onClose={jest.fn()}
        />
      );
      await screen.findByText('Push-up plan');
      expect(screen.getByRole('heading', { name: 'workouts.externalPlan.title' })).toBeTruthy();
      expect(screen.getByText('AI output notice')).toBeTruthy();
      const body = within(screen.getByTestId('modal-body'));
      const footer = within(screen.getByTestId('modal-footer'));
      expect(body.getByText('Push-up plan')).toBeTruthy();
      for (const name of [
        'workouts.externalPlan.review.create',
        'workouts.externalPlan.review.differentFile',
      ]) {
        expect(footer.getByRole('button', { name })).toBeTruthy();
        expect(body.queryByRole('button', { name })).toBeNull();
      }
      expect(createPlan).not.toHaveBeenCalled();
    }
  );

  it('opens a link without flashing the AI handoff and still surfaces a bad-link error', async () => {
    render(
      <ExternalWorkoutPlanModal
        visible
        incoming={workoutIncoming('invalid JSON')}
        onClose={jest.fn()}
      />
    );
    expect(screen.getByText('common.loading')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'workouts.plans.title' })).toBeTruthy();
    expect(screen.queryByText('Assistant handoff')).toBeNull();
    expect(screen.getByTestId('modal-footer').childElementCount).toBe(0);

    await screen.findByText('workouts.externalPlan.linkError');
    expect(screen.getByRole('heading', { name: 'workouts.externalPlan.title' })).toBeTruthy();
    expect(createPlan).not.toHaveBeenCalled();
  });

  const unknownExercises = JSON.stringify({
    schema: 'musclog-workout-plan',
    version: 1,
    title: 'Push-up plan',
    workouts: [
      {
        name: 'Push day',
        exercises: [
          { exerciseSlug: 'Zzz_Unreal_Lift', sets: 4, reps: 6 },
          { exerciseSlug: 'push-up', sets: 3, reps: 8 },
          { exerciseSlug: 'Zzz_Other', sets: 2, reps: 10 },
        ],
      },
    ],
  });

  it('lets unknown exercises be created or chosen, in their place in the workout', async () => {
    render(
      <ExternalWorkoutPlanModal
        visible
        incoming={workoutIncoming(unknownExercises)}
        onClose={jest.fn()}
      />
    );

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'workoutImport.review.createCustom: Zzz Unreal Lift',
      })
    );
    fireEvent.click(screen.getByText('Save Zzz Unreal Lift'));
    fireEvent.click(
      screen.getByRole('button', { name: 'workoutImport.review.chooseExercise: Zzz Other' })
    );
    fireEvent.click(screen.getByText('Pick My row'));
    expect(preparePlan).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'workouts.externalPlan.match.continue' }));
    await screen.findByRole('button', { name: 'workouts.externalPlan.review.create' });

    expect(preparePlan.mock.calls[0][0].exercises).toEqual([
      { day: 1, exerciseId: 'new-lift', sets: 4, reps: 6 },
      { day: 1, exerciseId: 'fx-push-up', sets: 3, reps: 8 },
      { day: 1, exerciseId: 'own-row', sets: 2, reps: 10 },
    ]);
    expect(screen.queryByText('workouts.externalPlan.review.unmatched')).toBeNull();
  });

  it('passes newly created exercise ids in skipSuggestedWeightsFor when preparing the plan', async () => {
    const weighted = (id: string) => ({
      id,
      label: id,
      isBodyweight: false,
      sets: [{ reps: 6, weight: 0 }],
    });
    preparePlan.mockResolvedValue({
      planData,
      templates: [
        { template: { name: 'Push day', exercises: [weighted('new-lift'), weighted('own-row')] } },
      ] as unknown as typeof templates,
    });
    const onClose = jest.fn();
    render(
      <ExternalWorkoutPlanModal
        visible
        incoming={workoutIncoming(unknownExercises)}
        onClose={onClose}
      />
    );
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'workoutImport.review.createCustom: Zzz Unreal Lift',
      })
    );
    fireEvent.click(screen.getByText('Save Zzz Unreal Lift'));
    fireEvent.click(
      screen.getByRole('button', { name: 'workouts.externalPlan.match.continueWithout' })
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'workouts.externalPlan.review.create' })
    );
    await waitFor(() => expect(onClose).toHaveBeenCalled());

    expect(preparePlan).toHaveBeenCalledWith(
      expect.objectContaining({
        exercises: [
          { day: 1, exerciseId: 'new-lift', sets: 4, reps: 6 },
          { day: 1, exerciseId: 'fx-push-up', sets: 3, reps: 8 },
        ],
      }),
      expect.objectContaining({
        skipSuggestedWeightsFor: new Set(['new-lift']),
      })
    );
  });

  it('leaves out what was not chosen and says so in the review', async () => {
    render(
      <ExternalWorkoutPlanModal
        visible
        incoming={workoutIncoming(unknownExercises)}
        onClose={jest.fn()}
      />
    );
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'workouts.externalPlan.match.continueWithout',
      })
    );
    await screen.findByText('workouts.externalPlan.review.unmatched');

    expect(preparePlan.mock.calls[0][0].exercises).toEqual([
      { day: 1, exerciseId: 'fx-push-up', sets: 3, reps: 8 },
    ]);
  });

  it('restores the manual assistant handoff when choosing a different file', async () => {
    render(
      <ExternalWorkoutPlanModal
        visible
        incoming={workoutIncoming(planPayload('musclog'))}
        onClose={jest.fn()}
      />
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'workouts.externalPlan.review.differentFile' })
    );

    expect(screen.getByText('Assistant handoff')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'workouts.externalPlan.title' })).toBeTruthy();
    expect(screen.queryByText('common.loading')).toBeNull();
    expect(screen.getByTestId('modal-footer').childElementCount).toBe(0);
    expect(createPlan).not.toHaveBeenCalled();
  });
});
