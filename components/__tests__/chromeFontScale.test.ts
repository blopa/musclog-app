import { readFileSync } from 'fs';
import { join } from 'path';
import { MAX_CHROME_FONT_SCALE } from 'platework/src/theme/fontScale';

const root = join(__dirname, '..', '..');
const source = (...segments: string[]) => readFileSync(join(root, ...segments), 'utf8');

describe('chrome font scale cap', () => {
  it('is a modest multiplier above 1 (accessibility still scales up)', () => {
    expect(MAX_CHROME_FONT_SCALE).toBeGreaterThan(1);
    expect(MAX_CHROME_FONT_SCALE).toBeLessThanOrEqual(1.5);
  });

  it.each([
    ['NavBarItem', ['node_modules', 'platework', 'src', 'components', 'NavBarItem.tsx'], 1],
    ['NavBarItem, flat', ['node_modules', 'platework', 'src', 'flat', 'FlatNavBarItem.tsx'], 1],
    ['StatStrip', ['node_modules', 'platework', 'src', 'components', 'StatStrip.tsx'], 3],
    ['Button', ['node_modules', 'platework', 'src', 'components', 'SkinButton.tsx'], 1],
    ['Button, flat', ['node_modules', 'platework', 'src', 'flat', 'FlatButton.tsx'], 1],
    ['ScreenHeader', ['node_modules', 'platework', 'src', 'components', 'HeaderBar.tsx'], 2],
  ] as const)('%s caps every fixed-height label', (_name, path, count) => {
    const text = source(...path);
    const uses = text.match(/maxFontSizeMultiplier=\{MAX_CHROME_FONT_SCALE\}/g) ?? [];

    expect(uses.length).toBeGreaterThanOrEqual(count);
    expect(text).not.toMatch(/maxFontSizeMultiplier=\{\d/);
  });
});
