import { act, fireEvent, render, screen } from '@testing-library/react';

import CreateExerciseModal from '@/components/modals/CreateExerciseModal';
import { ExerciseService } from '@/database/services/ExerciseService';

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
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: jest.fn() }),
}));
jest.mock('@/database/services/ExerciseService', () => ({
  ExerciseService: { createExercise: jest.fn() },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/utils/galleryImagePicker', () => ({ pickAndCropImageFromGallery: jest.fn() }));
jest.mock('@/utils/file', () => ({
  deleteExerciseImage: jest.fn(),
  saveExerciseImage: jest.fn(),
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
jest.mock('@/utils/drafts/draftImages', () => ({
  toStoredImage: (uri?: string) => uri || undefined,
  fromStoredImage: (uri?: string) => uri,
}));
jest.mock('@/components/modals/DiscardChangesModal', () => ({
  DiscardChangesModal: ({ visible, onConfirm }: { visible: boolean; onConfirm: () => void }) =>
    visible ? <button onClick={onConfirm}>confirm-discard</button> : null,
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
jest.mock('react-native-keyboard-controller', () => ({
  KeyboardAwareScrollView: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/BottomPopUpMenu', () => ({
  BottomPopUpMenu: ({
    visible,
    items,
  }: {
    visible: boolean;
    items: { title: string; onPress: () => void }[];
  }) =>
    visible ? (
      <div>
        {items.map((item) => (
          <button key={item.title} onClick={item.onPress}>
            {item.title}
          </button>
        ))}
      </div>
    ) : null,
}));

const createExercise = ExerciseService.createExercise as jest.Mock;
const nameLabel = 'exercises.createExercise.exerciseName';
const nameRequired = 'exercises.createExercise.nameRequired';
const primaryRequired = 'exercises.createExercise.primaryMuscleRequired';
const nameValue = () => (screen.getByLabelText(nameLabel) as HTMLInputElement).value;

beforeEach(() => {
  mockDrafts.clear();
});

describe('CreateExerciseModal validation', () => {
  beforeEach(() => {
    createExercise.mockReset();
  });

  it('shows every missing field at once and saves nothing', async () => {
    render(<CreateExerciseModal visible onClose={jest.fn()} />);

    await act(async () => {
      fireEvent.click(screen.getByText('exercises.createExercise.createButton'));
    });

    expect(screen.getByText(nameRequired)).toBeTruthy();
    expect(screen.getByText(primaryRequired)).toBeTruthy();
    expect(createExercise).not.toHaveBeenCalled();
  });

  it('clears the name error when the user types a name', async () => {
    render(<CreateExerciseModal visible onClose={jest.fn()} />);

    await act(async () => {
      fireEvent.click(screen.getByText('exercises.createExercise.createButton'));
    });
    fireEvent.change(screen.getByLabelText(nameLabel), { target: { value: 'Row' } });

    expect(screen.queryByText(nameRequired)).toBeNull();
  });

  it('shows the primary muscle error when no muscle is picked', async () => {
    render(<CreateExerciseModal visible onClose={jest.fn()} />);
    fireEvent.change(screen.getByLabelText(nameLabel), { target: { value: 'Row' } });

    await act(async () => {
      fireEvent.click(screen.getByText('exercises.createExercise.createButton'));
    });

    expect(screen.getByText(primaryRequired)).toBeTruthy();
    expect(createExercise).not.toHaveBeenCalled();
  });
});

describe('CreateExerciseModal from the session picker', () => {
  beforeEach(() => {
    createExercise.mockReset();
  });

  it('pre-fills the name field with initialName', () => {
    render(<CreateExerciseModal visible initialName="Cable Crunch" onClose={jest.fn()} />);

    expect((screen.getByLabelText(nameLabel) as HTMLInputElement).value).toBe('Cable Crunch');
  });

  it('passes the saved exercise to onCreated before closing', async () => {
    const saved = { id: 'fx-new', name: 'Cable Crunch' };
    createExercise.mockResolvedValue(saved);
    const calls: string[] = [];
    const onCreated = jest.fn(() => calls.push('created'));
    const onClose = jest.fn(() => calls.push('closed'));
    render(
      <CreateExerciseModal
        visible
        initialName="Cable Crunch"
        onClose={onClose}
        onCreated={onCreated}
      />
    );

    fireEvent.click(screen.getByText('exercises.createExercise.selectPrimaryMuscle'));
    fireEvent.click(screen.getByText('exercises.createExercise.muscleGroups.primary.chest'));
    await act(async () => {
      fireEvent.click(screen.getByText('exercises.createExercise.createButton'));
    });

    expect(onCreated).toHaveBeenCalledWith(saved);
    expect(onClose).toHaveBeenCalled();
    expect(calls).toEqual(['created', 'closed']);
  });
});

describe('CreateExerciseModal secondary muscles and visuals', () => {
  beforeEach(() => {
    createExercise.mockReset();
  });

  it('does not render any video URL button or input', () => {
    render(<CreateExerciseModal visible onClose={jest.fn()} />);

    expect(screen.queryByText('exercises.createExercise.videoURL')).toBeNull();
    expect(screen.queryByText('exercises.createExercise.videoURLSet')).toBeNull();
    expect(screen.queryByLabelText('exercises.createExercise.videoURL')).toBeNull();
    expect(screen.queryByPlaceholderText('https://youtube.com/...')).toBeNull();
  });

  it('passes selected secondary muscles to ExerciseService.createExercise', async () => {
    const saved = { id: 'fx-new', name: 'Dips' };
    createExercise.mockResolvedValue(saved);

    render(<CreateExerciseModal visible onClose={jest.fn()} />);

    fireEvent.change(screen.getByLabelText(nameLabel), { target: { value: 'Dips' } });
    fireEvent.click(screen.getByText('exercises.createExercise.selectPrimaryMuscle'));
    fireEvent.click(screen.getByText('exercises.createExercise.muscleGroups.primary.chest'));
    fireEvent.click(screen.getByText('exercises.createExercise.muscleGroups.secondary.triceps'));
    fireEvent.click(screen.getByText('exercises.createExercise.muscleGroups.secondary.abs'));

    await act(async () => {
      fireEvent.click(screen.getByText('exercises.createExercise.createButton'));
    });

    expect(createExercise).toHaveBeenCalledWith(
      'Dips',
      '',
      'chest',
      'other',
      'compound',
      1.0,
      undefined,
      'user',
      ['triceps', 'abs']
    );
  });
});

describe('CreateExerciseModal draft', () => {
  beforeEach(() => {
    createExercise.mockReset();
  });

  const openForm = async (initialName?: string) => {
    const onClose = jest.fn();
    const view = render(
      <CreateExerciseModal visible onClose={onClose} initialName={initialName} />
    );
    await act(async () => {});

    return { ...view, onClose };
  };

  const pickChest = () => {
    fireEvent.click(screen.getByText('exercises.createExercise.selectPrimaryMuscle'));
    fireEvent.click(screen.getByText('exercises.createExercise.muscleGroups.primary.chest'));
  };

  it('closes without asking and refills the form next time', async () => {
    const first = await openForm();
    fireEvent.change(screen.getByLabelText(nameLabel), { target: { value: 'Row' } });
    pickChest();
    fireEvent.click(screen.getByText('modal-close'));

    expect(first.onClose).toHaveBeenCalledTimes(1);
    first.unmount();
    await openForm();

    expect(nameValue()).toBe('');
    await act(async () => {
      fireEvent.click(screen.getByText('common.draft.resume'));
    });
    expect(nameValue()).toBe('Row');
    expect(screen.getByText('exercises.createExercise.muscleGroups.primary.chest')).toBeTruthy();
    expect(screen.getByText('common.draft.restored')).toBeTruthy();
  });

  it('empties the form and forgets the draft on start over', async () => {
    const first = await openForm();
    fireEvent.change(screen.getByLabelText(nameLabel), { target: { value: 'Row' } });
    first.unmount();
    await openForm();
    await act(async () => {
      fireEvent.click(screen.getByText('common.draft.resume'));
    });

    await act(async () => {
      fireEvent.click(screen.getByText('common.draft.startOver'));
    });

    expect(nameValue()).toBe('');
    expect(screen.queryByText('common.draft.restored')).toBeNull();
    expect(mockDrafts.has('exercise')).toBe(false);
  });

  it('does not restore into a form opened with a searched name', async () => {
    const first = await openForm();
    fireEvent.change(screen.getByLabelText(nameLabel), { target: { value: 'Row' } });
    first.unmount();

    await openForm('Cable Crunch');

    expect(nameValue()).toBe('Cable Crunch');
    expect(screen.queryByText('common.draft.restored')).toBeNull();
    expect(mockDrafts.has('exercise')).toBe(true);
  });

  it('leaves the unfinished draft alone and asks before closing a searched name', async () => {
    const stored = { name: 'Unfinished' };
    mockDrafts.set('exercise', stored);
    const view = await openForm('Cable Crunch');

    pickChest();
    fireEvent.click(screen.getByText('modal-close'));
    expect(view.onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('confirm-discard'));
    expect(view.onClose).toHaveBeenCalledTimes(1);
    view.unmount();
    await act(async () => {});

    expect(mockDrafts.get('exercise')).toEqual(stored);
  });

  it('forgets the draft once the exercise is created', async () => {
    createExercise.mockResolvedValue({ id: 'fx-new', name: 'Row' });
    await openForm();
    fireEvent.change(screen.getByLabelText(nameLabel), { target: { value: 'Row' } });
    pickChest();

    await act(async () => {
      fireEvent.click(screen.getByText('exercises.createExercise.createButton'));
    });

    expect(mockDrafts.has('exercise')).toBe(false);
  });
});
