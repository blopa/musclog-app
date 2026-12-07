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
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    children,
    footer,
  }: {
    children?: React.ReactNode;
    footer?: React.ReactNode;
  }) => (
    <div>
      {children}
      {footer}
    </div>
  ),
}));
jest.mock('react-native-keyboard-controller', () => ({
  KeyboardAwareScrollView: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/BottomPopUpMenu', () => ({ BottomPopUpMenu: () => null }));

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
