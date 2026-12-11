import { readFileSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '..', '..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');

const CREATE_BUTTON =
  /<Button\s+label=\{t\('([^']+)'\)\}\s+icon=\{Plus\}\s+iconPosition="left"\s+variant="accent"\s+size="sm"/g;

const labelsIn = (source: string) => [...source.matchAll(CREATE_BUTTON)].map((match) => match[1]);

describe('visible create buttons', () => {
  it('MyMealsModal has the new-meal button in the header and a secondary one on the empty state', () => {
    const source = read('components/modals/MyMealsModal.tsx');
    expect(labelsIn(source)).toEqual(['meals.newMeal']);
    expect(source).toContain("!searchQuery.trim() && activeFilter === 'all'");
    expect(source).toMatch(/label=\{t\('meals\.newMeal'\)\}[^/]*variant="secondary"/);
  });

  it('notes screen has the create button in the header once there are notes', () => {
    const source = read('app/app/(tabs)/notes.tsx');
    expect(labelsIn(source)).toContain('notes.form.createTitle');
    expect(source).toContain('notes.length > 0 ? (');
    expect(source).toContain('onButtonPress={() => setIsCreateVisible(true)}');
    expect(source).not.toContain('screenMenu');
  });

  it('ManageSupplementsModal has the add button in the header once there are supplements', () => {
    const source = read('components/modals/ManageSupplementsModal.tsx');
    expect(labelsIn(source)).toContain('settings.advancedSettings.addSupplement');
    expect(source).toContain('supplements.length > 0 ? (');
    expect(source).not.toContain('isMenuVisible');
  });

  it('Home does not put a plus on the link that only opens the workouts screen', () => {
    const source = read('components/home/HomeRecentWorkouts.tsx');
    expect(source).toContain(
      "<TextButton label={t('startWorkout.label')} onPress={onStartWorkout} />"
    );
    expect(source).not.toMatch(/\bPlus\b/);
  });

  it('the weight card on Profile opens a new weigh-in', () => {
    const source = read('app/app/(tabs)/profile.tsx');
    expect(source).toContain(
      "action: { label: t('profile.logWeight'), onPress: () => setMetricsSheet('weighIn') }"
    );
    expect(source).toContain('weighIn: AddUserMetricEntryModal');
  });
});
