import { readFileSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '..', '..', '..');

function source(...segments: string[]): string {
  return readFileSync(join(root, ...segments), 'utf8').replace(/\s+/g, ' ');
}

const SCREEN = join('app', 'app', '(tabs)', 'nutrition', 'food.tsx');
const HOOK = join('hooks', 'useResolvedDiaryLogs.ts');

describe('food screen loading gate', () => {
  it('takes resolved entries from useResolvedDiaryLogs and defines isScreenLoading as isLoading || isResolving', () => {
    const screen = source(SCREEN);

    expect(screen).toContain('useResolvedDiaryLogs(');
    expect(screen).toContain('isScreenLoading = isLoading || isResolving');
  });

  it('holds no resolving state of its own', () => {
    const screen = source(SCREEN);

    expect(screen).not.toContain('isResolvingRelations');
    expect(screen).not.toContain('setResolvedLogs');
    expect(screen).not.toContain('setIsResolvingRelations');
  });

  it('renders the skeleton once, inside SkeletonCrossfade driven by isScreenLoading', () => {
    const screen = source(SCREEN);
    const crossfadeOpens = screen.match(/<SkeletonCrossfade\b/g) ?? [];
    expect(crossfadeOpens).toHaveLength(1);

    const skeletonOpens = screen.match(/<FoodDiarySkeleton\b/g) ?? [];
    expect(skeletonOpens).toHaveLength(1);

    const crossfadeStart = screen.indexOf('<SkeletonCrossfade');
    const crossfadeTag = screen.slice(crossfadeStart, screen.indexOf('>', crossfadeStart));
    expect(crossfadeTag).toContain('isLoading={isScreenLoading}');

    const skeletonIndex = screen.indexOf('<FoodDiarySkeleton');
    const crossfadeCloseIndex = screen.indexOf('</SkeletonCrossfade>');
    expect(skeletonIndex).toBeGreaterThan(crossfadeStart);
    expect(skeletonIndex).toBeLessThan(crossfadeCloseIndex);
    expect(screen).toMatch(/skeleton=\{\s*<FoodDiarySkeleton/);
  });

  it('has no bare conditional placeholder for the skeleton', () => {
    const screen = source(SCREEN);

    expect(screen).not.toMatch(/isScreenLoading \? \(\s*<FoodDiarySkeleton/);
  });

  it('no longer imports or uses AnimatedContent', () => {
    const screen = source(SCREEN);

    expect(screen).not.toContain('AnimatedContent');
  });
});

describe('the diary derives its loading flags from the input they were loaded for', () => {
  it('useResolvedDiaryLogs delegates to useKeyedAsync keyed on the logs array', () => {
    expect(source(HOOK)).toContain('useKeyedAsync(logs,');
  });

  it('holds no setIsResolving state', () => {
    expect(source(HOOK)).not.toContain('setIsResolving');
  });

  it('useKeyedAsync compares the settled input with the current one', () => {
    expect(source(join('hooks', 'useKeyedAsync.ts'))).toContain('Object.is(settled.input, input)');
  });

  it('useNutritionLogs compares the request it loaded with the current one', () => {
    expect(source(join('hooks', 'useNutritionLogs.ts'))).toContain('loadedRequest !== request');
  });
});
