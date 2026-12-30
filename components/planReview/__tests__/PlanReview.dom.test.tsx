import { fireEvent, render, screen } from '@testing-library/react';

import { PlanReview } from '@/components/planReview/PlanReview';
import { applyReviewEdit, type ReviewEdit, type ReviewWorkout } from '@/utils/planReview/model';

type ReviewChange = (edit: ReviewEdit) => void;

jest.mock('lucide-react-native', () => ({ ChevronRight: () => null, Dumbbell: () => null }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, values?: Record<string, string>) => {
      if (key === 'common.joinDot') {
        return `${values?.first} · ${values?.second}`;
      }

      return key === 'workouts.planReview.suggestedWeight' ? `${values?.weight} suggested` : key;
    },
  }),
}));
jest.mock('@/lang/lang', () => ({
  __esModule: true,
  AVAILABLE_LANGUAGES: ['en-US'],
  default: {
    t: (key: string) => key,
    getFixedT:
      () =>
      (_key: string, { min, max }: { min: string; max: string }) =>
        `Target ${min}–${max} reps`,
  },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    formatInteger: (value: number) => String(value),
    formatDecimal: (value: number) => String(value),
  }),
}));
jest.mock('@/hooks/useExerciseUserSettings', () => ({
  useExerciseUserSettings: () => ({ unitsFor: () => 'metric' }),
}));
jest.mock('@/database/database-instance', () => ({ database: { get: jest.fn() } }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/components/planReview/PlanReviewAddModal', () => ({
  PlanReviewAddModal: ({ onClose }: { onClose: () => void }) => (
    <button onClick={onClose}>close picker</button>
  ),
}));
jest.mock('platework/src/components/ListAddButton', () => ({
  ListAddButton: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('@/components/modals/EditTemplateExerciseModal', () => ({
  EditTemplateExerciseModal: ({
    exerciseName,
    onRemove,
  }: {
    exerciseName: string;
    onRemove: () => void;
  }) => (
    <div>
      <span>editing {exerciseName}</span>
      <button onClick={onRemove}>remove</button>
    </div>
  ),
}));

const workouts: ReviewWorkout[] = [
  {
    id: 'push',
    name: 'Push day',
    exercises: [
      {
        id: 'row-bench',
        exerciseId: 'bench',
        name: 'Bench Press',
        isBodyweight: false,
        sets: [{ reps: 8, weight: 60 }],
      },
      {
        id: 'row-dip',
        exerciseId: 'dip',
        name: 'Dip',
        isBodyweight: true,
        sets: [{ reps: 10, weight: 0 }],
      },
    ],
  },
];

const appliedTo = (change: Parameters<ReviewChange>[0], reviewed = workouts) =>
  applyReviewEdit(reviewed, change);

describe('PlanReview', () => {
  it('opens the tapped exercise and removes it by position', () => {
    const onChange = jest.fn();
    render(<PlanReview workouts={workouts} onChange={onChange} />);

    expect(screen.getByText('workouts.planReview.tapHint')).toBeTruthy();
    fireEvent.click(screen.getByText('Dip'));
    expect(screen.getByText('editing Dip')).toBeTruthy();
    fireEvent.click(screen.getByText('remove'));

    expect(onChange).toHaveBeenCalledTimes(1);
    const remaining = appliedTo(onChange.mock.calls[0][0]);
    expect(remaining[0].exercises.map((exercise) => exercise.id)).toEqual(['row-bench']);
    expect(screen.queryByText('editing Dip')).toBeNull();
  });

  it('cannot be edited once read only', () => {
    render(<PlanReview readOnly workouts={workouts} onChange={jest.fn()} />);

    expect(screen.queryByText('workouts.planReview.tapHint')).toBeNull();
    fireEvent.click(screen.getByText('Dip'));
    expect(screen.queryByText('editing Dip')).toBeNull();
  });

  it('offers to rebuild an empty plan without an exercise editing hint', () => {
    render(<PlanReview workouts={[]} onChange={jest.fn()} />);

    expect(screen.queryByText('workouts.planReview.tapHint')).toBeNull();
    expect(screen.getByText('workouts.planReview.emptyTitle')).toBeTruthy();
    fireEvent.click(screen.getByText('workouts.planReview.addWorkout'));
    expect(screen.getByText('close picker')).toBeTruthy();
  });

  it('offers an exercise picker on each workout', () => {
    render(<PlanReview workouts={workouts} onChange={jest.fn()} />);

    fireEvent.click(screen.getByText('workouts.planReview.addExercise'));
    expect(screen.getByText('close picker')).toBeTruthy();
  });

  it('shows zero sets for an imported exercise without set rows', () => {
    const emptySets = [{ ...workouts[0], exercises: [{ ...workouts[0].exercises[0], sets: [] }] }];
    render(<PlanReview workouts={emptySets} onChange={jest.fn()} />);

    expect(screen.getByText('workouts.planReview.setCount')).toBeTruthy();
  });

  it.each([
    ['the suggestion', 60, true],
    ['a changed weight', 55, false],
    ['a weight from the file', undefined, false],
  ])('marks a suggested weight only while it is %s', (_name, suggestedWeightKg, isMarked) => {
    const bench = { ...workouts[0].exercises[0], suggestedWeightKg };
    render(
      <PlanReview
        workouts={[{ ...workouts[0], exercises: [bench] }]}
        onChange={jest.fn()}
        markSuggestedWeights
      />
    );

    expect(screen.getByText(/ kg/).textContent?.endsWith('suggested')).toBe(isMarked);
  });

  it('never says suggested unless the review is told to mark suggested weights', () => {
    const bench = { ...workouts[0].exercises[0], suggestedWeightKg: 60 };
    render(<PlanReview workouts={[{ ...workouts[0], exercises: [bench] }]} onChange={jest.fn()} />);

    expect(screen.getByText(/ kg/).textContent?.endsWith('suggested')).toBe(false);
  });

  it('uses rep-range notes when formatting exercise figures', () => {
    const ranged = [
      {
        ...workouts[0],
        exercises: [
          {
            ...workouts[0].exercises[1],
            notes: 'Target 8–10 reps • Pause',
          },
        ],
      },
    ];
    render(<PlanReview workouts={ranged} onChange={jest.fn()} />);

    expect(screen.getByText('workouts.externalPlan.review.setsRepsRange')).toBeTruthy();
  });
});
