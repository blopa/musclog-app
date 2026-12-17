import { readFileSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '..', '..', '..');

function code(...segments: string[]): string {
  return readFileSync(join(root, ...segments), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

describe('year-in-review card on Home', () => {
  it('is mounted once by HomeBody, which reads no year-review data itself', () => {
    const body = code('components', 'home', 'HomeBody.tsx');

    expect([...body.matchAll(/<YearInReviewCard\b/g)]).toHaveLength(1);
    expect(body).not.toMatch(
      /YearInReviewRepository|buildYearInReview|yearReviewSeason|yearReviewDismissedYear/
    );
  });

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

  it('updates the season from the local day and clears the card outside the season', () => {
    const card = code('components', 'home', 'YearInReviewCard.tsx');

    expect(card).toMatch(/useLocalToday\(\)/);
    expect(card).toMatch(/yearReviewSeason\(new Date\(today\)\)/);
    expect(card).toMatch(/useKeyedState<number \| null>\([\s\S]*?\[season\.year, season\.active\]/);
  });
});
