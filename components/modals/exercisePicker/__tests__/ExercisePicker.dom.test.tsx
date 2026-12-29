import { act, fireEvent, render, screen } from '@testing-library/react';

import { ExercisePickerCreate } from '@/components/modals/exercisePicker/ExercisePickerCreate';
import { ExercisePickerList } from '@/components/modals/exercisePicker/ExercisePickerList';
import { useExercisePicker } from '@/components/modals/exercisePicker/useExercisePicker';

const mockUseExercises = jest.fn();

const plank = {
  id: 'fx-plank',
  name: 'Plank',
  muscleGroup: 'core',
  equipmentType: 'bodyweight',
  mechanicType: 'isolation',
  imageUrl: undefined,
};
const bench = {
  id: 'fx-bench',
  name: 'Bench Press',
  muscleGroup: 'chest',
  equipmentType: 'barbell',
  mechanicType: 'compound',
  imageUrl: undefined,
};
const mockCreated = {
  id: 'new-1',
  name: 'Zercher Squat',
  muscleGroup: 'legs',
  equipmentType: 'barbell',
  mechanicType: 'compound',
  imageUrl: undefined,
};

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/database/database-instance', () => ({ database: {} }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, values?: Record<string, string>) =>
      values ? `${key}|${Object.values(values).join('|')}` : key,
  }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useExercises', () => ({
  useExercises: (options: unknown) => mockUseExercises(options),
}));
jest.mock('@/hooks/useExerciseRestrictions', () => ({
  useExerciseRestrictions: () => ({ active: [] }),
}));
jest.mock('platework/src/components/Button', () => ({ Button: () => null }));
jest.mock('platework/src/components/TextInput', () => ({
  TextInput: ({ value, onChangeText }: { value: string; onChangeText: (text: string) => void }) => (
    <input aria-label="search" value={value} onChange={(e) => onChangeText(e.target.value)} />
  ),
}));
jest.mock('react-native-keyboard-controller', () => ({
  KeyboardAwareScrollView: require('react-native').ScrollView,
}));
jest.mock('platework/src/components/OptionsSelector', () => ({
  OptionsSelectorItem: ({
    option,
    onSelect,
  }: {
    option: { id: string; label: string };
    onSelect: (id: string) => void;
  }) => (
    <button type="button" onClick={() => onSelect(option.id)}>
      {option.label}
    </button>
  ),
}));
jest.mock('platework/src/components/ScrollableChipRow', () => ({
  ScrollableChipRow: ({
    tabs,
    onTabChange,
  }: {
    tabs: { id: string; label: string }[];
    onTabChange: (id: string) => void;
  }) => (
    <div>
      {tabs.map((tab) => (
        <button key={tab.id} type="button" onClick={() => onTabChange(tab.id)}>
          {tab.label}
        </button>
      ))}
    </div>
  ),
}));
jest.mock('@/components/modals/CreateExerciseModal', () => ({
  __esModule: true,
  default: ({
    initialName,
    onClose,
    onCreated,
  }: {
    initialName?: string;
    onClose: () => void;
    onCreated: (exercise: unknown) => void;
  }) => (
    <div>
      <span>{`creating:${initialName}`}</span>
      <button
        type="button"
        onClick={() => {
          onCreated(mockCreated);
          onClose();
        }}
      >
        finish-create
      </button>
    </div>
  ),
}));

function listing(exercises: unknown[]) {
  return {
    exercises,
    isLoading: false,
    isLoadingMore: false,
    hasMore: false,
    loadMore: jest.fn(),
  };
}

function Harness({ onSelect }: { onSelect: (id: string) => void }) {
  const picker = useExercisePicker({ visible: true });

  return (
    <>
      <ExercisePickerList
        scroller={{ ref: { current: null }, className: 'flex-1', contentContainerStyle: {} }}
        picker={picker}
        onSelect={onSelect}
      />
      <ExercisePickerCreate picker={picker} onCreated={(exercise) => onSelect(exercise.id)} />
    </>
  );
}

describe('shared exercise picker', () => {
  beforeEach(() => {
    mockUseExercises.mockReset();
    mockUseExercises.mockReturnValue(listing([plank, bench]));
  });

  it('lists exercises whose muscle group has no tab under All', () => {
    render(<Harness onSelect={jest.fn()} />);

    expect(screen.getByText('Plank')).toBeTruthy();
    expect(screen.getByText('Bench Press')).toBeTruthy();
  });

  it("asks the list for the tab's muscle groups and shows what it returns", () => {
    mockUseExercises.mockImplementation(({ muscleGroups }: { muscleGroups?: string[] }) =>
      listing([plank, bench].filter((ex) => !muscleGroups || muscleGroups.includes(ex.muscleGroup)))
    );
    render(<Harness onSelect={jest.fn()} />);

    fireEvent.click(screen.getByText('workouts.addExercise.muscleGroups.chest'));
    expect(mockUseExercises).toHaveBeenLastCalledWith(
      expect.objectContaining({ muscleGroups: ['chest'] })
    );
    expect(screen.queryByText('Plank')).toBeNull();
    expect(screen.getByText('Bench Press')).toBeTruthy();

    fireEvent.click(screen.getByText('workouts.addExercise.muscleGroups.all'));
    expect(mockUseExercises).toHaveBeenLastCalledWith(
      expect.objectContaining({ muscleGroups: undefined })
    );
    expect(screen.getByText('Plank')).toBeTruthy();
  });

  it('searches with the trimmed text and keeps core exercises in the results', () => {
    render(<Harness onSelect={jest.fn()} />);

    fireEvent.change(screen.getByLabelText('search'), { target: { value: '  plank ' } });

    expect(mockUseExercises).toHaveBeenLastCalledWith(
      expect.objectContaining({ searchTerm: 'plank', visible: true })
    );
    expect(screen.getByText('Plank')).toBeTruthy();
  });

  it('selects the tapped exercise', () => {
    const onSelect = jest.fn();
    render(<Harness onSelect={onSelect} />);

    fireEvent.click(screen.getByText('Bench Press'));

    expect(onSelect).toHaveBeenCalledWith('fx-bench');
  });

  it('offers to create the searched name and selects what was created', () => {
    const onSelect = jest.fn();
    render(<Harness onSelect={onSelect} />);

    expect(screen.queryByText(/workouts.addExercise.createNamed/)).toBeNull();
    fireEvent.change(screen.getByLabelText('search'), { target: { value: ' Zercher Squat ' } });
    fireEvent.click(screen.getByRole('button', { name: /createNamed\|Zercher Squat/ }));

    expect(screen.getByText('creating:Zercher Squat')).toBeTruthy();

    act(() => {
      fireEvent.click(screen.getByText('finish-create'));
    });

    expect(onSelect).toHaveBeenCalledWith('new-1');
    expect(screen.queryByText(/creating:/)).toBeNull();
    expect(screen.getByText('Zercher Squat')).toBeTruthy();
  });

  it('does not offer to create a name that is already listed', () => {
    render(<Harness onSelect={jest.fn()} />);

    fireEvent.change(screen.getByLabelText('search'), { target: { value: 'plank' } });

    expect(screen.queryByRole('button', { name: /createNamed/ })).toBeNull();
  });

  it('says nothing was found for the search, with the create row beside it', () => {
    mockUseExercises.mockReturnValue(listing([]));
    render(<Harness onSelect={jest.fn()} />);

    fireEvent.change(screen.getByLabelText('search'), { target: { value: 'xyz' } });

    expect(screen.getByText('workouts.addExercise.noExercisesFound|xyz')).toBeTruthy();
    expect(screen.getByRole('button', { name: /createNamed\|xyz/ })).toBeTruthy();
  });

  describe('frequent tab', () => {
    beforeEach(() => {
      mockUseExercises.mockReset();
      mockUseExercises.mockReturnValue(listing([plank, bench]));
    });

    it('asks the list for the all-exercises mode by default', () => {
      render(<Harness onSelect={jest.fn()} />);

      expect(mockUseExercises).toHaveBeenLastCalledWith(
        expect.objectContaining({ mode: 'list', muscleGroups: undefined })
      );
    });

    it('asks for the frequent exercises and keeps the order the list returned', () => {
      mockUseExercises.mockReturnValue(listing([bench, plank]));
      render(<Harness onSelect={jest.fn()} />);

      fireEvent.click(screen.getByText('workouts.addExercise.muscleGroups.frequent'));

      expect(mockUseExercises).toHaveBeenLastCalledWith(
        expect.objectContaining({ mode: 'frequent', muscleGroups: undefined })
      );
      const benchButton = screen.getByRole('button', { name: 'Bench Press' });
      const plankButton = screen.getByRole('button', { name: 'Plank' });
      expect(
        benchButton.compareDocumentPosition(plankButton) & Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();
    });

    it('switches to a list search with the trimmed text and back to frequent when cleared', () => {
      render(<Harness onSelect={jest.fn()} />);

      fireEvent.click(screen.getByText('workouts.addExercise.muscleGroups.frequent'));
      fireEvent.change(screen.getByLabelText('search'), { target: { value: '  plank ' } });

      expect(mockUseExercises).toHaveBeenLastCalledWith(
        expect.objectContaining({ mode: 'list', searchTerm: 'plank', muscleGroups: undefined })
      );

      fireEvent.change(screen.getByLabelText('search'), { target: { value: '   ' } });

      expect(mockUseExercises).toHaveBeenLastCalledWith(
        expect.objectContaining({ mode: 'frequent', searchTerm: undefined })
      );
    });

    it('says no frequent exercises exist when the frequent list is empty', () => {
      mockUseExercises.mockReturnValue(listing([]));
      render(<Harness onSelect={jest.fn()} />);

      fireEvent.click(screen.getByText('workouts.addExercise.muscleGroups.frequent'));

      expect(screen.getByText('workouts.addExercise.noFrequentExercises')).toBeTruthy();
    });

    it('says nothing was found, not that no frequent exercises exist, for an empty search', () => {
      mockUseExercises.mockReturnValue(listing([]));
      render(<Harness onSelect={jest.fn()} />);

      fireEvent.click(screen.getByText('workouts.addExercise.muscleGroups.frequent'));
      fireEvent.change(screen.getByLabelText('search'), { target: { value: 'xyz' } });

      expect(screen.getByText(/^workouts\.addExercise\.noExercisesFound/)).toBeTruthy();
      expect(screen.queryByText('workouts.addExercise.noFrequentExercises')).toBeNull();
    });

    it('moves from Frequent to a muscle tab as a list filtered by its groups', () => {
      render(<Harness onSelect={jest.fn()} />);

      fireEvent.click(screen.getByText('workouts.addExercise.muscleGroups.frequent'));
      fireEvent.click(screen.getByText('workouts.addExercise.muscleGroups.chest'));

      expect(mockUseExercises).toHaveBeenLastCalledWith(
        expect.objectContaining({ mode: 'list', muscleGroups: ['chest'] })
      );
    });
  });
});
