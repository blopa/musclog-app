import '@/database/services/__tests__/cycleTestSetup';

import { database } from '@/database/database-instance';
import Exercise from '@/database/models/Exercise';
import WorkoutLog from '@/database/models/WorkoutLog';
import WorkoutLogExercise from '@/database/models/WorkoutLogExercise';
import WorkoutLogSet from '@/database/models/WorkoutLogSet';
import WorkoutTemplate from '@/database/models/WorkoutTemplate';
import WorkoutTemplateExercise from '@/database/models/WorkoutTemplateExercise';
import WorkoutTemplateSet from '@/database/models/WorkoutTemplateSet';
import { ExerciseService } from '@/database/services/ExerciseService';

const NOW = new Date(2026, 10, 20, 12, 0).getTime();

async function createExercise(name: string): Promise<Exercise> {
  return database.write(() =>
    database.get<Exercise>('exercises').create((record) => {
      record.name = name;
      record.description = '';
      record.muscleGroup = 'chest';
      record.equipmentType = 'barbell';
      record.mechanicType = 'compound';
      record.source = 'user';
      record.loadMultiplier = 1;
      record.createdAt = NOW;
      record.updatedAt = NOW;
    })
  );
}

async function createTemplateWithExercises(exercises: Exercise[]): Promise<{
  template: WorkoutTemplate;
  templateExercises: WorkoutTemplateExercise[];
  templateSets: WorkoutTemplateSet[];
}> {
  return database.write(async () => {
    const template = await database.get<WorkoutTemplate>('workout_templates').create((record) => {
      record.name = 'Push Day';
      record.isArchived = false;
      record.createdAt = NOW;
      record.updatedAt = NOW;
    });

    const templateExercises: WorkoutTemplateExercise[] = [];
    const templateSets: WorkoutTemplateSet[] = [];
    for (const [index, exercise] of exercises.entries()) {
      const te = await database
        .get<WorkoutTemplateExercise>('workout_template_exercises')
        .create((record) => {
          record.templateId = template.id;
          record.exerciseId = exercise.id;
          record.exerciseOrder = index;
          record.createdAt = NOW;
          record.updatedAt = NOW;
        });
      templateExercises.push(te);

      const ts = await database
        .get<WorkoutTemplateSet>('workout_template_sets')
        .create((record) => {
          record.templateExerciseId = te.id;
          record.targetReps = 10;
          record.targetWeight = 60;
          record.restTimeAfter = 60;
          record.setOrder = 0;
          record.setType = 'normal';
          record.createdAt = NOW;
          record.updatedAt = NOW;
        });
      templateSets.push(ts);
    }

    return { template, templateExercises, templateSets };
  });
}

describe('Exercise deletion and template startWorkout cascade', () => {
  it('soft-deletes live workout_template_exercises and workout_template_sets when deleting an exercise', async () => {
    const deletedEx = await createExercise('Deleted Curl');
    const keptEx = await createExercise('Kept Press');
    const { template, templateExercises, templateSets } = await createTemplateWithExercises([
      deletedEx,
      keptEx,
    ]);

    await ExerciseService.deleteExercise(deletedEx.id);

    const refreshedDeletedTe = await database
      .get<WorkoutTemplateExercise>('workout_template_exercises')
      .find(templateExercises[0].id);
    const refreshedKeptTe = await database
      .get<WorkoutTemplateExercise>('workout_template_exercises')
      .find(templateExercises[1].id);
    const refreshedDeletedTs = await database
      .get<WorkoutTemplateSet>('workout_template_sets')
      .find(templateSets[0].id);
    const refreshedKeptTs = await database
      .get<WorkoutTemplateSet>('workout_template_sets')
      .find(templateSets[1].id);

    expect(refreshedDeletedTe.deletedAt).toEqual(expect.any(Number));
    expect(refreshedDeletedTs.deletedAt).toEqual(expect.any(Number));
    expect(refreshedKeptTe.deletedAt).toBeFalsy();
    expect(refreshedKeptTs.deletedAt).toBeFalsy();

    const log = await template.startWorkout();
    const logExercises = await log.logExercises.fetch();
    expect(logExercises.map((le) => le.exerciseId)).toEqual([keptEx.id]);
  });

  it('keeps template exercises and sets intact if exercise deletion is rejected by completed workout check', async () => {
    const ex = await createExercise('Logged Lift');
    const { templateExercises, templateSets } = await createTemplateWithExercises([ex]);

    await database.write(async () => {
      const log = await database.get<WorkoutLog>('workout_logs').create((record) => {
        record.templateId = '';
        record.workoutName = 'Past Session';
        record.startedAt = NOW;
        record.completedAt = NOW + 1000;
        record.exhaustionLevel = 5;
        record.workoutScore = 5;
        record.createdAt = NOW;
        record.updatedAt = NOW;
      });
      await database.get<WorkoutLogExercise>('workout_log_exercises').create((record) => {
        record.workoutLogId = log.id;
        record.exerciseId = ex.id;
        record.exerciseOrder = 0;
        record.createdAt = NOW;
        record.updatedAt = NOW;
      });
    });

    await expect(ExerciseService.deleteExercise(ex.id)).rejects.toThrow(
      'Cannot delete exercise that is referenced in completed workout logs'
    );

    const refreshedTe = await database
      .get<WorkoutTemplateExercise>('workout_template_exercises')
      .find(templateExercises[0].id);
    const refreshedTs = await database
      .get<WorkoutTemplateSet>('workout_template_sets')
      .find(templateSets[0].id);
    expect(refreshedTe.deletedAt).toBeFalsy();
    expect(refreshedTs.deletedAt).toBeFalsy();
  });

  it('skips template exercises whose exercise is soft-deleted or missing in WorkoutTemplate.startWorkout', async () => {
    const softDeletedEx = await createExercise('Orphaned Soft Deleted');
    const liveEx = await createExercise('Live Squat');
    const { template, templateExercises } = await createTemplateWithExercises([
      softDeletedEx,
      liveEx,
    ]);

    // Simulate a legacy/restored template holding a soft-deleted exercise row and a missing exercise id
    await database.write(async () => {
      await softDeletedEx.update((record) => {
        record.deletedAt = NOW;
        record.updatedAt = NOW;
      });
      const missingTe = await database
        .get<WorkoutTemplateExercise>('workout_template_exercises')
        .create((record) => {
          record.templateId = template.id;
          record.exerciseId = 'missing-exercise-id';
          record.exerciseOrder = 2;
          record.createdAt = NOW;
          record.updatedAt = NOW;
        });
      await database.get<WorkoutTemplateSet>('workout_template_sets').create((record) => {
        record.templateExerciseId = missingTe.id;
        record.targetReps = 8;
        record.targetWeight = 40;
        record.restTimeAfter = 60;
        record.setOrder = 0;
        record.setType = 'normal';
        record.createdAt = NOW;
        record.updatedAt = NOW;
      });
    });

    const log = await template.startWorkout();
    const logExercises = await log.logExercises.fetch();
    const logSets = await database.get<WorkoutLogSet>('workout_log_sets').query().fetch();

    expect(logExercises.map((le) => le.exerciseId)).toEqual([liveEx.id]);
    expect(logExercises.map((le) => le.templateExerciseId)).toEqual([templateExercises[1].id]);
    expect(logSets).toHaveLength(1);
    expect(logSets[0].logExerciseId).toBe(logExercises[0].id);
  });
});
