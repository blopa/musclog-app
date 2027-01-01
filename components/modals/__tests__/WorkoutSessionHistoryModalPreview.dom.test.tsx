/**
 * @jest-environment jsdom
 */

import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import {
  type WorkoutHistoryModalProps,
  WorkoutSessionHistoryModal,
} from '@/components/modals/WorkoutSessionHistoryModal';
import { WorkoutProgressionService } from '@/database/services/WorkoutProgressionService';
import { useTemplateHasSessions } from '@/hooks/useTemplateHasSessions';

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ units: 'metric' }) }));
jest.mock('@/hooks/useExerciseUserSettings', () => ({
  useExerciseUserSettings: () => ({ unitsFor: () => 'metric' }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    locale: 'en-US',
    formatInteger: (n: number) => `int:${n}`,
    formatNumber: (n: number) => String(n),
  }),
}));
jest.mock('@/hooks/useNativeShareText', () => ({
  useNativeShareText: () => ({ shareText: jest.fn() }),
}));
jest.mock('@/hooks/useSessionTotalTime', () => ({
  useSessionTotalTime: () => ({ hours: 0, minutes: 0, seconds: 0 }),
}));
jest.mock('@/hooks/useTemplateHasSessions', () => ({ useTemplateHasSessions: jest.fn() }));
jest.mock('@/utils/snackbarService', () => ({ showSnackbar: jest.fn() }));
jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { getUserBodyWeightKgForVolume: () => Promise.resolve(80) },
}));
jest.mock('@/database/services/WorkoutProgressionService', () => ({
  WorkoutProgressionService: { projectTemplate: jest.fn() },
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    visible,
    headerRight,
    children,
  }: {
    visible: boolean;
    headerRight: React.ReactNode;
    children: React.ReactNode;
  }) =>
    visible ? (
      <div>
        {headerRight}
        {children}
      </div>
    ) : null,
}));
jest.mock('platework/src/components/IconButton', () => ({
  IconButton: ({
    accessibilityLabel,
    accessibilityHint,
  }: {
    accessibilityLabel: string;
    accessibilityHint?: string;
  }) => <button aria-label={accessibilityLabel} data-hint={accessibilityHint} />,
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress?: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('@/components/workout/WorkoutRecommendationList', () => ({
  WorkoutRecommendationList: ({
    recommendations,
  }: {
    recommendations: { templateExerciseId: string; exercise: { name: string } }[];
  }) => (
    <div>
      {recommendations.map((row) => (
        <p key={row.templateExerciseId}>{`recommended:${row.exercise.name}`}</p>
      ))}
    </div>
  ),
}));
jest.mock('@/components/WorkoutHistoryExerciseItem', () => ({
  ExerciseItem: ({
    exercise,
  }: {
    exercise: { name: string; sets: { reps: number; weight: number }[] };
  }) => (
    <p>{`planned:${exercise.name}:${exercise.sets.map((s) => `${s.weight}x${s.reps}`).join(',')}`}</p>
  ),
}));

const projectTemplate = WorkoutProgressionService.projectTemplate as jest.Mock;
const templateHasSessions = useTemplateHasSessions as jest.Mock;

const template = { id: 'tpl-a', name: 'Workout A', description: 'Push day' };
const exercises = [
  { id: 'ex-bench', name: 'Bench Press', equipmentType: 'barbell', loadMultiplier: 1 },
  { id: 'ex-row', name: 'Barbell Row', equipmentType: 'barbell', loadMultiplier: 1 },
];
const templateSets = [
  { id: 's1', exerciseId: 'ex-bench', setOrder: 1, targetWeight: 60, targetReps: 8 },
  { id: 's2', exerciseId: 'ex-bench', setOrder: 2, targetWeight: 60, targetReps: 8 },
  { id: 's3', exerciseId: 'ex-row', setOrder: 3, targetWeight: 50, targetReps: 10 },
];

function renderPreview(props: Partial<WorkoutHistoryModalProps> = {}) {
  render(
    <WorkoutSessionHistoryModal
      visible
      onClose={jest.fn()}
      isPreview
      workoutTemplate={template as never}
      templateSets={templateSets as never}
      templateExercises={[{ exerciseId: 'ex-bench' }, { exerciseId: 'ex-row' }]}
      exercises={exercises as never}
      {...props}
    />
  );
}

describe('WorkoutSessionHistoryModal preview', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows the planned exercises and sets when there is no projection (comeback ramp)', async () => {
    projectTemplate.mockResolvedValue([]);
    renderPreview();

    expect(await screen.findByText('planned:Bench Press:60x8,60x8')).toBeTruthy();
    expect(screen.getByText('planned:Barbell Row:50x10')).toBeTruthy();
  });

  it('shows the planned exercises when the projection fails', async () => {
    projectTemplate.mockRejectedValue(new Error('boom'));
    renderPreview();

    expect(await screen.findByText('planned:Bench Press:60x8,60x8')).toBeTruthy();
  });

  it('shows the recommendations instead of the plan when there are some', async () => {
    projectTemplate.mockResolvedValue([
      { templateExerciseId: 'te-1', exercise: { name: 'Bench Press' } },
    ]);
    renderPreview();

    expect(await screen.findByText('recommended:Bench Press')).toBeTruthy();
    await waitFor(() => expect(screen.queryByText(/^planned:/)).toBeNull());
  });
});

describe('WorkoutSessionHistoryModal template history', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    projectTemplate.mockResolvedValue([]);
    templateHasSessions.mockReturnValue(true);
  });

  afterEach(() => templateHasSessions.mockReset());

  it('opens the history it was given for this template and closes it again', async () => {
    renderPreview({
      renderTemplateHistory: ({ onClose, templateId, title }) => (
        <button onClick={onClose}>{`history:${templateId}:${title}`}</button>
      ),
    });

    expect(screen.queryByText(/^history:/)).toBeNull();
    fireEvent.click(await screen.findByText('workoutHistory.viewHistory'));
    fireEvent.click(screen.getByText('history:tpl-a:Workout A'));

    expect(screen.queryByText(/^history:/)).toBeNull();
  });

  it('offers no history button when it was given no history', async () => {
    renderPreview();

    expect(await screen.findByText('planned:Barbell Row:50x10')).toBeTruthy();
    expect(screen.queryByText('workoutHistory.viewHistory')).toBeNull();
  });
});

describe('WorkoutSessionHistoryModal summary', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    projectTemplate.mockResolvedValue([]);
  });

  it('formats the number of performed sets', async () => {
    render(
      <WorkoutSessionHistoryModal
        visible
        onClose={jest.fn()}
        workoutLog={{ workoutName: 'Workout A' } as never}
        sets={
          [
            { id: 's1', exerciseId: 'ex-bench', setOrder: 1, completionStatus: 'performed' },
            { id: 's2', exerciseId: 'ex-bench', setOrder: 2, completionStatus: 'performed' },
          ] as never
        }
        exercises={exercises as never}
      />
    );

    expect(await screen.findByText('int:2 workoutHistory.setsDone')).toBeTruthy();
  });

  it('says what the share button does', async () => {
    render(
      <WorkoutSessionHistoryModal
        visible
        onClose={jest.fn()}
        workoutLog={{ workoutName: 'Workout A' } as never}
        sets={[]}
        exercises={[]}
      />
    );

    const share = await screen.findByLabelText('workoutHistory.share');

    expect(share.getAttribute('data-hint')).toBe('workoutHistory.shareDescription');
  });

  it('trims the template description', async () => {
    render(
      <WorkoutSessionHistoryModal
        visible
        onClose={jest.fn()}
        isPreview
        workoutTemplate={{ ...template, description: '  Push day  ' } as never}
        templateSets={[]}
        exercises={[]}
      />
    );

    expect((await screen.findByText('Push day')).textContent).toBe('Push day');
  });
});
