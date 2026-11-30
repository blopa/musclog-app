import { readFileSync } from 'fs';
import { join } from 'path';

const read = (path: string) => readFileSync(join(__dirname, '../..', path), 'utf8');

describe('the app lock reaches every surface that shows cycle records', () => {
  it.each(['components/theme/Modal.tsx', 'components/theme/Modal.ios.tsx'])(
    '%s draws the lock overlay inside the modal window',
    (file) => {
      expect(read(file)).toContain('<AppLockOverlay />');
    }
  );

  it('hides the Progress cycle chart while the cycle area is locked', () => {
    expect(read('components/progress/MenstrualPerformanceChart.tsx')).toContain(
      "isLocked('cycle')"
    );
  });

  it('renders the cycle screen’s sheets inside its lock gate', () => {
    const screen = read('app/app/(tabs)/cycle.tsx');
    expect(screen.indexOf('{renderPanel()}')).toBeGreaterThan(
      screen.indexOf('<AreaLockGate area="cycle">')
    );
    expect(screen.indexOf('{renderPanel()}')).toBeLessThan(screen.indexOf('</AreaLockGate>'));
  });

  it('keeps the workout session free of cycle observations', () => {
    expect(read('components/workout/WorkoutSessionInsights.tsx')).not.toMatch(
      /useMenstrualCycle|useCycleInsights/
    );
  });
});

describe('each lockable area gates all of its screens', () => {
  const gated: [string, string][] = [
    ['app/app/(tabs)/cycle.tsx', 'area="cycle"'],
    ['app/app/(tabs)/progress.tsx', 'area="progress"'],
    ['app/app/(tabs)/nutrition/food.tsx', 'area="nutrition"'],
    ['app/app/(tabs)/weekly-review.tsx', 'area={WEEKLY_REVIEW_LOCK_AREAS}'],
    ['app/app/year-in-review.tsx', 'area={YEAR_IN_REVIEW_LOCK_AREAS}'],
    ['app/app/(tabs)/workout/workouts.tsx', 'area="workout"'],
    ['app/app/workout/workout-session.tsx', 'area="workout"'],
    ['app/app/workout/workout-summary.tsx', 'area="workout"'],
    ['app/app/workout/rest-timer.tsx', 'area="workout"'],
    ['app/app/workout/rest-over.tsx', 'area="workout"'],
    ['app/app/workout/exercise-transition.tsx', 'area="workout"'],
  ];

  it.each(gated)('%s is wrapped in <AreaLockGate %s>', (file, prop) => {
    const source = read(file);
    expect(source).toContain(`<AreaLockGate ${prop}>`);
    expect(source).toContain('</AreaLockGate>');
  });

  it('gates every screen file in app/app/workout', () => {
    const { readdirSync } = jest.requireActual('fs') as typeof import('fs');
    for (const folder of ['app/app/workout', 'app/app/(tabs)/workout']) {
      const files = readdirSync(join(__dirname, '../..', folder)).filter(
        (name) => name.endsWith('.tsx') && !name.endsWith('.web.tsx')
      );
      for (const name of files) {
        expect(read(`${folder}/${name}`)).toContain('<AreaLockGate');
      }
    }
  });

  it('weekly review holds both the workout and the nutrition lock', () => {
    expect(read('app/app/(tabs)/weekly-review.tsx')).toMatch(
      /WEEKLY_REVIEW_LOCK_AREAS = \['workout', 'nutrition'\]/
    );
  });
});
