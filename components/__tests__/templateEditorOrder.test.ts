import fs from 'fs';
import path from 'path';

const source = fs.readFileSync(
  path.join(__dirname, '..', 'modals', 'CreateWorkoutModal.tsx'),
  'utf8'
);

const position = (key: string) => {
  const index = source.indexOf(`t('${key}')`);
  expect(index).toBeGreaterThan(-1);
  return index;
};

describe('workout template editor section order', () => {
  it('puts Exercises directly after the name and before type, icon, insights and routine', () => {
    const order = [
      'createWorkout.essentials',
      'createWorkout.exercises',
      'createWorkout.workoutType',
      'createWorkout.routine',
    ].map(position);

    expect(order).toEqual([...order].sort((a, b) => a - b));
  });
});

describe('selected type and icon tiles', () => {
  it.each(['CreateWorkoutModal.tsx', 'CreateEditPlanModal.tsx'])(
    '%s draws them in the on-accent ink so they stay readable on the accent fill',
    (file) => {
      const modal = fs.readFileSync(path.join(__dirname, '..', 'modals', file), 'utf8');

      expect(modal).toContain('theme.colors.text.onAccent');
      expect(modal).not.toMatch(/(isSelected|selected|undefined) \? theme\.colors\.text\.primary/);
    }
  );
});
