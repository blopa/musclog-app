import { act, fireEvent, render, screen } from '@testing-library/react';

import CreateExerciseModal from '@/components/modals/CreateExerciseModal';
import { ExerciseService } from '@/database/services/ExerciseService';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/database/database-instance', () => ({ database: {} }));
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
jest.mock('@/utils/file', () => ({ saveExerciseImage: jest.fn() }));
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

describe('CreateExerciseModal discard guard', () => {
  beforeEach(() => {
    createExercise.mockReset();
  });

  it('closes at once when nothing was typed', () => {
    const onClose = jest.fn();
    render(<CreateExerciseModal visible onClose={onClose} />);

    fireEvent.click(screen.getByText('modal-close'));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('common.discardChanges.title')).toBeNull();
  });

  it('asks before closing once a field was changed', () => {
    const onClose = jest.fn();
    render(<CreateExerciseModal visible onClose={onClose} />);
    fireEvent.change(screen.getByLabelText(nameLabel), { target: { value: 'Row' } });

    fireEvent.click(screen.getByText('modal-close'));

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText('common.discardChanges.title')).toBeTruthy();
  });

  it('stays open when the user keeps editing', () => {
    const onClose = jest.fn();
    render(<CreateExerciseModal visible onClose={onClose} />);
    fireEvent.change(screen.getByLabelText(nameLabel), { target: { value: 'Row' } });
    fireEvent.click(screen.getByText('modal-close'));

    fireEvent.click(screen.getByText('common.discardChanges.keepEditing'));

    expect(onClose).not.toHaveBeenCalled();
  });

  it('closes when the user confirms the discard', () => {
    const onClose = jest.fn();
    render(<CreateExerciseModal visible onClose={onClose} />);
    fireEvent.change(screen.getByLabelText(nameLabel), { target: { value: 'Row' } });
    fireEvent.click(screen.getByText('modal-close'));

    fireEvent.click(screen.getByText('common.discardChanges.discard'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not treat a name pre-filled from initialName as a change', () => {
    const onClose = jest.fn();
    render(<CreateExerciseModal visible initialName="Cable Crunch" onClose={onClose} />);

    fireEvent.click(screen.getByText('modal-close'));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('common.discardChanges.title')).toBeNull();
  });
});
