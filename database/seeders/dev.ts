import { Q } from '@nozbe/watermelondb';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { subDays } from 'date-fns';

import { ENCRYPTION_KEY, SEEDING_COMPLETE_KEY } from '@/constants/database';
import { getEnglishFoundationFoodText } from '@/data/foundationFoodCatalogue';
import { database } from '@/database/database-instance';
import { waitForBootMigrations, waitForDbReady } from '@/database/dbReady';
import { encryptNutritionLogSnapshot, encryptUserMetricFields } from '@/database/encryptionHelpers';
import ChatMessage from '@/database/models/ChatMessage';
import Exercise, {
  type EquipmentType,
  type MechanicType,
  type MuscleGroup,
} from '@/database/models/Exercise';
import Food from '@/database/models/Food';
import FoodFoodPortion from '@/database/models/FoodFoodPortion';
import Meal from '@/database/models/Meal';
import MenstrualCycle from '@/database/models/MenstrualCycle';
import Setting from '@/database/models/Setting';
import UserMetric from '@/database/models/UserMetric';
import WorkoutLog from '@/database/models/WorkoutLog';
import WorkoutLogExercise from '@/database/models/WorkoutLogExercise';
import WorkoutLogSet from '@/database/models/WorkoutLogSet';
import WorkoutTemplate from '@/database/models/WorkoutTemplate';
import WorkoutTemplateExercise from '@/database/models/WorkoutTemplateExercise';
import WorkoutTemplateSet from '@/database/models/WorkoutTemplateSet';
import { seedLayoutAuditData } from '@/database/seeders/layoutAudit';
import { seedRecipeScreenshotData } from '@/database/seeders/recipeScreenshots';
import { AppExerciseCatalogueService } from '@/database/services/AppExerciseCatalogueService';
import { CycleTrackingService } from '@/database/services/CycleTrackingService';
import { ExerciseService } from '@/database/services/ExerciseService';
import { FoodPortionService } from '@/database/services/FoodPortionService';
import { MealService } from '@/database/services/MealService';
import { SettingsService } from '@/database/services/SettingsService';
import { UserService } from '@/database/services/UserService';
import { persistInstallTheme } from '@/services/installTheme';
import { consumedDateTimeOnDay, localDayStartMs, MS_PER_SOLAR_DAY } from '@/utils/calendarDate';
import { setOnboardingCompleted } from '@/utils/onboardingService';
import { getCurrentTimezone } from '@/utils/timezone';
import { calculateWorkoutVolume } from '@/utils/workoutCalculator';

const SEED_USER_BODY_WEIGHT_KG = 70;

async function seedExercisesIfEmpty(): Promise<boolean> {
  try {
    const existingExercises = await ExerciseService.getAllExercises();

    if (existingExercises.length > 0) {
      return false;
    }

    const report = await AppExerciseCatalogueService.sync();
    console.log(`Seeded exercises database: ${report.exercisesCreated} exercises created`);
    return true;
  } catch (error) {
    console.error('Error seeding exercises database:', error);
    throw error;
  }
}

async function seedWorkoutTemplatesAndHistory(shouldSeedWorkoutHistory = false): Promise<{
  templatesCreated: number;
  workoutsCreated: number;
}> {
  const now = Date.now();
  let templatesCreated = 0;
  let workoutsCreated = 0;

  try {
    const existingTemplates = await database
      .get<WorkoutTemplate>('workout_templates')
      .query()
      .fetch();
    const existingLogs = await database.get<WorkoutLog>('workout_logs').query().fetch();

    const templatesExist = existingTemplates.length > 0;
    const logsExist = existingLogs.length > 0;

    if (templatesExist && (logsExist || !shouldSeedWorkoutHistory)) {
      console.log(
        `Skipping workout seeding: ${existingTemplates.length} templates and ${existingLogs.length} workout logs already exist or history seeding disabled`
      );

      return { templatesCreated: 0, workoutsCreated: 0 };
    }

    await database.write(async () => {
      const exercises = await database.get<Exercise>('exercises').query().fetch();

      if (exercises.length === 0) {
        console.warn('No exercises found. Please seed exercises first.');
        return { templatesCreated: 0, workoutsCreated: 0 };
      }

      const findExercise = (name: string): Exercise | undefined => {
        return exercises.find((ex) => (ex.name ?? '').toLowerCase().includes(name.toLowerCase()));
      };

      const getOrCreateExercise = async (name: string, muscleGroup: string): Promise<Exercise> => {
        let exercise = findExercise(name);
        if (!exercise) {
          exercise = await database.get<Exercise>('exercises').create((ex) => {
            ex.name = name;
            ex.description = `Default ${name}`;
            ex.muscleGroup = muscleGroup as MuscleGroup;
            ex.equipmentType = 'dumbbell' as EquipmentType;
            ex.mechanicType = 'compound' as MechanicType;
            ex.source = 'app';
            ex.loadMultiplier = 1.0;
            ex.createdAt = now;
            ex.updatedAt = now;
          });
        }

        return exercise;
      };

      const benchPress = await getOrCreateExercise('Bench Press', 'Chest');
      const squat = await getOrCreateExercise('Squat', 'Legs');
      const deadlift = await getOrCreateExercise('Deadlift', 'Back');
      const overheadPress = await getOrCreateExercise('Overhead Press', 'Shoulders');
      const bicepCurl = await getOrCreateExercise('Bicep Curl', 'Arms');
      const tricepExtension = await getOrCreateExercise('Tricep Extension', 'Arms');
      const latPulldown = await getOrCreateExercise('Lat Pulldown', 'Back');
      const legPress = await getOrCreateExercise('Leg Press', 'Legs');

      let groupedTestTemplate: WorkoutTemplate | undefined = existingTemplates.find(
        (t) => t.name === 'Grouped Test Workout'
      );

      if (!groupedTestTemplate) {
        groupedTestTemplate = await database
          .get<WorkoutTemplate>('workout_templates')
          .create((t) => {
            t.name = 'Grouped Test Workout';
            t.description = 'A workout with two exercises grouped together';
            t.workoutInsightsType = 'algorithm';
            t.createdAt = now;
            t.updatedAt = now;
          });
        templatesCreated++;

        const groupId = 'seed-group-1';

        const benchExercise = await database
          .get<WorkoutTemplateExercise>('workout_template_exercises')
          .create((te) => {
            te.templateId = groupedTestTemplate!.id;
            te.exerciseId = benchPress.id;
            te.exerciseOrder = 1;
            te.groupId = groupId;
            te.createdAt = now;
            te.updatedAt = now;
          });

        await database.get<WorkoutTemplateSet>('workout_template_sets').create((ts) => {
          ts.templateExerciseId = benchExercise.id;
          ts.targetReps = 8;
          ts.targetWeight = 70;
          ts.restTimeAfter = 60;
          ts.setOrder = 1;
          ts.createdAt = now;
          ts.updatedAt = now;
        });

        const ohpExercise = await database
          .get<WorkoutTemplateExercise>('workout_template_exercises')
          .create((te) => {
            te.templateId = groupedTestTemplate!.id;
            te.exerciseId = overheadPress.id;
            te.exerciseOrder = 2;
            te.groupId = groupId;
            te.createdAt = now;
            te.updatedAt = now;
          });

        await database.get<WorkoutTemplateSet>('workout_template_sets').create((ts) => {
          ts.templateExerciseId = ohpExercise.id;
          ts.targetReps = 8;
          ts.targetWeight = 40;
          ts.restTimeAfter = 60;
          ts.setOrder = 2;
          ts.createdAt = now;
          ts.updatedAt = now;
        });

        const bicepExercise = await database
          .get<WorkoutTemplateExercise>('workout_template_exercises')
          .create((te) => {
            te.templateId = groupedTestTemplate!.id;
            te.exerciseId = bicepCurl.id;
            te.exerciseOrder = 3;
            te.createdAt = now;
            te.updatedAt = now;
          });

        await database.get<WorkoutTemplateSet>('workout_template_sets').create((ts) => {
          ts.templateExerciseId = bicepExercise.id;
          ts.targetReps = 10;
          ts.targetWeight = 15;
          ts.restTimeAfter = 45;
          ts.setOrder = 3;
          ts.createdAt = now;
          ts.updatedAt = now;
        });

        const tricepExercise = await database
          .get<WorkoutTemplateExercise>('workout_template_exercises')
          .create((te) => {
            te.templateId = groupedTestTemplate!.id;
            te.exerciseId = tricepExtension.id;
            te.exerciseOrder = 4;
            te.createdAt = now;
            te.updatedAt = now;
          });

        await database.get<WorkoutTemplateSet>('workout_template_sets').create((ts) => {
          ts.templateExerciseId = tricepExercise.id;
          ts.targetReps = 10;
          ts.targetWeight = 15;
          ts.restTimeAfter = 45;
          ts.setOrder = 4;
          ts.createdAt = now;
          ts.updatedAt = now;
        });
      }

      let upperBodyTemplate: WorkoutTemplate | undefined = existingTemplates.find(
        (t) => t.name === 'Upper Body Power'
      );
      let legDayTemplate: WorkoutTemplate | undefined = existingTemplates.find(
        (t) => t.name === 'Leg Day / Squats'
      );

      if (!upperBodyTemplate) {
        upperBodyTemplate = await database.get<WorkoutTemplate>('workout_templates').create((t) => {
          t.name = 'Upper Body Power';
          t.description = 'Upper body strength and power workout';
          t.workoutInsightsType = 'algorithm';
          t.createdAt = now;
          t.updatedAt = now;
        });
        templatesCreated++;

        const ubBenchExercise = await database
          .get<WorkoutTemplateExercise>('workout_template_exercises')
          .create((te) => {
            te.templateId = upperBodyTemplate!.id;
            te.exerciseId = benchPress.id;
            te.exerciseOrder = 1;
            te.createdAt = now;
            te.updatedAt = now;
          });

        await database.get<WorkoutTemplateSet>('workout_template_sets').create((ts) => {
          ts.templateExerciseId = ubBenchExercise.id;
          ts.targetReps = 8;
          ts.targetWeight = 80;
          ts.restTimeAfter = 60;
          ts.setOrder = 1;
          ts.createdAt = now;
          ts.updatedAt = now;
        });

        const ubOhpExercise = await database
          .get<WorkoutTemplateExercise>('workout_template_exercises')
          .create((te) => {
            te.templateId = upperBodyTemplate!.id;
            te.exerciseId = overheadPress.id;
            te.exerciseOrder = 2;
            te.createdAt = now;
            te.updatedAt = now;
          });
        await database.get<WorkoutTemplateSet>('workout_template_sets').create((ts) => {
          ts.templateExerciseId = ubOhpExercise.id;
          ts.targetReps = 10;
          ts.targetWeight = 50;
          ts.restTimeAfter = 60;
          ts.setOrder = 2;
          ts.createdAt = now;
          ts.updatedAt = now;
        });

        const ubLatExercise = await database
          .get<WorkoutTemplateExercise>('workout_template_exercises')
          .create((te) => {
            te.templateId = upperBodyTemplate!.id;
            te.exerciseId = latPulldown.id;
            te.exerciseOrder = 3;
            te.createdAt = now;
            te.updatedAt = now;
          });
        await database.get<WorkoutTemplateSet>('workout_template_sets').create((ts) => {
          ts.templateExerciseId = ubLatExercise.id;
          ts.targetReps = 10;
          ts.targetWeight = 70;
          ts.restTimeAfter = 60;
          ts.setOrder = 3;
          ts.createdAt = now;
          ts.updatedAt = now;
        });

        const ubBicepExercise = await database
          .get<WorkoutTemplateExercise>('workout_template_exercises')
          .create((te) => {
            te.templateId = upperBodyTemplate!.id;
            te.exerciseId = bicepCurl.id;
            te.exerciseOrder = 4;
            te.createdAt = now;
            te.updatedAt = now;
          });
        await database.get<WorkoutTemplateSet>('workout_template_sets').create((ts) => {
          ts.templateExerciseId = ubBicepExercise.id;
          ts.targetReps = 12;
          ts.targetWeight = 15;
          ts.restTimeAfter = 60;
          ts.setOrder = 4;
          ts.createdAt = now;
          ts.updatedAt = now;
        });
      }

      if (!legDayTemplate) {
        legDayTemplate = await database.get<WorkoutTemplate>('workout_templates').create((t) => {
          t.name = 'Leg Day / Squats';
          t.description = 'Lower body strength workout';
          t.workoutInsightsType = 'algorithm';
          t.createdAt = now;
          t.updatedAt = now;
        });
        templatesCreated++;

        const ldSquatExercise = await database
          .get<WorkoutTemplateExercise>('workout_template_exercises')
          .create((te) => {
            te.templateId = legDayTemplate!.id;
            te.exerciseId = squat.id;
            te.exerciseOrder = 1;
            te.createdAt = now;
            te.updatedAt = now;
          });
        await database.get<WorkoutTemplateSet>('workout_template_sets').create((ts) => {
          ts.templateExerciseId = ldSquatExercise.id;
          ts.targetReps = 8;
          ts.targetWeight = 120;
          ts.restTimeAfter = 60;
          ts.setOrder = 1;
          ts.createdAt = now;
          ts.updatedAt = now;
        });

        const ldLegPressExercise = await database
          .get<WorkoutTemplateExercise>('workout_template_exercises')
          .create((te) => {
            te.templateId = legDayTemplate!.id;
            te.exerciseId = legPress.id;
            te.exerciseOrder = 2;
            te.createdAt = now;
            te.updatedAt = now;
          });
        await database.get<WorkoutTemplateSet>('workout_template_sets').create((ts) => {
          ts.templateExerciseId = ldLegPressExercise.id;
          ts.targetReps = 12;
          ts.restTimeAfter = 60;
          ts.targetWeight = 180;
          ts.setOrder = 2;
          ts.createdAt = now;
          ts.updatedAt = now;
        });

        const ldDeadliftExercise = await database
          .get<WorkoutTemplateExercise>('workout_template_exercises')
          .create((te) => {
            te.templateId = legDayTemplate!.id;
            te.exerciseId = deadlift.id;
            te.exerciseOrder = 3;
            te.createdAt = now;
            te.updatedAt = now;
          });
        await database.get<WorkoutTemplateSet>('workout_template_sets').create((ts) => {
          ts.templateExerciseId = ldDeadliftExercise.id;
          ts.targetReps = 6;
          ts.targetWeight = 140;
          ts.restTimeAfter = 60;
          ts.setOrder = 3;
          ts.createdAt = now;
          ts.updatedAt = now;
        });
      }

      if (shouldSeedWorkoutHistory && !logsExist) {
        const createWorkoutLog = async (
          templateId: string,
          workoutName: string,
          startedAt: number,
          durationMinutes: number,
          exerciseSets: {
            exercise: Exercise;
            sets: { weight: number; reps: number }[];
            groupId?: string;
          }[],
          caloriesBurned?: number
        ): Promise<WorkoutLog> => {
          const completedAt = startedAt + durationMinutes * 60000;

          const workoutLog = await database.get<WorkoutLog>('workout_logs').create((log) => {
            log.templateId = templateId;
            log.workoutName = workoutName;
            log.startedAt = startedAt;
            log.completedAt = completedAt;
            log.totalVolume = 0;
            log.caloriesBurned = caloriesBurned;
            log.exhaustionLevel = undefined;
            log.workoutScore = undefined;
            log.createdAt = now;
            log.updatedAt = now;
          });

          const totalVolume = calculateWorkoutVolume(
            exerciseSets.map((ed) => ({
              exercise: { equipmentType: ed.exercise.equipmentType },
              sets: ed.sets.map((s) => ({ weight: s.weight, reps: s.reps, repsInReserve: 0 })),
            })),
            SEED_USER_BODY_WEIGHT_KG
          );

          let setOrder = 1;
          let exerciseOrder = 1;

          for (const exerciseData of exerciseSets) {
            const logExercise = await database
              .get<WorkoutLogExercise>('workout_log_exercises')
              .create((le) => {
                le.workoutLogId = workoutLog.id;
                le.exerciseId = exerciseData.exercise.id;
                le.exerciseOrder = exerciseOrder++;
                le.groupId = exerciseData.groupId;
                le.createdAt = now;
                le.updatedAt = now;
              });

            for (const set of exerciseData.sets) {
              await database.get<WorkoutLogSet>('workout_log_sets').create((logSet) => {
                logSet.logExerciseId = logExercise.id;
                logSet.reps = set.reps;
                logSet.weight = set.weight;
                logSet.restTimeAfter = 60;
                logSet.completionStatus = 'performed';
                logSet.difficultyLevel = 7;
                logSet.setType = 'normal';
                logSet.setOrder = setOrder;
                logSet.createdAt = now;
                logSet.updatedAt = now;
              });

              setOrder++;
            }
          }

          await workoutLog.update((log) => {
            log.totalVolume = totalVolume;
          });

          return workoutLog;
        };

        const daysAgo = (days: number): number => {
          const date = new Date();
          date.setDate(date.getDate() - days);
          date.setHours(18, 30, 0, 0);
          return date.getTime();
        };

        const dateInMonth = (
          year: number,
          month: number,
          day: number,
          hour: number = 18,
          minute: number = 30
        ): number => {
          const date = new Date(year, month, day, hour, minute, 0, 0);
          return date.getTime();
        };

        const today = new Date();
        const currentYear = today.getFullYear();
        const currentMonth = today.getMonth();

        const upperBodyWorkouts = [
          {
            startedAt: daysAgo(2),
            durationMinutes: 70,
            caloriesBurned: 520,
            exerciseSets: [
              {
                exercise: benchPress,
                groupId: 'upper-body-1',
                sets: [
                  { weight: 80, reps: 8 },
                  { weight: 80, reps: 8 },
                  { weight: 85, reps: 6 },
                ],
              },
              {
                exercise: overheadPress,
                groupId: 'upper-body-1',
                sets: [
                  { weight: 50, reps: 10 },
                  { weight: 52.5, reps: 8 },
                  { weight: 55, reps: 6 },
                ],
              },
              {
                exercise: latPulldown,
                groupId: undefined,
                sets: [
                  { weight: 70, reps: 10 },
                  { weight: 72.5, reps: 8 },
                ],
              },
              {
                exercise: bicepCurl,
                groupId: undefined,
                sets: [
                  { weight: 15, reps: 12 },
                  { weight: 17.5, reps: 10 },
                ],
              },
            ],
          },
          {
            startedAt: dateInMonth(currentYear, currentMonth - 1, 24, 18, 30),
            durationMinutes: 70,
            caloriesBurned: 500,
            exerciseSets: [
              {
                exercise: benchPress,
                groupId: 'upper-body-2',
                sets: [
                  { weight: 78, reps: 8 },
                  { weight: 80, reps: 7 },
                  { weight: 82, reps: 6 },
                ],
              },
              {
                exercise: overheadPress,
                groupId: 'upper-body-2',
                sets: [
                  { weight: 49, reps: 10 },
                  { weight: 51, reps: 8 },
                ],
              },
              {
                exercise: bicepCurl,
                groupId: undefined,
                sets: [
                  { weight: 14, reps: 12 },
                  { weight: 16, reps: 10 },
                ],
              },
            ],
          },
          {
            startedAt: dateInMonth(currentYear, currentMonth - 2, 26, 18, 0),
            durationMinutes: 65,
            caloriesBurned: 480,
            exerciseSets: [
              {
                exercise: benchPress,
                sets: [
                  { weight: 75, reps: 10 },
                  { weight: 78, reps: 8 },
                ],
              },
              {
                exercise: overheadPress,
                sets: [
                  { weight: 47, reps: 10 },
                  { weight: 49, reps: 8 },
                ],
              },
              {
                exercise: tricepExtension,
                sets: [
                  { weight: 18, reps: 12 },
                  { weight: 20, reps: 10 },
                ],
              },
            ],
          },
        ];

        const legDayWorkouts = [
          {
            startedAt: daysAgo(4),
            durationMinutes: 55,
            caloriesBurned: 410,
            exerciseSets: [
              {
                exercise: squat,
                sets: [
                  { weight: 120, reps: 8 },
                  { weight: 125, reps: 6 },
                  { weight: 130, reps: 5 },
                ],
              },
              {
                exercise: legPress,
                sets: [
                  { weight: 180, reps: 12 },
                  { weight: 200, reps: 10 },
                ],
              },
              {
                exercise: deadlift,
                sets: [
                  { weight: 140, reps: 6 },
                  { weight: 150, reps: 5 },
                ],
              },
            ],
          },
          {
            startedAt: dateInMonth(currentYear, currentMonth - 1, 20, 17, 45),
            durationMinutes: 55,
            caloriesBurned: 420,
            exerciseSets: [
              {
                exercise: squat,
                sets: [
                  { weight: 118, reps: 8 },
                  { weight: 122, reps: 7 },
                  { weight: 125, reps: 6 },
                ],
              },
              {
                exercise: legPress,
                sets: [
                  { weight: 175, reps: 12 },
                  { weight: 190, reps: 10 },
                ],
              },
            ],
          },
          {
            startedAt: dateInMonth(currentYear, currentMonth - 2, 15, 10, 0),
            durationMinutes: 50,
            caloriesBurned: 380,
            exerciseSets: [
              {
                exercise: squat,
                sets: [
                  { weight: 115, reps: 8 },
                  { weight: 120, reps: 7 },
                ],
              },
              {
                exercise: legPress,
                sets: [
                  { weight: 170, reps: 12 },
                  { weight: 180, reps: 10 },
                ],
              },
            ],
          },
        ];

        for (const workoutData of upperBodyWorkouts) {
          await createWorkoutLog(
            upperBodyTemplate!.id,
            'Upper Body Power',
            workoutData.startedAt,
            workoutData.durationMinutes,
            workoutData.exerciseSets,
            workoutData.caloriesBurned
          );
          workoutsCreated++;
        }

        for (const workoutData of legDayWorkouts) {
          await createWorkoutLog(
            legDayTemplate!.id,
            'Leg Day / Squats',
            workoutData.startedAt,
            workoutData.durationMinutes,
            workoutData.exerciseSets,
            workoutData.caloriesBurned
          );
          workoutsCreated++;
        }

        const pushDayLog = await database.get<WorkoutLog>('workout_logs').create((log) => {
          log.workoutName = 'Push Day';
          log.startedAt = daysAgo(7);
          log.completedAt = daysAgo(7) + 60 * 60000;
          log.totalVolume = 0;
          log.caloriesBurned = 450;
          log.exhaustionLevel = undefined;
          log.workoutScore = undefined;
          log.createdAt = now;
          log.updatedAt = now;
        });

        let setOrder = 1;
        let exerciseOrder = 1;
        const pushDaySets = [
          {
            exercise: benchPress,
            groupId: 'push-group-1',
            sets: [
              { weight: 75, reps: 10 },
              { weight: 80, reps: 8 },
              { weight: 82.5, reps: 6 },
            ],
          },
          {
            exercise: overheadPress,
            groupId: 'push-group-1',
            sets: [
              { weight: 48, reps: 10 },
              { weight: 50, reps: 8 },
            ],
          },
          {
            exercise: tricepExtension,
            groupId: undefined,
            sets: [
              { weight: 20, reps: 12 },
              { weight: 22.5, reps: 10 },
            ],
          },
        ];

        const totalVolume = calculateWorkoutVolume(
          pushDaySets.map((ed) => ({
            exercise: { equipmentType: ed.exercise.equipmentType },
            sets: ed.sets.map((s) => ({ weight: s.weight, reps: s.reps, repsInReserve: 0 })),
          })),
          SEED_USER_BODY_WEIGHT_KG
        );

        for (const exerciseData of pushDaySets) {
          const logExercise = await database
            .get<WorkoutLogExercise>('workout_log_exercises')
            .create((le) => {
              le.workoutLogId = pushDayLog.id;
              le.exerciseId = exerciseData.exercise.id;
              le.exerciseOrder = exerciseOrder++;
              le.groupId = exerciseData.groupId;
              le.createdAt = now;
              le.updatedAt = now;
            });

          for (const set of exerciseData.sets) {
            await database.get<WorkoutLogSet>('workout_log_sets').create((logSet) => {
              logSet.logExerciseId = logExercise.id;
              logSet.reps = set.reps;
              logSet.weight = set.weight;
              logSet.restTimeAfter = 60;
              logSet.completionStatus = 'performed';
              logSet.difficultyLevel = 7;
              logSet.setType = 'normal';
              logSet.setOrder = setOrder;
              logSet.createdAt = now;
              logSet.updatedAt = now;
            });
            setOrder++;
          }
        }

        await pushDayLog.update((log) => {
          log.totalVolume = totalVolume;
        });
        workoutsCreated++;
      }
    });

    console.log(
      `Seeded workout templates and history: ${templatesCreated} templates, ${workoutsCreated} workouts created`
    );
    return { templatesCreated, workoutsCreated };
  } catch (error) {
    console.error('Error seeding workout templates and history:', error);
    throw error;
  }
}

/**
 * Seeds workout history data with completed workouts across multiple months
 * Creates workout logs with different dates and associated workout log sets
 * @deprecated Use seedWorkoutTemplatesAndHistory instead
 */
async function seedWorkoutHistory(): Promise<{ created: number }> {
  const now = Date.now();
  let created = 0;

  try {
    const timezone = getCurrentTimezone();
    await database.write(async () => {
      const exercises = await database.get<Exercise>('exercises').query().fetch();

      if (exercises.length === 0) {
        console.warn('No exercises found. Please seed exercises first.');
        return { created: 0 };
      }

      const findExercise = (name: string): Exercise | undefined => {
        return exercises.find((ex) => (ex.name ?? '').toLowerCase().includes(name.toLowerCase()));
      };

      const getOrCreateExercise = async (name: string, muscleGroup: string): Promise<Exercise> => {
        let exercise = findExercise(name);
        if (!exercise) {
          exercise = await database.get<Exercise>('exercises').create((ex) => {
            ex.name = name;
            ex.description = `Default ${name}`;
            ex.muscleGroup = muscleGroup as MuscleGroup;
            ex.equipmentType = 'dumbbell' as EquipmentType;
            ex.mechanicType = 'compound' as MechanicType;
            ex.source = 'app';
            ex.loadMultiplier = 1.0;
            ex.createdAt = now;
            ex.updatedAt = now;
          });
        }

        return exercise;
      };

      const createWorkoutLog = async (
        workoutName: string,
        startedAt: number,
        durationMinutes: number,
        exerciseSets: {
          exercise: Exercise;
          sets: { weight: number; reps: number }[];
          groupId?: string;
        }[],
        caloriesBurned?: number
      ): Promise<WorkoutLog> => {
        const completedAt = startedAt + durationMinutes * 60000;

        const workoutLog = await database.get<WorkoutLog>('workout_logs').create((log) => {
          log.workoutName = workoutName;
          log.startedAt = startedAt;
          log.completedAt = completedAt;
          log.totalVolume = 0;
          log.caloriesBurned = caloriesBurned;
          log.exhaustionLevel = undefined;
          log.workoutScore = undefined;
          log.createdAt = now;
          log.updatedAt = now;
        });

        const totalVolume = calculateWorkoutVolume(
          exerciseSets.map((ed) => ({
            exercise: { equipmentType: ed.exercise.equipmentType },
            sets: ed.sets.map((s) => ({ weight: s.weight, reps: s.reps, repsInReserve: 0 })),
          })),
          SEED_USER_BODY_WEIGHT_KG
        );

        let setOrder = 1;
        let exerciseOrder = 1;

        for (const exerciseData of exerciseSets) {
          const logExercise = await database
            .get<WorkoutLogExercise>('workout_log_exercises')
            .create((le) => {
              le.workoutLogId = workoutLog.id;
              le.exerciseId = exerciseData.exercise.id;
              le.exerciseOrder = exerciseOrder++;
              le.groupId = exerciseData.groupId;
              le.createdAt = now;
              le.updatedAt = now;
            });

          for (const set of exerciseData.sets) {
            await database.get<WorkoutLogSet>('workout_log_sets').create((logSet) => {
              logSet.logExerciseId = logExercise.id;
              logSet.reps = set.reps;
              logSet.weight = set.weight;
              logSet.restTimeAfter = 60;
              logSet.completionStatus = 'performed';
              logSet.difficultyLevel = 7;
              logSet.setType = 'normal';
              logSet.setOrder = setOrder;
              logSet.createdAt = now;
              logSet.updatedAt = now;
            });

            setOrder++;
          }
        }

        await workoutLog.update((log) => {
          log.totalVolume = totalVolume;
        });

        return workoutLog;
      };

      const benchPress = await getOrCreateExercise('Bench Press', 'Chest');
      const squat = await getOrCreateExercise('Squat', 'Legs');
      const deadlift = await getOrCreateExercise('Deadlift', 'Back');
      const overheadPress = await getOrCreateExercise('Overhead Press', 'Shoulders');
      const bicepCurl = await getOrCreateExercise('Bicep Curl', 'Arms');
      const tricepExtension = await getOrCreateExercise('Tricep Extension', 'Arms');
      const latPulldown = await getOrCreateExercise('Lat Pulldown', 'Back');
      const legPress = await getOrCreateExercise('Leg Press', 'Legs');

      const today = new Date();
      const currentYear = today.getFullYear();
      const currentMonth = today.getMonth();

      const daysAgo = (days: number): number => {
        const date = new Date();
        date.setDate(date.getDate() - days);
        date.setHours(18, 30, 0, 0);
        return date.getTime();
      };

      const dateInMonth = (
        year: number,
        month: number,
        day: number,
        hour: number = 18,
        minute: number = 30
      ): number => {
        const date = new Date(year, month, day, hour, minute, 0, 0);
        return date.getTime();
      };

      const workouts: {
        name: string;
        startedAt: number;
        durationMinutes: number;
        exerciseSets: { exercise: Exercise; sets: { weight: number; reps: number }[] }[];
        caloriesBurned?: number;
      }[] = [
        {
          name: 'Upper Body Power',
          startedAt: daysAgo(2),
          durationMinutes: 70,
          caloriesBurned: 520,
          exerciseSets: [
            {
              exercise: benchPress,
              sets: [
                { weight: 80, reps: 8 },
                { weight: 80, reps: 8 },
                { weight: 85, reps: 6 },
              ],
            },
            {
              exercise: overheadPress,
              sets: [
                { weight: 50, reps: 10 },
                { weight: 52.5, reps: 8 },
                { weight: 55, reps: 6 },
              ],
            },
            {
              exercise: latPulldown,
              sets: [
                { weight: 70, reps: 10 },
                { weight: 72.5, reps: 8 },
              ],
            },
            {
              exercise: bicepCurl,
              sets: [
                { weight: 15, reps: 12 },
                { weight: 17.5, reps: 10 },
              ],
            },
          ],
        },
        {
          name: 'Leg Day / Squats',
          startedAt: daysAgo(4),
          durationMinutes: 55,
          caloriesBurned: 410,
          exerciseSets: [
            {
              exercise: squat,
              sets: [
                { weight: 120, reps: 8 },
                { weight: 125, reps: 6 },
                { weight: 130, reps: 5 },
              ],
            },
            {
              exercise: legPress,
              sets: [
                { weight: 180, reps: 12 },
                { weight: 200, reps: 10 },
              ],
            },
            {
              exercise: deadlift,
              sets: [
                { weight: 140, reps: 6 },
                { weight: 150, reps: 5 },
              ],
            },
          ],
        },
        {
          name: 'Push Day',
          startedAt: daysAgo(7),
          durationMinutes: 60,
          caloriesBurned: 450,
          exerciseSets: [
            {
              exercise: benchPress,
              sets: [
                { weight: 75, reps: 10 },
                { weight: 80, reps: 8 },
                { weight: 82.5, reps: 6 },
              ],
            },
            {
              exercise: overheadPress,
              sets: [
                { weight: 48, reps: 10 },
                { weight: 50, reps: 8 },
              ],
            },
            {
              exercise: tricepExtension,
              sets: [
                { weight: 20, reps: 12 },
                { weight: 22.5, reps: 10 },
              ],
            },
          ],
        },
        {
          name: 'Full Body Blast',
          startedAt: dateInMonth(currentYear, currentMonth - 1, 28, 12, 0),
          durationMinutes: 75,
          caloriesBurned: 550,
          exerciseSets: [
            {
              exercise: deadlift,
              sets: [
                { weight: 135, reps: 6 },
                { weight: 145, reps: 5 },
              ],
            },
            {
              exercise: benchPress,
              sets: [
                { weight: 77.5, reps: 8 },
                { weight: 80, reps: 7 },
              ],
            },
            {
              exercise: squat,
              sets: [
                { weight: 115, reps: 10 },
                { weight: 120, reps: 8 },
              ],
            },
            {
              exercise: latPulldown,
              sets: [
                { weight: 68, reps: 10 },
                { weight: 70, reps: 9 },
              ],
            },
          ],
        },
        {
          name: 'Upper Body Power',
          startedAt: dateInMonth(currentYear, currentMonth - 1, 24, 18, 30),
          durationMinutes: 70,
          caloriesBurned: 500,
          exerciseSets: [
            {
              exercise: benchPress,
              sets: [
                { weight: 78, reps: 8 },
                { weight: 80, reps: 7 },
                { weight: 82, reps: 6 },
              ],
            },
            {
              exercise: overheadPress,
              sets: [
                { weight: 49, reps: 10 },
                { weight: 51, reps: 8 },
              ],
            },
            {
              exercise: bicepCurl,
              sets: [
                { weight: 14, reps: 12 },
                { weight: 16, reps: 10 },
              ],
            },
          ],
        },
        {
          name: 'Leg Day / Squats',
          startedAt: dateInMonth(currentYear, currentMonth - 1, 20, 17, 45),
          durationMinutes: 55,
          caloriesBurned: 420,
          exerciseSets: [
            {
              exercise: squat,
              sets: [
                { weight: 118, reps: 8 },
                { weight: 122, reps: 7 },
                { weight: 125, reps: 6 },
              ],
            },
            {
              exercise: legPress,
              sets: [
                { weight: 175, reps: 12 },
                { weight: 190, reps: 10 },
              ],
            },
          ],
        },
        {
          name: 'Pull Day',
          startedAt: dateInMonth(currentYear, currentMonth - 2, 30, 10, 0),
          durationMinutes: 50,
          caloriesBurned: 380,
          exerciseSets: [
            {
              exercise: deadlift,
              sets: [
                { weight: 130, reps: 6 },
                { weight: 135, reps: 5 },
              ],
            },
            {
              exercise: latPulldown,
              sets: [
                { weight: 65, reps: 12 },
                { weight: 68, reps: 10 },
              ],
            },
            {
              exercise: bicepCurl,
              sets: [
                { weight: 13, reps: 12 },
                { weight: 15, reps: 10 },
              ],
            },
          ],
        },
        {
          name: 'Upper Body Power',
          startedAt: dateInMonth(currentYear, currentMonth - 2, 26, 18, 0),
          durationMinutes: 65,
          caloriesBurned: 480,
          exerciseSets: [
            {
              exercise: benchPress,
              sets: [
                { weight: 75, reps: 10 },
                { weight: 78, reps: 8 },
              ],
            },
            {
              exercise: overheadPress,
              sets: [
                { weight: 47, reps: 10 },
                { weight: 49, reps: 8 },
              ],
            },
            {
              exercise: tricepExtension,
              sets: [
                { weight: 18, reps: 12 },
                { weight: 20, reps: 10 },
              ],
            },
          ],
        },
      ];

      for (const workoutData of workouts) {
        await createWorkoutLog(
          workoutData.name,
          workoutData.startedAt,
          workoutData.durationMinutes,
          workoutData.exerciseSets,
          workoutData.caloriesBurned
        );
        created++;
      }
    });

    console.log(`Seeded workout history: ${created} workouts created`);
    return { created };
  } catch (error) {
    console.error('Error seeding workout history:', error);
    throw error;
  }
}

async function seedUserMetrics(): Promise<{ created: number }> {
  const now = Date.now();
  let created = 0;

  try {
    await database.write(async () => {
      const timezone = getCurrentTimezone();

      const daysAgo = (days: number): number => localDayStartMs(subDays(new Date(), days));

      const dateInMonth = (year: number, month: number, day: number): number =>
        localDayStartMs(new Date(year, month, day));

      const today = new Date();
      const currentYear = today.getFullYear();
      const currentMonth = today.getMonth();

      const heightM = 1.8;
      const heightM2 = heightM * heightM;

      const weightData: { date: number; weight: number; bodyFat: number }[] = [
        { date: daysAgo(0), weight: 78.5, bodyFat: 15.0 },
        { date: daysAgo(3), weight: 78.7, bodyFat: 15.2 },
        { date: daysAgo(7), weight: 78.9, bodyFat: 15.1 },
        { date: daysAgo(10), weight: 79.1, bodyFat: 15.3 },
        { date: daysAgo(14), weight: 79.0, bodyFat: 15.2 },
        { date: daysAgo(18), weight: 79.2, bodyFat: 15.4 },
        { date: daysAgo(21), weight: 79.3, bodyFat: 15.3 },

        { date: dateInMonth(currentYear, currentMonth - 1, 28), weight: 79.2, bodyFat: 15.5 },
        { date: dateInMonth(currentYear, currentMonth - 1, 24), weight: 79.4, bodyFat: 15.6 },
        { date: dateInMonth(currentYear, currentMonth - 1, 20), weight: 79.3, bodyFat: 15.5 },
        { date: dateInMonth(currentYear, currentMonth - 1, 15), weight: 79.5, bodyFat: 15.7 },
        { date: dateInMonth(currentYear, currentMonth - 1, 10), weight: 79.4, bodyFat: 15.6 },
        { date: dateInMonth(currentYear, currentMonth - 1, 5), weight: 79.6, bodyFat: 15.8 },
        { date: dateInMonth(currentYear, currentMonth - 1, 1), weight: 79.5, bodyFat: 15.7 },

        { date: dateInMonth(currentYear, currentMonth - 2, 28), weight: 79.6, bodyFat: 15.9 },
        { date: dateInMonth(currentYear, currentMonth - 2, 24), weight: 79.7, bodyFat: 16.0 },
        { date: dateInMonth(currentYear, currentMonth - 2, 20), weight: 79.6, bodyFat: 15.9 },
        { date: dateInMonth(currentYear, currentMonth - 2, 15), weight: 79.8, bodyFat: 16.1 },
        { date: dateInMonth(currentYear, currentMonth - 2, 10), weight: 79.7, bodyFat: 16.0 },
        { date: dateInMonth(currentYear, currentMonth - 2, 5), weight: 79.9, bodyFat: 16.2 },
      ];

      for (const data of weightData) {
        const bmi = data.weight / heightM2;

        const fatFreeMass = data.weight * (1 - data.bodyFat / 100);
        const ffmi = fatFreeMass / heightM2;

        const encryptedWeight = await encryptUserMetricFields({
          value: data.weight,
          unit: 'kg',
          date: data.date,
        });
        await database.get<UserMetric>('user_metrics').create((metric) => {
          metric.type = 'weight';
          metric.valueRaw = encryptedWeight.value;
          metric.unitRaw = encryptedWeight.unit;
          metric.date = data.date;
          metric.timezone = timezone;
          metric.createdAt = now;
          metric.updatedAt = now;
        });
        created++;

        const encryptedBodyFat = await encryptUserMetricFields({
          value: data.bodyFat,
          unit: '%',
          date: data.date,
        });
        await database.get<UserMetric>('user_metrics').create((metric) => {
          metric.type = 'body_fat';
          metric.valueRaw = encryptedBodyFat.value;
          metric.unitRaw = encryptedBodyFat.unit;
          metric.date = data.date;
          metric.timezone = timezone;
          metric.createdAt = now;
          metric.updatedAt = now;
        });
        created++;

        const encryptedBmi = await encryptUserMetricFields({
          value: bmi,
          unit: '',
          date: data.date,
        });
        await database.get<UserMetric>('user_metrics').create((metric) => {
          metric.type = 'bmi';
          metric.valueRaw = encryptedBmi.value;
          metric.unitRaw = encryptedBmi.unit;
          metric.date = data.date;
          metric.timezone = timezone;
          metric.createdAt = now;
          metric.updatedAt = now;
        });
        created++;

        const encryptedFfmi = await encryptUserMetricFields({
          value: ffmi,
          unit: '',
          date: data.date,
        });
        await database.get<UserMetric>('user_metrics').create((metric) => {
          metric.type = 'ffmi';
          metric.valueRaw = encryptedFfmi.value;
          metric.unitRaw = encryptedFfmi.unit;
          metric.date = data.date;
          metric.timezone = timezone;
          metric.createdAt = now;
          metric.updatedAt = now;
        });
        created++;

        const energyValue = Math.round(2 + Math.sin(data.date / (5 * MS_PER_SOLAR_DAY)) * 2);
        const encryptedEnergy = await encryptUserMetricFields({
          value: energyValue,
          unit: '',
          date: data.date,
        });
        await database.get<UserMetric>('user_metrics').create((metric) => {
          metric.type = 'mood';
          metric.valueRaw = encryptedEnergy.value;
          metric.unitRaw = encryptedEnergy.unit;
          metric.date = data.date;
          metric.timezone = timezone;
          metric.createdAt = now;
          metric.updatedAt = now;
        });
        created++;
      }
    });

    console.log(`Seeded user metrics: ${created} metrics created`);
    return { created };
  } catch (error) {
    console.error('Error seeding user metrics:', error);
    throw error;
  }
}

async function seedMenstrualCycle(): Promise<void> {
  try {
    const existing = await database.get<MenstrualCycle>('menstrual_cycles').query().fetch();
    if (existing.length > 0) {
      return;
    }

    const today = localDayStartMs(new Date());
    await CycleTrackingService.create({
      config: { fallbackCycleLength: 28, fallbackPeriodDuration: 5 },
      context: null,
      periods: [3, 2, 1, 0].map((cyclesAgo) => {
        const startDate = today - (14 + cyclesAgo * 28) * MS_PER_SOLAR_DAY;

        return { startDate, endDate: startDate + 4 * MS_PER_SOLAR_DAY };
      }),
    });
    console.log('Seeded menstrual cycle');
  } catch (error) {
    console.error('Error seeding menstrual cycle:', error);
  }
}

async function seedFoods(): Promise<{ created: number }> {
  const now = Date.now();
  let created = 0;

  try {
    const existingFoods = await database.get<Food>('foods').query().fetch();

    if (existingFoods.length > 0) {
      console.log(`Skipping food seeding: ${existingFoods.length} foods already exist`);
      return { created: 0 };
    }

    const shared100gPortion = await FoodPortionService.createFoodPortion(
      '100g',
      100,
      'scale',
      'basic',
      { kind: 'mass', scope: 'global' }
    );

    await database.write(async () => {
      const simpleFoods = [
        {
          name: 'Banana',
          brand: 'Nature',
          calories: 89,
          protein: 1.1,
          carbs: 22.8,
          fat: 0.3,
          fiber: 2.6,
          isFavorite: true,
        },
        {
          name: 'Chicken Breast',
          brand: 'Farm Fresh',
          calories: 165,
          protein: 31,
          carbs: 0,
          fat: 3.6,
          fiber: 0,
          isFavorite: true,
        },
        {
          name: 'Brown Rice',
          brand: 'Organic Farms',
          calories: 111,
          protein: 2.6,
          carbs: 23,
          fat: 0.9,
          fiber: 1.8,
          isFavorite: false,
        },
        {
          name: 'Eggs',
          brand: 'Happy Hens',
          calories: 155,
          protein: 13,
          carbs: 1.1,
          fat: 11,
          fiber: 0,
          isFavorite: true,
        },
        {
          name: 'Greek Yogurt',
          brand: 'Dairy Fresh',
          calories: 100,
          protein: 17,
          carbs: 6,
          fat: 0.7,
          fiber: 0,
          isFavorite: false,
        },
        {
          name: 'Oatmeal',
          brand: 'Whole Grains',
          calories: 68,
          protein: 2.4,
          carbs: 12,
          fat: 1.4,
          fiber: 1.7,
          isFavorite: false,
        },
        {
          name: 'Salmon',
          brand: 'Ocean Fresh',
          calories: 208,
          protein: 20,
          carbs: 0,
          fat: 13,
          fiber: 0,
          isFavorite: true,
        },
        {
          name: 'Sweet Potato',
          brand: 'Root Vegetables',
          calories: 86,
          protein: 1.6,
          carbs: 20,
          fat: 0.1,
          fiber: 3,
          isFavorite: false,
        },
      ];

      const complexFoods = [
        {
          name: 'Chinese Corn Noodles with Chicken Broth',
          brand: 'Asian Kitchen',
          calories: 320,
          protein: 18,
          carbs: 42,
          fat: 8,
          fiber: 3.5,
          isFavorite: false,
        },
        {
          name: 'Mediterranean Quinoa Bowl',
          brand: 'Healthy Bowls',
          calories: 380,
          protein: 14,
          carbs: 52,
          fat: 14,
          fiber: 8,
          isFavorite: true,
        },
        {
          name: 'Protein Power Smoothie',
          brand: 'Fitness Fuel',
          calories: 280,
          protein: 25,
          carbs: 35,
          fat: 6,
          fiber: 4,
          isFavorite: false,
        },
      ];

      const allFoods = [...simpleFoods, ...complexFoods];

      for (const foodData of allFoods) {
        const food = await database.get<Food>('foods').create((food) => {
          food.isAiGenerated = false;
          food.name = foodData.name;
          food.brand = foodData.brand;
          food.barcode = undefined;
          food.calories = foodData.calories;
          food.protein = foodData.protein;
          food.carbs = foodData.carbs;
          food.fat = foodData.fat;
          food.fiber = foodData.fiber;
          food.micros = {};
          food.isFavorite = foodData.isFavorite;
          food.source = 'user';
          food.createdAt = now;
          food.updatedAt = now;
        });

        await database.get<FoodFoodPortion>('food_food_portions').create((ffp) => {
          ffp.foodId = food.id;
          ffp.foodPortionId = shared100gPortion.id;
          ffp.isDefault = true;
          ffp.createdAt = now;
          ffp.updatedAt = now;
        });

        created++;
      }
    });

    console.log(`Seeded foods database: ${created} foods created`);
    return { created };
  } catch (error) {
    console.error('Error seeding foods database:', error);
    throw error;
  }
}

async function seedNutritionLogsAndGoal(): Promise<{ created: number }> {
  const now = Date.now();
  let created = 0;

  try {
    const existingLogs = await database.get<any>('nutrition_logs').query().fetch();
    if (existingLogs.length > 0) {
      console.log(`Skipping nutrition log seeding: ${existingLogs.length} logs already exist`);
      return { created: 0 };
    }

    const devFoodDefs = [
      { name: 'Banana', calories: 89, protein: 1.1, carbs: 22.8, fat: 0.3, fiber: 2.6 },
      { name: 'Greek Yogurt', calories: 100, protein: 17, carbs: 6, fat: 0.7, fiber: 0 },
      { name: 'Chicken Breast', calories: 165, protein: 31, carbs: 0, fat: 3.6, fiber: 0 },
      { name: 'Brown Rice', calories: 111, protein: 2.6, carbs: 23, fat: 0.9, fiber: 1.8 },
      { name: 'Salmon', calories: 208, protein: 20, carbs: 0, fat: 13, fiber: 0 },
      { name: 'Sweet Potato', calories: 86, protein: 1.6, carbs: 20, fat: 0.1, fiber: 3 },
    ];

    const portion100g = await FoodPortionService.createFoodPortion('100g', 100, 'scale', 'basic', {
      kind: 'mass',
      scope: 'global',
    });

    const devFoods = new Map<string, Food>();

    await database.write(async () => {
      for (const def of devFoodDefs) {
        const existing = await database.get<Food>('foods').query(Q.where('name', def.name)).fetch();

        let food: Food;
        if (existing.length > 0) {
          food = existing[0];
        } else {
          food = await database.get<Food>('foods').create((f) => {
            f.isAiGenerated = false;
            f.name = def.name;
            f.calories = def.calories;
            f.protein = def.protein;
            f.carbs = def.carbs;
            f.fat = def.fat;
            f.fiber = def.fiber;
            f.micros = {};
            f.isFavorite = false;
            f.source = 'user';
            f.createdAt = now;
            f.updatedAt = now;
          });

          await database.get<FoodFoodPortion>('food_food_portions').create((ffp) => {
            ffp.foodId = food.id;
            ffp.foodPortionId = portion100g.id;
            ffp.isDefault = true;
            ffp.createdAt = now;
            ffp.updatedAt = now;
          });
        }

        devFoods.set(def.name, food);
      }
    });

    const daysAgo = (days: number): Date => subDays(new Date(), days);
    const mealTimeHours: Record<string, number> = {
      breakfast: 8,
      lunch: 13,
      dinner: 19,
      snack: 16,
      other: 12,
    };

    const mealTimeForEntry = (mealType: string, index: number): Date => {
      const time = new Date();
      const baseHour = mealTimeHours[mealType] ?? 12;
      time.setHours(baseHour, (index % 2) * 30, 0, 0);
      return time;
    };

    const dailyPlans: { name: string; type: string; amount: number }[][] = [
      [
        { name: 'Banana', type: 'breakfast', amount: 120 },
        { name: 'Greek Yogurt', type: 'breakfast', amount: 150 },
        { name: 'Chicken Breast', type: 'lunch', amount: 200 },
        { name: 'Brown Rice', type: 'lunch', amount: 150 },
        { name: 'Salmon', type: 'dinner', amount: 180 },
        { name: 'Sweet Potato', type: 'dinner', amount: 200 },
      ],
      [
        { name: 'Greek Yogurt', type: 'breakfast', amount: 200 },
        { name: 'Banana', type: 'snack', amount: 100 },
        { name: 'Chicken Breast', type: 'lunch', amount: 150 },
        { name: 'Salmon', type: 'dinner', amount: 220 },
        { name: 'Sweet Potato', type: 'dinner', amount: 250 },
      ],
      [
        { name: 'Banana', type: 'breakfast', amount: 130 },
        { name: 'Chicken Breast', type: 'lunch', amount: 220 },
        { name: 'Brown Rice', type: 'lunch', amount: 200 },
        { name: 'Greek Yogurt', type: 'snack', amount: 150 },
        { name: 'Sweet Potato', type: 'dinner', amount: 180 },
      ],
      [
        { name: 'Greek Yogurt', type: 'breakfast', amount: 180 },
        { name: 'Brown Rice', type: 'lunch', amount: 180 },
        { name: 'Chicken Breast', type: 'lunch', amount: 180 },
        { name: 'Salmon', type: 'dinner', amount: 200 },
        { name: 'Sweet Potato', type: 'dinner', amount: 220 },
      ],
      [
        { name: 'Banana', type: 'breakfast', amount: 110 },
        { name: 'Greek Yogurt', type: 'snack', amount: 120 },
        { name: 'Chicken Breast', type: 'lunch', amount: 160 },
        { name: 'Brown Rice', type: 'lunch', amount: 130 },
        { name: 'Banana', type: 'snack', amount: 90 },
        { name: 'Salmon', type: 'dinner', amount: 160 },
      ],
      [
        { name: 'Greek Yogurt', type: 'breakfast', amount: 150 },
        { name: 'Chicken Breast', type: 'lunch', amount: 250 },
        { name: 'Brown Rice', type: 'lunch', amount: 200 },
        { name: 'Sweet Potato', type: 'lunch', amount: 150 },
        { name: 'Salmon', type: 'dinner', amount: 150 },
      ],
      [
        { name: 'Greek Yogurt', type: 'breakfast', amount: 200 },
        { name: 'Chicken Breast', type: 'lunch', amount: 200 },
        { name: 'Salmon', type: 'dinner', amount: 200 },
        { name: 'Sweet Potato', type: 'dinner', amount: 150 },
      ],
    ];

    await database.write(async () => {
      for (let i = 0; i < 14; i++) {
        const date = daysAgo(i);
        const plan = dailyPlans[i % dailyPlans.length];
        for (const [entryIndex, entry] of plan.entries()) {
          const f = devFoods.get(entry.name);
          if (!f) {
            continue;
          }

          const consumed = consumedDateTimeOnDay(date, mealTimeForEntry(entry.type, entryIndex));

          const encrypted = await encryptNutritionLogSnapshot({
            loggedFoodName: f.name ?? 'Unknown',
            loggedCalories: f.calories ?? 0,
            loggedProtein: f.protein ?? 0,
            loggedCarbs: f.carbs ?? 0,
            loggedFat: f.fat ?? 0,
            loggedFiber: f.fiber ?? 0,
            loggedMicros: f.micros,
          });

          await database.get<any>('nutrition_logs').create((log: any) => {
            log.foodId = f.id;
            log.date = consumed.timestamp;
            log.timezone = consumed.timezone;
            log.type = entry.type;
            log.amount = entry.amount;
            log.portionId = undefined;
            log.loggedFoodNameRaw = encrypted.loggedFoodName;
            log.loggedCaloriesRaw = encrypted.loggedCalories;
            log.loggedProteinRaw = encrypted.loggedProtein;
            log.loggedCarbsRaw = encrypted.loggedCarbs;
            log.loggedFatRaw = encrypted.loggedFat;
            log.loggedFiberRaw = encrypted.loggedFiber;
            log.loggedMicrosRaw = encrypted.loggedMicrosJson;
            log.createdAt = now;
            log.updatedAt = now;
          });
          created++;
        }
      }

      const existingGoals = await database.get<any>('nutrition_goals').query().fetch();
      if (existingGoals.length === 0) {
        await database.get<any>('nutrition_goals').create((goal: any) => {
          goal.totalCalories = 2500;
          goal.protein = 180;
          goal.carbs = 300;
          goal.fats = 80;
          goal.fiber = 30;
          goal.eatingPhase = 'maintain';
          goal.targetWeight = 78.5;
          goal.targetBodyFat = 15.0;
          goal.targetBmi = 24.2;
          goal.targetFfmi = 19.5;
          goal.targetDate = undefined;
          goal.effectiveUntil = undefined;
          goal.createdAt = now;
          goal.updatedAt = now;
        });
        created++;
      }
    });

    console.log(`Seeded nutrition logs and goal: ${created} records created`);
    return { created };
  } catch (error) {
    console.error('Error seeding nutrition logs and goal:', error);
    throw error;
  }
}

async function seedMeals(): Promise<{ created: number }> {
  let created = 0;

  try {
    const existingMeals = await database.get<Meal>('meals').query().fetch();

    if (existingMeals.length > 0) {
      console.log(`Skipping meal seeding: ${existingMeals.length} meals already exist`);
      return { created: 0 };
    }

    const foods = await database.get<Food>('foods').query().fetch();

    if (foods.length === 0) {
      console.warn('No foods found. Please seed foods before seeding meals.');
      return { created: 0 };
    }

    const foodByName = new Map<string, Food>(foods.map((f) => [(f.name ?? '').toLowerCase(), f]));
    for (const food of foods) {
      const english = getEnglishFoundationFoodText(food).name?.toLowerCase();
      if (english && !foodByName.has(english)) {
        foodByName.set(english, food);
      }
    }

    const getFood = (name: string): Food | undefined => {
      return foodByName.get(name.toLowerCase());
    };

    const chickenBreast = getFood('chicken breast');
    const brownRice = getFood('brown rice');

    if (chickenBreast && brownRice) {
      await MealService.createMealFromFoods(
        'Chicken & Rice Bowl',
        [
          { foodId: chickenBreast.id, amount: 200 },
          { foodId: brownRice.id, amount: 200 },
        ],
        'High protein meal with lean chicken and brown rice'
      );
      created++;
    }

    const oatmeal = getFood('oatmeal');
    const banana = getFood('banana');
    const greekYogurt = getFood('greek yogurt');

    if (oatmeal && banana && greekYogurt) {
      await MealService.createMealFromFoods(
        'Oatmeal & Berries',
        [
          { foodId: oatmeal.id, amount: 150 },
          { foodId: banana.id, amount: 120 },
          { foodId: greekYogurt.id, amount: 100 },
        ],
        'Healthy breakfast with oats, fruit, and yogurt'
      );
      created++;
    }

    const salmon = getFood('salmon');
    const sweetPotato = getFood('sweet potato');

    if (salmon && sweetPotato) {
      await MealService.createMealFromFoods(
        'Salmon Salad',
        [
          { foodId: salmon.id, amount: 180 },
          { foodId: sweetPotato.id, amount: 150 },
        ],
        'Omega-3 rich salmon with roasted sweet potato'
      );
      created++;
    }

    const eggs = getFood('eggs');

    if (eggs && banana) {
      await MealService.createMealFromFoods(
        'Avocado Toast & Egg',
        [
          { foodId: eggs.id, amount: 150 },
          { foodId: banana.id, amount: 100 },
        ],
        'Protein-rich breakfast with eggs'
      );
      created++;
    }

    console.log(`Seeded meals database: ${created} meals created`);
    return { created };
  } catch (error) {
    console.error('Error seeding meals database:', error);
    throw error;
  }
}

async function seedUser(): Promise<boolean> {
  try {
    const existingUser = await UserService.getCurrentUser();
    if (existingUser) {
      return false;
    }

    await UserService.initializeUser({
      fullName: 'Alex Johnson',
      dateOfBirth: localDayStartMs(new Date(1990, 3, 15)),
      gender: 'male',
      fitnessGoal: 'hypertrophy',
      weightGoal: 'maintain',
      activityLevel: 3,
      liftingExperience: 'intermediate',
      avatarIcon: 'person',
      avatarColor: 'blue',
    });

    console.log('Seeded dev user: Alex Johnson');
    return true;
  } catch (error) {
    console.error('Error seeding user:', error);
    throw error;
  }
}

async function seedChatHistory(): Promise<{ created: number }> {
  let created = 0;
  try {
    const existingDevMessages = await database
      .get<ChatMessage>('chat_messages')
      .query(Q.where('context', Q.notEq('general')))
      .fetch();
    if (existingDevMessages.length > 0) {
      console.log(
        `Skipping chat history seeding: ${existingDevMessages.length} non-general messages already exist`
      );
      return { created: 0 };
    }

    const now = Date.now();
    const msAgo = (minutes: number): number => now - minutes * 60 * 1000;

    interface MessageDef {
      sender: 'user' | 'coach';
      message: string;
      minutesAgo: number;
    }

    const createConversation = async (
      context: 'general' | 'nutrition' | 'exercise',
      messages: MessageDef[]
    ): Promise<void> => {
      await database.write(async () => {
        for (const msg of messages) {
          const ts = msAgo(msg.minutesAgo);
          await database.get<ChatMessage>('chat_messages').create((record) => {
            record.sender = msg.sender;
            record.message = msg.message;
            record.messageType = 'text';
            record.context = context;
            record.createdAt = ts;
            record.updatedAt = ts;
          });
          created++;
        }
      });
    };

    const threeDaysMin = 3 * 24 * 60;
    await createConversation('general', [
      {
        sender: 'coach',
        message: "Hey Alex! I'm Loggy, your personal fitness coach. How can I help you today?",
        minutesAgo: threeDaysMin + 20,
      },
      {
        sender: 'user',
        message:
          "Hi! I'm trying to build muscle and lose some fat at the same time. Is that even possible?",
        minutesAgo: threeDaysMin + 18,
      },
      {
        sender: 'coach',
        message:
          "Great question! Body recomposition — building muscle while losing fat — is definitely possible, especially for people at an intermediate level like you. The key is eating around your maintenance calories with high protein (around 2g per kg of bodyweight), progressive overload in your training, and getting quality sleep. It's slower than a dedicated bulk or cut, but very achievable.",
        minutesAgo: threeDaysMin + 16,
      },
      {
        sender: 'user',
        message: 'That makes sense. How much sleep should I be getting?',
        minutesAgo: threeDaysMin + 14,
      },
      {
        sender: 'coach',
        message:
          'Aim for 7–9 hours per night. Sleep is when your body releases growth hormone and repairs muscle tissue. Consistently getting less than 7 hours can blunt muscle growth, increase cortisol, and make it harder to lose fat. If you struggle with sleep, try keeping a consistent sleep schedule and avoiding screens 30 minutes before bed.',
        minutesAgo: threeDaysMin + 12,
      },
      {
        sender: 'user',
        message: "Got it. I usually get around 7 hours. Seems like I'm on the right track!",
        minutesAgo: threeDaysMin + 10,
      },
      {
        sender: 'coach',
        message:
          "You are! 7 hours is solid. Keep it consistent and pair it with your training and nutrition, and you'll see great results over time. Is there anything else on your mind?",
        minutesAgo: threeDaysMin + 8,
      },
    ]);

    const twoDaysMin = 2 * 24 * 60;
    await createConversation('nutrition', [
      {
        sender: 'user',
        message: 'I had chicken breast, brown rice, and broccoli for lunch. How does that look?',
        minutesAgo: twoDaysMin + 30,
      },
      {
        sender: 'coach',
        message:
          "That's a textbook bodybuilding meal — well done! You're getting lean protein from the chicken, complex carbs and fiber from the rice and broccoli. If I had to estimate: roughly 450–550 kcal, ~45g protein, ~50g carbs, ~5g fat. How much of each did you have?",
        minutesAgo: twoDaysMin + 27,
      },
      {
        sender: 'user',
        message: 'About 200g chicken, 150g rice, and a handful of broccoli.',
        minutesAgo: twoDaysMin + 25,
      },
      {
        sender: 'coach',
        message:
          "Nice portions! That gives you roughly 62g of protein from the chicken alone — great for muscle synthesis. Your total is around 520 kcal. Make sure the rest of your meals today keep you around your target of 2500 kcal and 180g protein. How's your breakfast been?",
        minutesAgo: twoDaysMin + 22,
      },
      {
        sender: 'user',
        message:
          'I had oatmeal with a banana and some greek yogurt. Is that a good pre-workout meal?',
        minutesAgo: twoDaysMin + 20,
      },
      {
        sender: 'coach',
        message:
          'Yes! Oatmeal + banana gives you fast and slow-digesting carbs for sustained energy, and the Greek yogurt adds a nice protein boost. Eating this 1–2 hours before training is ideal. One tip: add a handful of berries or some nut butter to get more micronutrients or healthy fats.',
        minutesAgo: twoDaysMin + 17,
      },
      {
        sender: 'user',
        message: "I'll try the nut butter idea. Thanks!",
        minutesAgo: twoDaysMin + 15,
      },
      {
        sender: 'coach',
        message:
          "You're welcome! Keep logging your meals — consistency in tracking is one of the best habits you can build. You're doing great so far today!",
        minutesAgo: twoDaysMin + 13,
      },
    ]);

    const oneDayMin = 1 * 24 * 60;
    await createConversation('exercise', [
      {
        sender: 'user',
        message:
          'I just finished my Upper Body Power workout. Bench press felt really heavy today.',
        minutesAgo: oneDayMin + 40,
      },
      {
        sender: 'coach',
        message:
          "Nice work finishing the session! Heavy days happen — it could be accumulated fatigue, hydration, sleep, or just natural variation. Looking at your log, you hit 80kg×8, 80kg×8, and 85kg×6. That's solid volume. How did the rest of the session feel?",
        minutesAgo: oneDayMin + 37,
      },
      {
        sender: 'user',
        message:
          'OHP and lat pulldown felt fine. Bicep curls were the easiest part as always haha.',
        minutesAgo: oneDayMin + 35,
      },
      {
        sender: 'coach',
        message:
          "That's pretty common — biceps get a lot of indirect work from rows and pulldowns so they're usually less fatigued. For the bench, try dropping 5% weight next session and focusing on a slow 3-second eccentric. That can help with strength-endurance and reduce joint stress.",
        minutesAgo: oneDayMin + 32,
      },
      {
        sender: 'user',
        message: 'Should I add more sets to the bench or stick with 3 working sets?',
        minutesAgo: oneDayMin + 30,
      },
      {
        sender: 'coach',
        message:
          "3 working sets is a great starting point for hypertrophy — it's well within the effective volume range (10–20 sets per muscle group per week). If you're recovering well and want to push more volume, you can add a 4th set in a few weeks. For now, focus on progressive overload by adding 2.5kg once you can hit all reps with good form.",
        minutesAgo: oneDayMin + 27,
      },
      {
        sender: 'user',
        message: 'Makes sense. What about my leg day? Should I add Romanian deadlifts?',
        minutesAgo: oneDayMin + 25,
      },
      {
        sender: 'coach',
        message:
          "Romanian deadlifts (RDLs) are excellent for hamstring development and hip hinge mechanics. Given that your leg day already has squats, leg press, and deadlifts, I'd swap a deadlift set for RDLs, or add them as a lighter accessory at the end. Start with 3×10–12 at moderate weight and focus on feeling the hamstring stretch.",
        minutesAgo: oneDayMin + 22,
      },
      {
        sender: 'user',
        message: "Perfect, I'll try that next leg day. Thanks Loggy!",
        minutesAgo: oneDayMin + 20,
      },
      {
        sender: 'coach',
        message:
          "Anytime! You're making great progress — your squat has gone up 15kg over the past 3 months. Keep pushing and let me know how the RDLs feel!",
        minutesAgo: oneDayMin + 18,
      },
    ]);

    console.log(`Seeded chat history: ${created} messages created across 3 conversation contexts`);
    return { created };
  } catch (error) {
    console.error('Error seeding chat history:', error);
    throw error;
  }
}

const clearAsyncStorage = async () => {
  const existingEncryptionKey = await AsyncStorage.getItem(ENCRYPTION_KEY);

  try {
    await AsyncStorage.clear();
    console.log('AsyncStorage has been cleared successfully.');
  } catch (error) {
    console.error('Error clearing AsyncStorage:', error);
  }

  if (existingEncryptionKey) {
    await AsyncStorage.setItem(ENCRYPTION_KEY, existingEncryptionKey);
  }
};

type SeedDevDataOptions = {
  clear?: boolean;
  layoutAuditData?: boolean;
  recipeScreenshotData?: boolean;
};

export async function seedDevData({
  clear = true,
  layoutAuditData = false,
  recipeScreenshotData = false,
}: SeedDevDataOptions = {}): Promise<boolean> {
  if (clear) {
    try {
      await waitForDbReady();
      await new Promise((resolve) => setTimeout(resolve, 0));
      await waitForBootMigrations();

      await database.write(async () => {
        await database.unsafeResetDatabase();
      });

      // TODO: super ugly hack, figure out a way to not do this
      // Longer delay to ensure IndexedDB connections are closed and database is ready.
      // On web, IndexedDB may log "blocked" warnings if connections are still open during
      // deletion. These warnings are harmless - the adapter handles them internally and
      // the reset privilege completes successfully. This delay minimizes the chance of seeing them.
      await new Promise((resolve) => setTimeout(resolve, 500));

      let retries = 0;
      const maxRetries = 3;
      while (retries < maxRetries) {
        try {
          await database.get<Setting>('settings').query().fetchCount();
          break;
        } catch (verifyError) {
          retries++;
          if (retries >= maxRetries) {
            throw verifyError;
          }

          await new Promise((resolve) => setTimeout(resolve, 200));
        }
      }

      console.log('Database reset (clean slate for seeding)');
    } catch (error) {
      console.error('Error resetting database:', error);
      throw error;
    }

    await clearAsyncStorage();
    await persistInstallTheme({ freshInstall: true });
  }

  const userSeeded = await seedUser();
  const exercisesSeeded = await seedExercisesIfEmpty();
  const foodsSeeded = await seedFoods();
  const nutritionSeeded = await seedNutritionLogsAndGoal();
  const mealsSeeded = await seedMeals();

  const workoutData = await seedWorkoutTemplatesAndHistory(true);
  const userMetricsSeeded = await seedUserMetrics();
  await seedMenstrualCycle();

  await database.write(async () => {
    const goals = await database.get('nutrition_goals').query().fetch();
    const goal = goals[0];
    if (!goal) {
      return;
    }

    const existingCheckins = await database
      .get('nutrition_checkins')
      .query(Q.where('nutrition_goal_id', goal.id))
      .fetch();

    if (existingCheckins.length > 0) {
      return;
    }

    const now = Date.now();
    const week = 7 * MS_PER_SOLAR_DAY;

    const weeksAgo = (n: number) => now - n * week;
    const weeksAhead = (n: number) => now + n * week;

    const checkinData: { checkinDate: number; status: string; targetWeight: number }[] = [
      { checkinDate: weeksAgo(10), status: 'onTrack', targetWeight: 80.5 },
      { checkinDate: weeksAgo(9), status: 'ahead', targetWeight: 80.0 },
      { checkinDate: weeksAgo(8), status: 'onTrack', targetWeight: 79.5 },
      { checkinDate: weeksAgo(7), status: 'behind', targetWeight: 79.0 },
      { checkinDate: weeksAgo(6), status: 'onTrack', targetWeight: 79.0 },
      { checkinDate: weeksAgo(5), status: 'ahead', targetWeight: 78.5 },
      { checkinDate: weeksAgo(4), status: 'onTrack', targetWeight: 78.5 },
      { checkinDate: weeksAgo(3), status: 'behind', targetWeight: 78.0 },
      { checkinDate: weeksAgo(2), status: 'onTrack', targetWeight: 78.0 },
      { checkinDate: weeksAgo(1), status: 'ahead', targetWeight: 77.5 },
      { checkinDate: weeksAhead(1), status: 'pending', targetWeight: 77.5 },
      { checkinDate: weeksAhead(2), status: 'pending', targetWeight: 77.0 },
      { checkinDate: weeksAhead(3), status: 'pending', targetWeight: 76.5 },
    ];

    const collection = database.get('nutrition_checkins');
    const records = checkinData.map((d) =>
      (collection as any).prepareCreate((c: any) => {
        c.nutritionGoalId = goal.id;
        c.checkinDate = d.checkinDate;
        c.targetWeight = d.targetWeight;
        c.targetBodyFat = 14.5;
        c.targetBmi = 23.8;
        c.targetFfmi = 19.2;
        c.status = d.status;
        c.createdAt = now;
        c.updatedAt = now;
      })
    );

    await database.batch(...records);
    console.log(`Seeded ${records.length} nutrition check-ins`);
  });

  const chatSeeded = await seedChatHistory();

  await SettingsService.setNavSlot(1, 'workouts');
  await SettingsService.setNavSlot(2, 'food');
  await SettingsService.setNavSlot(3, 'coach');
  console.log('Set default navigation bar slots: workouts, food, coach');

  await setOnboardingCompleted();

  await AsyncStorage.setItem(SEEDING_COMPLETE_KEY, 'true');

  if (process.env.EXPO_PUBLIC_SCREENSHOT_MODE === '1') {
    await SettingsService.setShowDailyWaterPrompt(false);
  }

  await SettingsService.setEnableGoogleGemini(true);
  await SettingsService.setGoogleGeminiApiKey('dev-gemini-api-key-12345');
  await SettingsService.setDumpLlmRequests(true);
  console.log('Seeded Gemini AI settings: enabled=true, apiKey=dev-gemini-api-key-12345');

  if (layoutAuditData) {
    await seedLayoutAuditData();
  }

  if (recipeScreenshotData) {
    await seedRecipeScreenshotData();
  }

  console.log(
    `Dev data seeding complete. User: ${userSeeded ? 'seeded' : 'skipped'}, Exercises: ${exercisesSeeded ? 'seeded' : 'skipped'}, Workout Templates: ${workoutData.templatesCreated}, Workout History: ${workoutData.workoutsCreated} workouts, User Metrics: ${userMetricsSeeded.created} metrics, Foods: ${foodsSeeded.created} foods, Nutrition logs: ${nutritionSeeded.created}, Meals: ${mealsSeeded.created} meals, Chat messages: ${chatSeeded.created}`
  );

  return (
    userSeeded ||
    exercisesSeeded ||
    workoutData.templatesCreated > 0 ||
    workoutData.workoutsCreated > 0 ||
    userMetricsSeeded.created > 0 ||
    foodsSeeded.created > 0 ||
    nutritionSeeded.created > 0 ||
    mealsSeeded.created > 0 ||
    chatSeeded.created > 0
  );
}
