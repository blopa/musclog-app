import { unsafeExecuteSql } from '@nozbe/watermelondb/Schema/migrations';

import exercisesData from '@/data/legacyExercisesData.json';

// NOTE: unsafeExecuteSql is silently ignored on the web (LokiJS) adapter.
// If this migration is needed on web, a JS-based fallback must be added separately.

const now = Date.now();

const esc = (s: string) => s.replace(/'/g, "''");

const dataUpdateSteps = exercisesData.map((ex) =>
  unsafeExecuteSql(
    `UPDATE exercises SET muscle_group = '${esc(ex.muscleGroup)}', equipment_type = '${esc(ex.equipmentType)}', mechanic_type = '${esc(ex.mechanicType)}', load_multiplier = ${ex.loadMultiplier}, order_index = ${ex.exerciseIndex - 1}, updated_at = ${now} WHERE id = '${ex.exerciseIndex}' AND source = 'app';`
  )
);

const exerciseMuscleSteps = [
  unsafeExecuteSql(
    "DELETE FROM exercise_muscles WHERE exercise_id IN (SELECT id FROM exercises WHERE source = 'app');"
  ),
  ...exercisesData.flatMap((ex) =>
    (ex.targetMuscles ?? []).map((muscleName) =>
      unsafeExecuteSql(
        `INSERT INTO exercise_muscles (id, exercise_id, muscle_id, role, created_at, updated_at, _status, _changed) SELECT lower(hex(randomblob(16))), '${ex.exerciseIndex}', id, 'primary', ${now}, ${now}, 'created', '' FROM muscles WHERE name = '${esc(muscleName)}' AND deleted_at IS NULL;`
      )
    )
  ),
];

const migrationV18 = {
  toVersion: 18,
  steps: [
    unsafeExecuteSql(
      'CREATE TABLE IF NOT EXISTS "exercise_goals" ("id" primary key, "_changed", "_status", "exercise_id", "exercise_name_snapshot", "goal_type", "target_weight", "baseline_1rm", "target_sessions_per_week", "target_steps_per_day", "target_distance_m", "target_duration_s", "target_pace_ms_per_m", "target_date", "notes", "effective_until", "created_at", "updated_at", "deleted_at");'
    ),
    unsafeExecuteSql(
      'CREATE INDEX IF NOT EXISTS "exercise_goals__status" ON "exercise_goals" ("_status");'
    ),
    unsafeExecuteSql(
      'CREATE INDEX IF NOT EXISTS exercise_goals_exercise_id ON exercise_goals(exercise_id);'
    ),
    unsafeExecuteSql(
      'CREATE INDEX IF NOT EXISTS exercise_goals_goal_type ON exercise_goals(goal_type);'
    ),

    unsafeExecuteSql(
      "CREATE TEMP TABLE IF NOT EXISTS __exercise_seq_map AS SELECT id AS old_id, CAST(ROW_NUMBER() OVER (ORDER BY created_at ASC, rowid ASC) AS TEXT) AS new_id FROM exercises WHERE source = 'app';"
    ),
    unsafeExecuteSql(
      'UPDATE exercise_goals SET exercise_id = (SELECT new_id FROM __exercise_seq_map WHERE old_id = exercise_goals.exercise_id) WHERE exercise_goals.exercise_id IN (SELECT old_id FROM __exercise_seq_map);'
    ),
    unsafeExecuteSql(
      'UPDATE exercise_muscles SET exercise_id = (SELECT new_id FROM __exercise_seq_map WHERE old_id = exercise_muscles.exercise_id) WHERE exercise_muscles.exercise_id IN (SELECT old_id FROM __exercise_seq_map);'
    ),
    unsafeExecuteSql(
      'UPDATE workout_template_exercises SET exercise_id = (SELECT new_id FROM __exercise_seq_map WHERE old_id = workout_template_exercises.exercise_id) WHERE workout_template_exercises.exercise_id IN (SELECT old_id FROM __exercise_seq_map);'
    ),
    unsafeExecuteSql(
      'UPDATE workout_log_exercises SET exercise_id = (SELECT new_id FROM __exercise_seq_map WHERE old_id = workout_log_exercises.exercise_id) WHERE workout_log_exercises.exercise_id IN (SELECT old_id FROM __exercise_seq_map);'
    ),
    unsafeExecuteSql(
      'UPDATE exercises SET id = (SELECT new_id FROM __exercise_seq_map WHERE old_id = exercises.id) WHERE exercises.id IN (SELECT old_id FROM __exercise_seq_map);'
    ),
    unsafeExecuteSql('DROP TABLE IF EXISTS __exercise_seq_map;'),

    ...dataUpdateSteps,

    ...exerciseMuscleSteps,

    unsafeExecuteSql(
      "UPDATE exercises SET image_url = 'http://musclog.app/images/exercises/' || id || '.png' WHERE source = 'app';"
    ),
  ],
};

export default migrationV18;
