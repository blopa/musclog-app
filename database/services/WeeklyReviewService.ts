import { type Model, Q } from '@nozbe/watermelondb';

import { SETTINGS } from '@/constants/settingDefinitions';
import { tracksWorkouts } from '@/constants/trackingFocus';
import { commitPrepared } from '@/database/commitPrepared';
import { database } from '@/database/database-instance';
import { dayRangeClauses } from '@/database/dayKeyQuery';
import type NutritionGoal from '@/database/models/NutritionGoal';
import type NutritionLog from '@/database/models/NutritionLog';
import type NutritionTargetPeriod from '@/database/models/NutritionTargetPeriod';
import type WeeklyReview from '@/database/models/WeeklyReview';
import type WorkoutLog from '@/database/models/WorkoutLog';
import { getNutritionDayCoverage } from '@/database/nutritionDayCoverage';
import { TrainingWeekRepository } from '@/database/repositories/TrainingWeekRepository';
import { WorkoutTodayRepository } from '@/database/repositories/WorkoutTodayRepository';
import {
  localDayKeyPlusCalendarDays,
  localDayStartMs,
  utcDayKeyFromLocalDate,
  utcNormalizedDayKey,
} from '@/utils/calendarDate';
import { currentWorkoutRamp } from '@/utils/comeback/comebackProgram';
import { resolveWeeklyRecommendation } from '@/utils/dynamicNutritionTarget';
import { foodDayKeyRange } from '@/utils/foodDay';
import { progressionRules } from '@/utils/rules/progression';
import { parseSetPrescription } from '@/utils/setPrescription';
import {
  parseTrainingDecisionSnapshot,
  serializeTrainingDecisionSnapshot,
  TRAINING_DECISIONS,
  type TrainingDecision,
  type TrainingDecisionSnapshot,
} from '@/utils/trainingWeekDecision';
import {
  calculateTrendWeightSeries,
  TREND_WEIGHT_WARMUP_DAYS,
  trendWeightAtOrBefore,
} from '@/utils/trendWeight';
import { storedWeightToKg } from '@/utils/unitConversion';
import { hasWeeklyActivity, weeklyReviewHalves } from '@/utils/weeklyReviewEmptyState';
import { weeklyReviewPeriod } from '@/utils/weeklyReviewPeriod';
import {
  consistencySuggestion,
  decidedWeeksSinceLighter,
  goalVerdicts,
  isSelfInitiatedDeload,
  recommendTrainingWeek,
} from '@/utils/weeklyTrainingRecommendation';
import { widgetEvents } from '@/utils/widgetEvents';
import { isPerformedWorkoutSet, isWarmupSet } from '@/utils/workoutSetCompletion';

import { ExerciseGoalService } from './ExerciseGoalService';
import { NutritionGoalService } from './NutritionGoalService';
import { NutritionService } from './NutritionService';
import {
  nutritionTargetMode,
  type NutritionTargets,
  NutritionTargetService,
} from './NutritionTargetService';
import { SettingsService } from './SettingsService';
import { UserMetricService } from './UserMetricService';
import { WorkoutAnalytics } from './WorkoutAnalytics';
import { WorkoutProgressionService } from './WorkoutProgressionService';
import { WorkoutService } from './WorkoutService';

export type WeeklyNutritionRecommendation = {
  targets: NutritionTargets;
  usedEmpiricalData: boolean;
  foodDays: number;
  weightDays: number;
  canApply: boolean;
  expenditure?: number;
  trendChangeKg?: number;
  minimumCalories?: number;
  minimumCaloriesDisabled?: boolean;
};

export const MIN_WEEKLY_FOOD_DAYS = progressionRules.weeklyReview.minFoodDays;

export const MIN_WEEKLY_WEIGHT_ENTRIES = progressionRules.weeklyReview.minWeightEntries;

export type WeeklyNutritionEvidence = {
  foodDays: number;
  weightDays: number;
};

export type WeeklyEvidenceGaps = {
  foodDay: number | null;
  weightDay: number | null;
};

const trainingReviewedAtFor = (reviews: readonly WeeklyReview[], periodEnd: number) =>
  reviews.find((row) => row.periodEnd === periodEnd && row.trainingReviewedAt)?.trainingReviewedAt;

export type WeeklyActivity = {
  workouts: number;
  foodLogs: number;
  weighIns: number;
  everWorkout: boolean;
  everFood: boolean;
};

export type TrainingReviewChoice = { decision: TrainingDecision } & Pick<
  TrainingDecisionSnapshot,
  'recommended' | 'reasons' | 'goals'
>;

type ReviewDecisionCommon = { period: ReturnType<typeof weeklyReviewPeriod> };

export type WeeklyReviewDecisionInput =
  | (ReviewDecisionCommon & {
      section: 'training';
      goalId?: string;
      training: TrainingReviewChoice;
    })
  | (ReviewDecisionCommon & {
      section: 'nutrition';
      goalId: string;
      decision: 'keep';
      recommendation?: WeeklyNutritionRecommendation;
      accepted?: NutritionTargets;
    })
  | (ReviewDecisionCommon & {
      section: 'nutrition';
      goalId: string;
      decision: 'apply';
      recommendation: WeeklyNutritionRecommendation;
      accepted: NutritionTargets;
    });

export type WeeklyReviewStatus = {
  ready: boolean;
  reviewed: boolean;
  next: number;
  start: number;
  end: number;
};

export class WeeklyReviewService {
  static async loadStatus(now: Date): Promise<WeeklyReviewStatus> {
    const [weekday, focus, goal, intuitive, reviews] = await Promise.all([
      SettingsService.get(SETTINGS.reviewWeekday),
      SettingsService.get(SETTINGS.trackingFocus),
      NutritionGoalService.getCurrent(),
      SettingsService.get(SETTINGS.intuitiveEatingMode),
      this.history(),
    ]);
    const period = weeklyReviewPeriod(now, weekday);
    const activity = await this.weekActivity(period.start, period.end);
    const hadWeek = hasWeeklyActivity(activity, focus);
    const review = reviews.find(
      (row) => row.periodEnd === period.end && (row.nutritionGoalId ?? null) === (goal?.id ?? null)
    );
    const halves = weeklyReviewHalves(focus, {
      everWorkout: activity.everWorkout,
      hasGoal: !!goal,
      intuitive,
    });
    const trainingDone =
      !halves.training ||
      reviews.some((row) => row.periodEnd === period.end && !!row.trainingReviewedAt);
    const nutritionDone = !halves.nutrition || !!review?.nutritionReviewedAt;
    const reviewed = trainingDone && nutritionDone;
    return {
      ready: hadWeek && !reviewed,
      reviewed: hadWeek && reviewed,
      next: period.next,
      start: period.start,
      end: period.end,
    };
  }

  static async weekActivity(start: number, end: number): Promise<WeeklyActivity> {
    const foodWeek = foodDayKeyRange(
      utcDayKeyFromLocalDate(new Date(start)),
      utcDayKeyFromLocalDate(new Date(end)),
      { inclusiveEnd: false }
    );
    const [workouts, foodLogs, weighIns, everWorkout, everFood] = await Promise.all([
      database
        .get('workout_logs')
        .query(
          Q.where('completed_at', Q.gte(start)),
          Q.where('completed_at', Q.lt(end)),
          Q.where('deleted_at', Q.eq(null))
        )
        .fetchCount(),
      database
        .get<NutritionLog>('nutrition_logs')
        .query(...dayRangeClauses(foodWeek), Q.where('deleted_at', Q.eq(null)))
        .fetch(),
      database
        .get('user_metrics')
        .query(
          Q.where('type', 'weight'),
          Q.where('date', Q.gte(start)),
          Q.where('date', Q.lt(end)),
          Q.where('deleted_at', Q.eq(null))
        )
        .fetchCount(),
      database
        .get('workout_logs')
        .query(Q.where('completed_at', Q.notEq(null)), Q.where('deleted_at', Q.eq(null)))
        .fetchCount(),
      database
        .get('nutrition_logs')
        .query(Q.where('deleted_at', Q.eq(null)))
        .fetchCount(),
    ]);
    return {
      workouts,
      foodLogs: foodWeek.filterRecords(foodLogs).length,
      weighIns,
      everWorkout: everWorkout > 0,
      everFood: everFood > 0,
    };
  }

  static history(): Promise<WeeklyReview[]> {
    return database
      .get<WeeklyReview>('weekly_reviews')
      .query(Q.where('deleted_at', Q.eq(null)), Q.sortBy('period_end', Q.desc))
      .fetch();
  }
  static async overview(reviewId?: string, reviewDay?: Date) {
    const [weekday, focus] = await Promise.all([
      SettingsService.get(SETTINGS.reviewWeekday),
      SettingsService.get(SETTINGS.trackingFocus),
    ]);
    const saved = reviewId
      ? await database.get<WeeklyReview>('weekly_reviews').find(reviewId)
      : undefined;
    const period = saved
      ? {
          start: saved.periodStart,
          end: saved.periodEnd,
          next: localDayKeyPlusCalendarDays(saved.periodEnd, 7),
          timezone: saved.timezone,
        }
      : weeklyReviewPeriod(reviewDay ?? new Date(), weekday);
    const isLatestPeriod = !saved && period.end === weeklyReviewPeriod(new Date(), weekday).end;
    const savedGoal = saved?.nutritionGoalId
      ? await database
          .get<NutritionGoal>('nutrition_goals')
          .find(saved.nutritionGoalId)
          .catch(() => null)
      : null;
    const goal = saved ? savedGoal : await NutritionGoalService.getCurrent();
    const [reviews, intuitive, workouts, upcoming, activity] = await Promise.all([
      this.history(),
      SettingsService.get(SETTINGS.intuitiveEatingMode),
      database
        .get<WorkoutLog>('workout_logs')
        .query(
          Q.where('completed_at', Q.gte(period.start)),
          Q.where('completed_at', Q.lt(period.end)),
          Q.where('deleted_at', Q.eq(null))
        )
        .fetch(),
      WorkoutTodayRepository.upcoming(),
      this.weekActivity(period.start, period.end),
    ]);
    const review =
      saved ??
      reviews.find(
        (row) =>
          row.periodEnd === period.end && (row.nutritionGoalId ?? null) === (goal?.id ?? null)
      ) ??
      null;
    const details = await Promise.all(
      workouts.map((workout) => WorkoutService.getWorkoutWithDetails(workout.id))
    );
    const workingSets = details
      .flatMap((detail) => detail.sets)
      .filter((set) => isPerformedWorkoutSet(set) && !isWarmupSet(set));
    const records = (
      await Promise.all(workouts.map((workout) => WorkoutAnalytics.detectPersonalRecords(workout)))
    ).flat();
    const hasTrainedBefore = activity.everWorkout;
    const halves = weeklyReviewHalves(focus, {
      everWorkout: hasTrainedBefore,
      hasGoal: !!goal,
      intuitive,
    });
    const next = upcoming.find((row) => !row.completedToday);
    const trainingRow = reviews.find((row) => row.periodEnd === period.end && row.trainingDecision);
    const trainingDecision = trainingRow
      ? parseTrainingDecisionSnapshot(trainingRow.trainingJson)
      : null;
    const comebackState = await SettingsService.get(SETTINGS.comebackState);
    const trainingEvidence = await this.trainingEvidence({
      period,
      workouts,
      details,
      workingSets,
      activity,
      reviews,
      comebackStartedAt: comebackState.startedAt,
    });
    const comebackRamp = tracksWorkouts(comebackState.track)
      ? currentWorkoutRamp(comebackState, localDayStartMs(new Date()))
      : null;
    const trainingOpen =
      !saved && trainingReviewedAtFor(reviews, period.end) == null && Date.now() < period.next;
    const targets =
      next && !comebackRamp && (trainingDecision?.decision ?? 'progress') === 'progress'
        ? await WorkoutProgressionService.projectTemplate(next.template.id)
        : [];
    const current = goal
      ? await NutritionTargetService.resolve(goal, saved ? new Date(saved.periodEnd) : new Date())
      : null;
    const { nutrition, evidence, trendWeight, gaps } =
      goal && !intuitive
        ? await this.nutritionEvidence(goal, period, review)
        : {
            nutrition: null,
            evidence: { foodDays: 0, weightDays: 0 },
            trendWeight: null,
            gaps: { foodDay: null, weightDay: null },
          };
    let accepted: NutritionTargets | null = null;
    if (review?.acceptedJson) {
      try {
        const snapshot = JSON.parse(review.acceptedJson) as NutritionTargets;
        NutritionTargetService.validateTargets(snapshot);
        accepted = snapshot;
      } catch {}
    }

    return {
      period,
      periodEnded: Date.now() >= period.next,
      weekday,
      review,
      reviews,
      goal,
      current,
      nutrition,
      evidence,
      gaps,
      accepted,
      trendWeight,
      intuitive,
      activity,
      isLatestPeriod,
      training: {
        reviewedAt: trainingReviewedAtFor(reviews, period.end),
        workouts,
        workingSets: workingSets.length,
        volume: workouts.reduce((sum, workout) => sum + (workout.totalVolume ?? 0), 0),
        records,
        targets,
        next,
        decision: trainingDecision,
        proposal: trainingEvidence.proposal,
        consistencySuggestion: trainingEvidence.suggestion,
        canDecide: trainingOpen && hasTrainedBefore,
      },
      ready:
        (halves.training && trainingReviewedAtFor(reviews, period.end) == null) ||
        (halves.nutrition && !review?.nutritionReviewedAt),
    };
  }

  private static async trainingEvidence(input: {
    period: ReturnType<typeof weeklyReviewPeriod>;
    workouts: WorkoutLog[];
    details: Awaited<ReturnType<typeof WorkoutService.getWorkoutWithDetails>>[];
    workingSets: { repsInReserve: number; rirRecorded?: boolean }[];
    activity: WeeklyActivity;
    reviews: readonly WeeklyReview[];
    comebackStartedAt: number | null;
  }): Promise<{
    proposal: Pick<TrainingDecisionSnapshot, 'recommended' | 'reasons' | 'goals'>;
    suggestion: ReturnType<typeof consistencySuggestion>;
  }> {
    const { period, workouts, details, workingSets, activity, reviews, comebackStartedAt } = input;
    const [goals, windows, previousWeek] = await Promise.all([
      ExerciseGoalService.getActiveGoals(),
      TrainingWeekRepository.lighterWeekWindows(),
      this.weekActivity(localDayKeyPlusCalendarDays(period.start, -7), period.start),
    ]);
    const consistencyGoal = goals.find(
      (goal) => goal.goalType === 'consistency' && goal.targetSessionsPerWeek != null
    );
    const oneRm = await Promise.all(
      goals
        .filter((goal) => goal.goalType === '1rm' && goal.exerciseId)
        .map(async (goal) => ({
          goalId: goal.id,
          exerciseId: goal.exerciseId!,
          exerciseName: goal.exerciseNameSnapshot ?? '',
          targetDate: goal.targetDate,
          projection: await ExerciseGoalService.evaluate1rmGoal(goal, {
            excludeWindows: windows,
          }).catch(() => null),
        }))
    );
    const verdicts = goalVerdicts({
      workoutsThisWeek: workouts.length,
      consistency: consistencyGoal
        ? { goalId: consistencyGoal.id, target: consistencyGoal.targetSessionsPerWeek! }
        : null,
      oneRm,
    });
    const deloaded = new Set<string>();
    for (const detail of details) {
      for (const set of detail.sets) {
        const explanation = parseSetPrescription(set.prescriptionJson)?.explanation;
        if (isSelfInitiatedDeload(explanation)) {
          deloaded.add(set.exerciseId);
        }
      }
    }

    const rated = workingSets.filter((set) => set.rirRecorded);
    const { decision, reasons } = recommendTrainingWeek({
      workoutsThisWeek: workouts.length,
      everWorkout: activity.everWorkout,
      deloadedExercises: deloaded.size,
      ratedSets: rated.length,
      averageRir: rated.length
        ? rated.reduce((sum, set) => sum + set.repsInReserve, 0) / rated.length
        : null,
      goals: verdicts,
      decidedWeeksSinceLighter: decidedWeeksSinceLighter(reviews, comebackStartedAt),
    });
    return {
      proposal: { recommended: decision, reasons, goals: verdicts },
      suggestion: consistencyGoal
        ? consistencySuggestion(
            workouts.length,
            previousWeek.workouts,
            consistencyGoal.targetSessionsPerWeek!
          )
        : null,
    };
  }

  private static async nutritionEvidence(
    goal: NutritionGoal,
    period: ReturnType<typeof weeklyReviewPeriod>,
    review: WeeklyReview | null
  ): Promise<{
    nutrition: WeeklyNutritionRecommendation | null;
    evidence: WeeklyNutritionEvidence;
    trendWeight: number | null;
    gaps: WeeklyEvidenceGaps;
  }> {
    let nutrition: WeeklyNutritionRecommendation | null = null;
    let trendWeight: number | null = null;
    let gaps: WeeklyEvidenceGaps = { foodDay: null, weightDay: null };
    const lastDay = new Date(localDayKeyPlusCalendarDays(period.end, -1));
    const [logs, weights, proposed] = await Promise.all([
      NutritionService.getNutritionLogsForDateRange(new Date(period.start), lastDay),
      UserMetricService.getMetricsHistory('weight', {
        startDate: localDayKeyPlusCalendarDays(period.start, -TREND_WEIGHT_WARMUP_DAYS),
        endDate: period.end - 1,
      }),
      resolveWeeklyRecommendation(goal, lastDay),
    ]);
    const startKey = utcDayKeyFromLocalDate(new Date(period.start));
    const endKey = utcDayKeyFromLocalDate(new Date(period.end));
    const points = await Promise.all(
      weights.map(async (weight) => {
        const data = await weight.getDecrypted();
        return {
          date: utcNormalizedDayKey(weight.date, weight.timezone),
          value: storedWeightToKg(data.value, data.unit),
        };
      })
    );
    const weightDayKeys = new Set(
      points
        .filter((point) => point.date >= startKey && point.date < endKey)
        .map((point) => point.date)
    );
    const weightDays = weightDayKeys.size;
    const { effectiveDayKeys: foodDayKeys } = await getNutritionDayCoverage(logs, {
      range: foodDayKeyRange(startKey, utcDayKeyFromLocalDate(lastDay)),
    });
    const foodDays = foodDayKeys.size;
    const evidence = { foodDays, weightDays };
    const days = Array.from({ length: 7 }, (_, offset) =>
      localDayKeyPlusCalendarDays(period.start, offset)
    ).filter((day) => day < period.end);
    const keyOf = (day: number) => utcDayKeyFromLocalDate(new Date(day));
    gaps = {
      foodDay:
        foodDays < MIN_WEEKLY_FOOD_DAYS
          ? (days.find((day) => !foodDayKeys.has(keyOf(day))) ?? null)
          : null,
      weightDay:
        weightDays < MIN_WEEKLY_WEIGHT_ENTRIES
          ? ([...days].reverse().find((day) => !weightDayKeys.has(keyOf(day))) ?? null)
          : null,
    };
    const series = calculateTrendWeightSeries(points);
    trendWeight = trendWeightAtOrBefore(series, utcDayKeyFromLocalDate(lastDay))?.value ?? null;
    const weekStartTrend = trendWeightAtOrBefore(series, startKey - 1)?.value ?? null;
    if (proposed) {
      nutrition = {
        targets: proposed,
        usedEmpiricalData: proposed.usedEmpiricalData,
        expenditure: proposed.tdee,
        trendChangeKg:
          trendWeight != null && weekStartTrend != null ? trendWeight - weekStartTrend : undefined,
        foodDays,
        weightDays,
        minimumCalories: proposed.minimumCalories,
        minimumCaloriesDisabled: proposed.minimumCaloriesDisabled,
        canApply:
          foodDays >= MIN_WEEKLY_FOOD_DAYS &&
          weightDays >= MIN_WEEKLY_WEIGHT_ENTRIES &&
          trendWeight != null,
      };
    }

    if (review?.recommendationJson) {
      try {
        const snapshot = JSON.parse(review.recommendationJson) as WeeklyNutritionRecommendation;
        NutritionTargetService.validateTargets(snapshot.targets);
        if (
          typeof snapshot.canApply === 'boolean' &&
          typeof snapshot.usedEmpiricalData === 'boolean' &&
          Number.isFinite(snapshot.foodDays) &&
          Number.isFinite(snapshot.weightDays)
        ) {
          nutrition = snapshot;
        }
      } catch {}
    }

    return { nutrition, evidence, trendWeight, gaps };
  }

  static async decide(input: WeeklyReviewDecisionInput): Promise<string> {
    if (input.section === 'training' && !TRAINING_DECISIONS.includes(input.training.decision)) {
      throw new Error('A training decision is required');
    }

    const shapesTheWeek = input.section === 'training' || input.decision === 'apply';
    if (shapesTheWeek && Date.now() >= input.period.next) {
      throw new Error('This review has ended; refresh the review');
    }

    if (
      input.section === 'nutrition' &&
      input.decision === 'apply' &&
      !input.recommendation.canApply
    ) {
      throw new Error('More logged data is required');
    }

    if (input.section === 'nutrition' && input.accepted) {
      NutritionTargetService.validateTargets(input.accepted);
    }

    const id = await database.write(async () => {
      const reviews = await this.history();
      const existing = reviews.find(
        (row) =>
          row.periodEnd === input.period.end &&
          (row.nutritionGoalId ?? null) === (input.goalId ?? null)
      );
      if (
        input.section === 'training' ? existing?.trainingReviewedAt : existing?.nutritionReviewedAt
      ) {
        return existing!.id;
      }

      const goal =
        input.section === 'nutrition'
          ? await database.get<NutritionGoal>('nutrition_goals').find(input.goalId)
          : null;
      if (goal && (goal.deletedAt || goal.effectiveUntil != null)) {
        throw new Error('Goal has changed; refresh the review');
      }

      const applied =
        input.section === 'nutrition' && input.decision === 'apply' && goal
          ? { goal, targets: input.accepted }
          : null;
      if (applied && nutritionTargetMode(applied.goal) !== 'weekly') {
        throw new Error('Switch to weekly targets before applying');
      }

      const from = localDayKeyPlusCalendarDays(localDayStartMs(new Date()), 1);
      const periods = applied
        ? await database
            .get<NutritionTargetPeriod>('nutrition_target_periods')
            .query(Q.where('nutrition_goal_id', applied.goal.id), Q.where('deleted_at', Q.eq(null)))
            .fetch()
        : [];
      const now = Date.now();
      const populate = (record: WeeklyReview) => {
        if (!existing) {
          record.trainingReviewedAt = trainingReviewedAtFor(reviews, input.period.end);
        }

        record.periodStart = input.period.start;
        record.periodEnd = input.period.end;
        record.timezone = input.period.timezone;
        record.nutritionGoalId = input.goalId;
        if (input.section === 'training') {
          record.trainingReviewedAt = now;
          record.trainingDecision = input.training.decision;
          record.trainingJson = serializeTrainingDecisionSnapshot({
            ...input.training,
            window: { from: now, until: input.period.next },
          });
        } else {
          record.nutritionReviewedAt = now;
          record.nutritionDecision = input.decision;
          record.recommendationJson = input.recommendation
            ? JSON.stringify(input.recommendation)
            : undefined;
          record.acceptedJson = input.accepted ? JSON.stringify(input.accepted) : undefined;
        }

        record.updatedAt = now;
        if (!existing) {
          record.createdAt = now;
        }
      };

      let reviewId = '';
      await commitPrepared(database, [...(existing ? [existing] : []), ...periods], () => {
        const review = existing
          ? existing.prepareUpdate(populate)
          : database.get<WeeklyReview>('weekly_reviews').prepareCreate(populate);
        const operations: Model[] = [review];
        if (applied) {
          operations.push(
            ...periods
              .filter((row) => row.effectiveUntil == null || row.effectiveUntil > from)
              .map((row) =>
                row.prepareUpdate((record) => {
                  record.effectiveUntil = Math.max(from, record.effectiveFrom);
                  record.updatedAt = now;
                })
              ),
            NutritionTargetService.preparePeriod(
              applied.goal.id,
              applied.targets,
              from,
              now,
              review.id
            )
          );
        }

        reviewId = review.id;
        return operations;
      });
      return reviewId;
    });
    widgetEvents.emitNutritionWidgetUpdate();
    return id;
  }
}
