import { readFileSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '..', '..');
const source = (...segments: string[]) =>
  readFileSync(join(root, ...segments), 'utf8').replace(/\s+/g, ' ');

describe('the bottom bar takes its own room in the layout', () => {
  it('is not floated over the screen, whose bottom edge it would then cover', () => {
    const barRoot = source('components', 'NavigationMenu.tsx').match(
      /<View [^<>]*onLayout=\{handleBarLayout\}[^<>]*>/
    )?.[0];

    expect(barRoot).toBeDefined();
    expect(barRoot).not.toMatch(/\babsolute\b/);
  });

  it('needs no spacer that guesses its height, which grows with the safe area', () => {
    const layout = source('components', 'MasterLayout.tsx');

    expect(layout).toContain('<NavigationMenu');
    expect(layout).not.toMatch(/height: theme\./);
  });
});
