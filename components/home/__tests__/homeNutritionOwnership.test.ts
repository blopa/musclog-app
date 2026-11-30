import { readFileSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '..', '..', '..');

function code(...segments: string[]): string {
  return readFileSync(join(root, ...segments), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

const CALLS_THE_HOOK = /\buseDailyNutritionSummary\s*\(/;

describe('home screen daily-nutrition ownership', () => {
  it('subscribes exactly once, at the route level', () => {
    const screen = code('app', 'app', '(tabs)', 'index.tsx');

    expect([...screen.matchAll(new RegExp(CALLS_THE_HOOK, 'g'))]).toHaveLength(1);
  });

  it.each([
    ['DailyHomeSummary', join('components', 'home', 'DailyHomeSummary.tsx')],
    ['DailyHomeFooter', join('components', 'home', 'DailyHomeFooter.tsx')],
  ])('%s takes the day it needs rather than re-subscribing', (_name, path) => {
    expect(code(path)).not.toMatch(CALLS_THE_HOOK);
  });
});
