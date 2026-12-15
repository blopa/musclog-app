import { readFileSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '..', '..', '..');

function code(...segments: string[]): string {
  return readFileSync(join(root, ...segments), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

const CALLS_DAILY_SUMMARY = /\buseDailyNutritionSummary\s*\(/;
const CALLS_RECENT_FOODS = /\buseNutritionLogs\s*\(/;
const CALLS_WORKOUT_HISTORY = /\buseWorkoutHistory\s*\(/;

describe('home screen subscription ownership', () => {
  it('subscribes exactly once to daily nutrition, recent foods, and recent workouts in the shell hook', () => {
    const shell = code('components', 'home', 'useHomeShell.tsx');

    expect([...shell.matchAll(new RegExp(CALLS_DAILY_SUMMARY, 'g'))]).toHaveLength(1);
    expect([...shell.matchAll(new RegExp(CALLS_RECENT_FOODS, 'g'))]).toHaveLength(1);
    expect([...shell.matchAll(new RegExp(CALLS_WORKOUT_HISTORY, 'g'))]).toHaveLength(1);
  });

  it.each([
    ['HomeScreen', join('app', 'app', '(tabs)', 'index.tsx')],
    ['BothHome', join('components', 'home', 'BothHome.tsx')],
    ['WorkoutsHome', join('components', 'home', 'WorkoutsHome.tsx')],
    ['NutritionHome', join('components', 'home', 'NutritionHome.tsx')],
  ])('%s takes the data it needs rather than re-subscribing', (_name, path) => {
    const source = code(path);
    expect(source).not.toMatch(CALLS_DAILY_SUMMARY);
    expect(source).not.toMatch(CALLS_RECENT_FOODS);
    expect(source).not.toMatch(CALLS_WORKOUT_HISTORY);
  });

  it.each([
    ['DailyHomeSummary', join('components', 'home', 'DailyHomeSummary.tsx')],
    ['DailyHomeFooter', join('components', 'home', 'DailyHomeFooter.tsx')],
  ])('%s takes the day it needs rather than re-subscribing', (_name, path) => {
    expect(code(path)).not.toMatch(CALLS_DAILY_SUMMARY);
  });
});
