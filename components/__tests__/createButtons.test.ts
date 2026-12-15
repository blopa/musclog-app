import { readFileSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '..', '..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');

const CREATE_BUTTON = /<HeaderCreateButton\s+label=\{t\('([^']+)'\)\}/g;

const labelsIn = (source: string) => [...source.matchAll(CREATE_BUTTON)].map((match) => match[1]);

describe('visible create buttons', () => {
  it('MyMealsModal has the new-meal button in the header and a secondary one on the empty state', () => {
    const source = read('components/modals/MyMealsModal.tsx');
    expect(labelsIn(source)).toEqual(['meals.newMeal']);
    expect(source).toContain("!searchQuery.trim() && activeFilter === 'all'");
    expect(source).toMatch(/<EmptyStateCard[\s\S]*buttonLabel=\{t\('meals\.newMeal'\)\}/);
  });

  it('MyMealsModal offers to create the searched name when nothing matches', () => {
    const source = read('components/modals/MyMealsModal.tsx');
    expect(source).toContain("searchQuery.trim() && activeFilter === 'all'");
    expect(source).toContain("t('foodSearch.createNamed', { name: searchQuery.trim() })");
    expect(source).toContain('initialName={createMealName}');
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

  it('AI custom prompts modal has the add button in the header and on the empty state', () => {
    const source = read('components/modals/AiCustomPromptsModal.tsx');
    expect(labelsIn(source)).toEqual(['settings.aiSettings.addPrompt']);
    expect(source).toMatch(
      /<EmptyStateCard[\s\S]*buttonLabel=\{t\('settings\.aiSettings\.addPrompt'\)\}/
    );
    expect(source).not.toContain('common.a11y.add');
  });

  it('goals management has the new-goal button in the header', () => {
    const source = read('components/modals/GoalsManagementModal.tsx');
    expect(labelsIn(source)).toEqual(['goalsManagement.newGoal']);
    expect(source).toContain('onPress={handleNewGoal}');
    expect(source).toContain('onCreateGoal={handleNewGoal}');
    expect(source).toContain('onNewGoal={handleNewGoal}');
  });

  it('goal tab empty states create the first goal through their create handler', () => {
    const nutrition = read('components/modals/NutritionGoalsTabContent.tsx');
    expect(nutrition).toMatch(
      /<EmptyStateCard[\s\S]*buttonLabel=\{t\('goalsManagement\.newGoal'\)\}[\s\S]*onButtonPress=\{onCreateGoal\}/
    );
    const fitness = read('components/modals/FitnessGoalsTabContent.tsx');
    expect(fitness).toMatch(
      /<EmptyStateCard[\s\S]*buttonLabel=\{t\('goalsManagement\.newGoal'\)\}[\s\S]*onButtonPress=\{onNewGoal\}/
    );
  });

  it('body metrics history has the new-metric button in the header', () => {
    const source = read('components/modals/BodyMetricsHistoryModal.tsx');
    expect(labelsIn(source)).toEqual(['bodyMetrics.header.newMetric']);
  });

  it('food search has its create-food action in the header as the shared header create button', () => {
    const source = read('components/modals/FoodSearchModal.tsx');
    expect(labelsIn(source)).toEqual(['foodSearch.createFood']);
  });

  it('the shared header create button is a text button, not a filled one', () => {
    const source = read('components/theme/HeaderCreateButton.tsx');
    expect(source).toContain("from '@/components/theme/TextButton'");
    expect(source).not.toContain("from '@/components/theme/Button'");
  });

  it('data log modal shows its one create action in the header, with no create menu', () => {
    const source = read('components/modals/DataLogModal.tsx');
    expect(source).toContain('<HeaderCreateButton label={createAction.title}');
    expect(source).toContain('onButtonPress={createAction.onPress}');
    expect(source).not.toContain('showCreateMenu');
    expect(source).not.toContain('MenuButton');
  });

  it('cycle history empty state logs a past period', () => {
    const source = read('components/cycle/PeriodHistoryList.tsx');
    expect(source).toMatch(/<EmptyStateCard[\s\S]*onButtonPress=\{onLogPast\}/);
    const screen = read('app/app/(tabs)/cycle.tsx');
    expect(screen).toContain("onLogPast={() => setPanel({ kind: 'period', mode: 'past' })}");
    expect(screen).toContain("accessibilityLabel={t('cycle.actions.logPastPeriod')}");
  });

  it('Home does not put a plus on the link that only opens the workouts screen', () => {
    const source = read('components/home/HomeRecentWorkouts.tsx');
    expect(source).toContain(
      "<TextButton label={t('startWorkout.label')} onPress={onStartWorkout} />"
    );
    expect(source).not.toMatch(/\bPlus\b/);
  });

  it('Home hides the start link while the start workout tile is on screen', () => {
    const source = read('components/home/HomeRecentWorkouts.tsx');
    expect(source).toMatch(/\{showStartWorkoutLink \? \(\s*<TextButton/);
    const body = read('components/home/HomeBody.tsx');
    expect(body).toContain('useReconciledHomeActions(homeActions)');
    expect(body).toMatch(
      /showStartWorkoutLink=\{!reconciledActions\.includes\('start_workout'\)\}/
    );
  });

  it('the weight card on Profile opens a new weigh-in', () => {
    const source = read('app/app/(tabs)/profile.tsx');
    expect(source).toContain(
      "action: { label: t('profile.logWeight'), onPress: () => setMetricsSheet('weighIn') }"
    );
    expect(source).toContain('weighIn: AddUserMetricEntryModal');
  });
});
