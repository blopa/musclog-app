import foods from '../../../../data/usda_foundation_foods.json';

import type { DocumentRows, SyncRow } from '../../../../utils/cloud/documentRows';
import { MEAL_TYPE_ORDER } from '../../../../utils/mealTypes';

const DAY_MS = 86_400_000;
const FIRST_DAY = Date.UTC(2026, 0, 1);
const ID_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const FULL_NUTRIENTS =
  'sugar saturatedFat transFat unsaturatedFat zinc vitaminK vitaminC vitaminB12 vitaminA vitaminE thiamin selenium vitaminB6 pantothenicAcid niacin calcium iodine vitaminD manganese magnesium copper iron caffeine cholesterol phosphorus folate sodium riboflavin potassium'.split(
    ' '
  );
const LABEL_NUTRIENTS = ['sugar', 'saturatedFat', 'sodium'];

export class Dice {
  constructor(private state: number) {}

  next(): number {
    this.state = (this.state * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    return this.state / 4_294_967_296;
  }

  between(low: number, high: number): number {
    return Math.floor(low + this.next() * (high - low + 1));
  }

  pick<T>(from: readonly T[]): T {
    return from[this.between(0, from.length - 1)] as T;
  }

  id(): string {
    return Array.from({ length: 16 }, () => this.pick([...ID_ALPHABET])).join('');
  }
}

function nutrients(dice: Dice): Record<string, number> {
  const names = dice.next() < 0.3 ? FULL_NUTRIENTS : LABEL_NUTRIENTS;
  return Object.fromEntries(names.map((name) => [name, Number(dice.next().toPrecision(4))]));
}

export function diaryDay(dice: Dice, dayIndex: number, entries: number): DocumentRows {
  const midnight = FIRST_DAY + dayIndex * DAY_MS;
  const rows = Array.from({ length: entries }, (): SyncRow => {
    const food = dice.pick(foods);
    const eatenAt = midnight + dice.between(7 * 60, 22 * 60) * 60_000;

    return {
      id: dice.id(),
      food_id: dice.id(),
      type: dice.pick(MEAL_TYPE_ORDER),
      amount: dice.between(10, 400),
      logged_food_name: food.name,
      logged_calories: Number(food.kcal),
      logged_protein: Number(food.protein),
      logged_carbs: Number(food.carbs),
      logged_fat: Number(food.fat),
      logged_fiber: Number(food.fiber),
      logged_micros_json: JSON.stringify(nutrients(dice)),
      snapshot_basis: 'per_100g',
      date: eatenAt,
      timezone: '+01:00',
      created_at: eatenAt + dice.between(0, 90_000),
      updated_at: eatenAt + dice.between(90_000, 900_000),
    };
  });

  return { nutrition_logs: rows };
}

export function workoutSession(
  dice: Dice,
  dayIndex: number,
  exercises: number,
  setsEach: number
): DocumentRows {
  const startedAt = FIRST_DAY + dayIndex * DAY_MS + 18 * 3_600_000;
  const logId = dice.id();
  const stamps = (at: number) => ({ created_at: at, updated_at: at + dice.between(1_000, 90_000) });
  const logged = Array.from({ length: exercises }, (_, order) => ({
    id: dice.id(),
    workout_log_id: logId,
    exercise_id: `fx-${dice.pick(['Barbell_Bench_Press_-_Medium_Grip', 'Barbell_Squat', 'Lat_Pulldown', 'Dumbbell_Shoulder_Press', 'Romanian_Deadlift'])}`,
    template_exercise_id: dice.id(),
    exercise_order: order,
    ...stamps(startedAt),
  }));

  return {
    workout_logs: [
      {
        id: logId,
        template_id: dice.id(),
        workout_name: 'Upper body A',
        started_at: startedAt,
        completed_at: startedAt + 3_900_000,
        timezone: '+01:00',
        total_volume: dice.between(4_000, 12_000),
        calories_burned: dice.between(180, 420),
        exhaustion_level: 6,
        workout_score: 7,
        ...stamps(startedAt),
      },
    ],
    workout_log_exercises: logged,
    workout_log_sets: logged.flatMap((exercise, order) =>
      Array.from({ length: setsEach }, (_, set) => {
        const reps = dice.between(6, 12);
        const weight = dice.between(8, 40) * 2.5;
        return {
          id: dice.id(),
          log_exercise_id: exercise.id,
          reps,
          weight,
          partials: 0,
          rest_time_after: 120,
          reps_in_reserve: dice.between(0, 3),
          completion_status: 'performed',
          set_type: 'working',
          set_order: order * setsEach + set,
          adjustment_json: JSON.stringify({
            source: 'progression',
            field: 'weight',
            from: weight - 2.5,
            to: weight,
          }),
          prescription_json: JSON.stringify({ plan: { reps, weight }, workingSetCount: setsEach }),
          rir_recorded: true,
          ...stamps(startedAt + (order * setsEach + set) * 150_000),
        };
      })
    ),
  };
}
