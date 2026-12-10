import { fetchMapByIds } from '@/database/queryByIds';
import { WorkoutExportService } from '@/database/services/WorkoutExportService';
import { WorkoutPlanService } from '@/database/services/WorkoutPlanService';
import { WorkoutTemplateService } from '@/database/services/WorkoutTemplateService';
import { parseWorkoutPlanText } from '@/utils/aiWorkoutPlan/parse';

jest.mock('@/database/queryByIds', () => ({ fetchMapByIds: jest.fn() }));
jest.mock('@/database/services/WorkoutPlanService', () => ({
  WorkoutPlanService: { getPlanSnapshot: jest.fn() },
}));
jest.mock('@/database/services/WorkoutTemplateService', () => ({
  WorkoutTemplateService: { getTemplateWithDetails: jest.fn(), getShareMessage: jest.fn() },
}));
jest.mock('@/lang/lang', () => ({ __esModule: true, default: { t: (key: string) => key } }));

const details = (
  id: string,
  exerciseId: string,
  { weight = 0, schedule = [] as string[], deleted = false } = {}
) => ({
  template: { id, name: `Workout ${id}`, deletedAt: deleted ? 1 : undefined },
  templateExercises: [{ id: `${id}-block`, exerciseId }],
  sets: [{ templateExerciseId: `${id}-block`, targetReps: 8, targetWeight: weight }],
  schedule: schedule.map((dayOfWeek) => ({ dayOfWeek })),
});

const TEMPLATES: Record<string, ReturnType<typeof details>> = {
  a: details('a', 'fx-Barbell_Squat', { weight: 100, schedule: ['Wednesday'] }),
  b: details('b', 'own-1'),
  gone: details('gone', 'fx-Leg_Press', { deleted: true }),
};

const NAMES = new Map([
  ['fx-Barbell_Squat', { name: 'Barbell Squat' }],
  ['own-1', { name: 'Sled push' }],
]);

beforeEach(() => {
  jest
    .mocked(WorkoutTemplateService.getTemplateWithDetails)
    .mockImplementation(async (id) => TEMPLATES[id] as never);
  jest.mocked(WorkoutTemplateService.getShareMessage).mockResolvedValue('the message');
  jest.mocked(fetchMapByIds).mockResolvedValue(NAMES as never);
});

describe('WorkoutExportService', () => {
  it('exports one workout with its standalone days and says weights stay behind', async () => {
    const built = await WorkoutExportService.build({ kind: 'workout', id: 'a' });
    const parsed = parseWorkoutPlanText(built.file?.json ?? '');

    expect(built).toMatchObject({ message: 'the message', hasLink: true });
    expect(built.file).toMatchObject({ losses: ['weights'], skippedExercises: 0 });
    expect(parsed).toMatchObject({
      ok: true,
      plan: { title: 'Workout a', weekDays: [2] },
    });
  });

  it('has a file but no link for a workout made only of the person’s own exercises', async () => {
    const built = await WorkoutExportService.build({ kind: 'workout', id: 'b' });

    expect(built.hasLink).toBe(false);
    expect(built.file?.ownExercises).toBe(1);
    expect(built.file?.json).toContain('"exerciseSlug": "Sled push"');
  });

  it('exports a whole weekly plan, skipping a deleted workout', async () => {
    jest.mocked(WorkoutPlanService.getPlanSnapshot).mockResolvedValue({
      plan: { name: 'Split', cycleType: 'weekly', difficulty: 'advanced' },
      memberships: [
        { templateId: 'a', weekDays: [0] },
        { templateId: 'gone', weekDays: [1] },
        { templateId: 'b', weekDays: [3] },
      ],
    } as never);

    const built = await WorkoutExportService.build({ kind: 'plan', id: 'plan-1' });
    const parsed = parseWorkoutPlanText(built.file?.json ?? '');

    expect(parsed).toMatchObject({
      ok: true,
      plan: { title: 'Split', difficulty: 'advanced', weekDays: [0, 3] },
    });
    expect(parsed.ok && parsed.plan.workouts.map((workout) => workout.name)).toEqual([
      'Workout a',
      'Workout b',
    ]);
    expect(built.hasLink).toBe(true);
    expect(built.message).toContain('Split');
    expect(built.message).toContain('• Sled push');
    expect(built.message).toContain('https://musclog.app/open#workout=');
  });

  it('ignores the weekdays of a rotating plan', async () => {
    jest.mocked(WorkoutPlanService.getPlanSnapshot).mockResolvedValue({
      plan: { name: 'Rotation', cycleType: 'rotating' },
      memberships: [{ templateId: 'a', weekDays: [0] }],
    } as never);

    const built = await WorkoutExportService.build({ kind: 'plan', id: 'plan-2' });

    expect(built.file?.json).not.toContain('weekdays');
    expect(built.file?.losses).toEqual(['weights']);
  });

  it('fails for a plan that is gone', async () => {
    jest.mocked(WorkoutPlanService.getPlanSnapshot).mockResolvedValue(null);

    await expect(WorkoutExportService.build({ kind: 'plan', id: 'none' })).rejects.toThrow(
      'Workout plan not found'
    );
  });
});
