import { readFileSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '..', '..');

const headings = [
  ['app/app/onboarding/health-connect.tsx', 'onboarding.healthConnect.health'],
  ['components/WorkoutSummaryHeader.tsx', 'workoutSummary.youCrushedIt'],
];

describe('solid app heading text', () => {
  it.each(headings)('%s uses readable theme ink for %s', (path, key) => {
    const source = readFileSync(join(root, path), 'utf8');
    const element = source.match(
      new RegExp(`<Text\\b[^>]*>\\s*\\{t\\('${key.replace(/\./g, '\\.')}'\\)\\}\\s*</Text>`)
    )?.[0];

    expect(element).toBeDefined();
    expect(element).toContain('color: theme.colors.text.primary');
    expect(source).not.toMatch(/GradientText|BackgroundClip|TextFillColor|backgroundClip/);
  });

  it('draws every screen title in ScreenHeader with readable theme ink', () => {
    const source = readFileSync(
      join(root, 'node_modules/platework/src/components/HeaderBar.tsx'),
      'utf8'
    );
    const title = source.match(/<Text\b[^>]*>\s*\{title\}\s*<\/Text>/g)?.at(-1);

    expect(title).toBeDefined();
    expect(title).toContain('color: theme.colors.text.primary');
    expect(source).not.toMatch(/GradientText|BackgroundClip|TextFillColor|backgroundClip/);
  });
});
