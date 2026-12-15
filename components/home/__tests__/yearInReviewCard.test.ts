import { readFileSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '..', '..', '..');

function code(...segments: string[]): string {
  return readFileSync(join(root, ...segments), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

const HOME_BODIES = ['BothHome.tsx', 'WorkoutsHome.tsx', 'NutritionHome.tsx'] as const;

describe('year-in-review card on Home', () => {
  it.each(HOME_BODIES)(
    'is mounted once by %s, which reads no year-review data itself',
    (bodyFile) => {
      const body = code('components', 'home', bodyFile);

      expect([...body.matchAll(/<YearInReviewCard\b/g)]).toHaveLength(1);
      expect(body).not.toMatch(
        /YearInReviewRepository|buildYearInReview|yearReviewSeason|yearReviewDismissedYear/
      );
    }
  );

  it('keeps year-review data reads out of the home screen and shell', () => {
    for (const file of [
      code('app', 'app', '(tabs)', 'index.tsx'),
      code('components', 'home', 'useHomeShell.tsx'),
    ]) {
      expect(file).not.toMatch(
        /YearInReviewRepository|buildYearInReview|yearReviewSeason|yearReviewDismissedYear/
      );
    }
  });

  it('asks only the one-row existence check, never the full load', () => {
    const card = code('components', 'home', 'YearInReviewCard.tsx');

    expect(card).toMatch(/YearInReviewRepository\.hasCompletedSession\(/);
    expect(card).not.toMatch(
      /YearInReviewRepository\.load\(|buildYearInReview|buildYearStoryCards/
    );
  });

  it('reads the dismissal through the settings service, not the reactive state', () => {
    const card = code('components', 'home', 'YearInReviewCard.tsx');

    expect(card).toMatch(/SettingsService\.get\(SETTINGS\.yearReviewDismissedYear\)/);
    expect(card).not.toMatch(/useSettings\(/);
  });
});
