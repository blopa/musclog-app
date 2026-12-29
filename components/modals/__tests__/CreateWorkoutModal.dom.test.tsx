import { act, fireEvent, render, screen } from '@testing-library/react';

import CreateWorkoutModal from '@/components/modals/CreateWorkoutModal';

const mockFormSetup: {
  loadsTemplate: boolean;
  draftExercises: {
    exerciseId: string;
    sets: { reps: number; weight: number }[];
    isBodyweight: boolean;
  }[];
} = { loadsTemplate: false, draftExercises: [] };

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/database/database-instance', () => ({ database: {} }));
jest.mock('@/hooks/useDateFnsLocale', () => ({
  useDateFnsLocale: () => jest.requireActual('date-fns/locale').enUS,
}));

jest.mock('react-i18next', () => {
  const value = { t: (key: string) => key, i18n: { language: 'en-US' } };
  return { useTranslation: () => value };
});
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ isAiConfigured: false, units: 'metric' }),
}));
jest.mock('@/hooks/useExerciseUserSettings', () => ({
  useExerciseUserSettings: () => ({ unitsFor: () => 'metric' }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    formatInteger: (n: number) => String(n),
    formatDecimal: (n: number) => String(n),
  }),
}));
jest.mock('@/components/workout/usePlanAssignment', () => ({
  usePlanAssignment: () => ({ openPicker: jest.fn(), plans: [], modals: null }),
}));
jest.mock('@/components/workout/ProgressionRuleEditor', () => ({
  ProgressionRuleSheet: () => null,
  progressionRuleSummary: () => '',
}));
jest.mock('@/components/modals/EditTemplateExerciseModal', () => ({
  EditTemplateExerciseModal: () => null,
}));
jest.mock('@/components/modals/AddExerciseModal', () => ({ AddExerciseModal: () => null }));
jest.mock('@/components/LoadableContent', () => ({
  LoadableContent: ({
    isLoading,
    loading,
    children,
  }: {
    isLoading: boolean;
    loading: React.ReactNode;
    children: React.ReactNode | ((items: unknown[]) => React.ReactNode);
  }) =>
    isLoading ? loading : <div>{typeof children === 'function' ? children([]) : children}</div>,
}));
jest.mock('platework/src/components/OptionsMultiSelector/OptionsMultiSelector', () => ({
  OptionsMultiSelector: () => null,
}));
jest.mock('platework/src/components/WeekdayPicker', () => ({ WeekdayPicker: () => null }));
jest.mock('@/components/modals/DiscardChangesModal', () => ({
  DiscardChangesModal: ({
    visible,
    onClose,
    onConfirm,
  }: {
    visible: boolean;
    onClose: () => void;
    onConfirm: () => void;
  }) =>
    visible ? (
      <div>
        <p>common.discardChanges.title</p>
        <button onClick={onConfirm}>common.discardChanges.discard</button>
        <button onClick={onClose}>common.discardChanges.keepEditing</button>
      </div>
    ) : null,
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    children,
    footer,
    onClose,
  }: {
    children?: React.ReactNode;
    footer?: React.ReactNode;
    onClose: () => void;
  }) => (
    <div>
      <button onClick={onClose}>modal-close</button>
      {children}
      {footer}
    </div>
  ),
}));
const mockDrafts = new Map<string, unknown>();
jest.mock('@/utils/drafts/draftStore', () => ({
  readDraftEntry: jest.fn(async (kind: string) =>
    mockDrafts.has(kind) ? { data: mockDrafts.get(kind), savedAt: 1 } : null
  ),
  writeDraft: jest.fn(async (kind: string, data: unknown) => {
    mockDrafts.set(kind, JSON.parse(JSON.stringify(data)));
  }),
  deleteDraft: jest.fn(async (kind: string) => {
    mockDrafts.delete(kind);
  }),
}));
jest.mock('react-native-keyboard-controller', () => ({
  KeyboardAwareScrollView: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/hooks/useWorkoutForm', () => ({
  useWorkoutForm: ({ onSaveSuccess }: { onSaveSuccess: () => void }) => {
    const { useEffect, useState } = require('react');
    const [isLoading, setIsLoading] = useState(mockFormSetup.loadsTemplate);
    const [workoutTitle, setWorkoutTitle] = useState('');
    const [description, setDescription] = useState('');
    const [workoutInsights, setWorkoutInsights] = useState('none');
    const [workoutType, setWorkoutType] = useState('strength');
    const [icon, setIcon] = useState<string | undefined>(undefined);
    const [selectedDays, setSelectedDays] = useState<number[]>([]);
    const [selectedPlanIds, setSelectedPlanIds] = useState<string[]>([]);
    const [focusedField, setFocusedField] = useState<string | null>(null);
    const [selectedExercises, setSelectedExercises] = useState<string[]>([]);
    const [exercises] = useState<{ id: string; label: string; description: string }[]>([]);
    const [exerciseMetadata, setExerciseMetadata] = useState(new Map());

    useEffect(() => {
      if (mockFormSetup.loadsTemplate) {
        setWorkoutTitle('Push day');
        setIsLoading(false);
      }
    }, []);

    return {
      draftValue: {
        title: workoutTitle,
        description,
        insights: workoutInsights,
        type: workoutType,
        icon,
        days: selectedDays,
        planIds: selectedPlanIds,
        exercises: mockFormSetup.draftExercises,
      },
      workoutTitle,
      description,
      workoutInsights,
      workoutType,
      icon,
      selectedDays,
      selectedPlanIds,
      focusedField,
      isLoading,
      isSaving: false,
      selectedExercises,
      exercises,
      exerciseMetadata,
      setExerciseMetadata,
      isEditMode: mockFormSetup.loadsTemplate,
      setWorkoutTitle,
      titleError: null,
      setDescription,
      setWorkoutInsights,
      setWorkoutType,
      setIcon,
      setSelectedPlanIds,
      setFocusedField,
      setSelectedExercises,
      toggleDay: jest.fn(),
      handleAddExerciseWithMetadata: jest.fn(),
      handleSave: onSaveSuccess,
      restoreForm: (saved: { title: string }) => setWorkoutTitle(saved.title),
      resetForm: () => setWorkoutTitle(''),
      handleExerciseOrderChange: jest.fn(),
      handleDeleteExercises: jest.fn(),
      showConfetti: false,
    };
  },
}));

const titleLabel = 'createWorkout.workoutTitle';
const discardTitle = 'common.discardChanges.title';

describe('CreateWorkoutModal discard guard', () => {
  beforeEach(() => {
    mockDrafts.clear();
    mockFormSetup.loadsTemplate = true;
  });

  const renderEdit = () => {
    const onClose = jest.fn();
    render(<CreateWorkoutModal visible templateId="tpl-1" onClose={onClose} />);

    return onClose;
  };

  const editTitle = () => {
    fireEvent.change(screen.getByLabelText(titleLabel), { target: { value: 'Legs' } });
  };

  it('does not ask about a template that was only loaded into the form', () => {
    const onClose = renderEdit();

    fireEvent.click(screen.getByText('modal-close'));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(discardTitle)).toBeNull();
  });

  it('asks before closing once an edited title differs', () => {
    const onClose = renderEdit();
    editTitle();

    fireEvent.click(screen.getByText('modal-close'));

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText(discardTitle)).toBeTruthy();
  });

  it('keeps editing when the user chooses to stay', () => {
    const onClose = renderEdit();
    editTitle();
    fireEvent.click(screen.getByText('modal-close'));

    fireEvent.click(screen.getByText('common.discardChanges.keepEditing'));

    expect(onClose).not.toHaveBeenCalled();
  });

  it('closes when the user confirms the discard', () => {
    const onClose = renderEdit();
    editTitle();
    fireEvent.click(screen.getByText('modal-close'));

    act(() => {
      fireEvent.click(screen.getByText('common.discardChanges.discard'));
    });

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('CreateWorkoutModal draft', () => {
  beforeEach(() => {
    mockDrafts.clear();
    mockFormSetup.loadsTemplate = false;
    mockFormSetup.draftExercises = [];
  });

  const openForm = async () => {
    const onClose = jest.fn();
    const view = render(<CreateWorkoutModal visible onClose={onClose} />);
    await act(async () => {});

    return { ...view, onClose };
  };

  const titleValue = () => (screen.getByLabelText(titleLabel) as HTMLInputElement).value;

  const typeTitle = () => {
    fireEvent.change(screen.getByLabelText(titleLabel), { target: { value: 'Legs' } });
  };

  it('closes without asking and refills the form next time', async () => {
    const first = await openForm();
    typeTitle();
    fireEvent.click(screen.getByText('modal-close'));

    expect(first.onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(discardTitle)).toBeNull();
    first.unmount();
    await openForm();

    expect(titleValue()).toBe('');
    await act(async () => {
      fireEvent.click(screen.getByText('common.draft.resume'));
    });
    expect(titleValue()).toBe('Legs');
    expect(screen.getByText('common.draft.restored')).toBeTruthy();
  });

  it('empties the form and forgets the draft on start over', async () => {
    const first = await openForm();
    typeTitle();
    first.unmount();
    await openForm();
    await act(async () => {
      fireEvent.click(screen.getByText('common.draft.resume'));
    });

    await act(async () => {
      fireEvent.click(screen.getByText('common.draft.startOver'));
    });

    expect(titleValue()).toBe('');
    expect(mockDrafts.has('workout')).toBe(false);
  });

  it('leaves the unfinished draft alone and asks before closing a form with its own title', async () => {
    const stored = { title: 'Unfinished' };
    mockDrafts.set('workout', stored);
    const onClose = jest.fn();
    const view = render(<CreateWorkoutModal visible initialTitle="Push" onClose={onClose} />);
    await act(async () => {});

    typeTitle();
    fireEvent.click(screen.getByText('modal-close'));
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText(discardTitle)).toBeTruthy();
    view.unmount();
    await act(async () => {});

    expect(mockDrafts.get('workout')).toEqual(stored);
  });

  it('forgets the draft once the workout is saved', async () => {
    await openForm();
    typeTitle();

    await act(async () => {
      fireEvent.click(screen.getByText('createWorkout.save'));
    });

    expect(mockDrafts.has('workout')).toBe(false);
  });
});

describe('CreateWorkoutModal per-set draft', () => {
  beforeEach(() => {
    mockDrafts.clear();
    mockFormSetup.loadsTemplate = false;
  });

  it('keeps two rows of one exercise with their own sets in the draft', async () => {
    mockFormSetup.draftExercises = [
      {
        exerciseId: 'ex-1',
        isBodyweight: false,
        sets: [
          { reps: 3, weight: 140 },
          { reps: 3, weight: 150 },
        ],
      },
      { exerciseId: 'ex-1', isBodyweight: false, sets: [{ reps: 15, weight: 60 }] },
    ];
    const onClose = jest.fn();
    render(<CreateWorkoutModal visible onClose={onClose} />);
    await act(async () => {});
    fireEvent.change(screen.getByLabelText(titleLabel), { target: { value: 'Legs' } });
    fireEvent.click(screen.getByText('modal-close'));
    await act(async () => {});

    expect(mockDrafts.get('workout')).toMatchObject({
      exercises: [
        {
          exerciseId: 'ex-1',
          sets: [
            { reps: 3, weight: 140 },
            { reps: 3, weight: 150 },
          ],
        },
        { exerciseId: 'ex-1', sets: [{ reps: 15, weight: 60 }] },
      ],
    });
  });
});
