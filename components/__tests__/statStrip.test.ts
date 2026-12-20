import { readFileSync } from 'fs';
import { join } from 'path';

import { contrastLineOn, contrastRatio, mixHex } from '@/theme.color';
import { THEME_DEFINITIONS } from '@/theme.registry';
import { createPaletteTones, MEMPHIS_TONES } from '@/theme.skin';
import { themeColorsById } from '@/theme.tokens';

const root = join(__dirname, '..', '..');

function code(...segments: string[]): string {
  return readFileSync(join(root, ...segments), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

const statStrip = code('components', 'StatStrip.tsx');

const CONSUMERS: [name: string, source: string][] = [
  ['DailyHomeFooter', code('components', 'home', 'DailyHomeFooter.tsx')],
  ['DailySummaryCard', code('components', 'cards', 'DailySummaryCard', 'DailySummaryCard.tsx')],
];

describe('stat strip', () => {
  it.each(CONSUMERS)('%s renders its figures through the shared strip', (_name, source) => {
    expect(source).toContain("from '@/components/StatStrip'");
    expect(source).toContain('<StatStrip');
  });

  it.each(CONSUMERS)('%s does not re-implement the strip layout', (_name, source) => {
    expect(source).not.toMatch(/className=(["'`])[^"'`]*\bw-px\b/);
    expect(source).not.toMatch(/className=(["'`])[^"'`]*\bjustify-around\b/);
  });

  it('owns the divider and the container exactly once', () => {
    expect([...statStrip.matchAll(/\bw-px\b/g)]).toHaveLength(1);
    expect([...statStrip.matchAll(/\brounded-card\b/g)]).toHaveLength(1);
  });

  it('puts the number above its label in every cell', () => {
    const valueIndex = statStrip.indexOf('{item.value}');
    const labelIndex = statStrip.indexOf('{item.label}');
    expect(valueIndex).toBeGreaterThan(-1);
    expect(labelIndex).toBeGreaterThan(valueIndex);
  });

  it('takes every color from the caller, so it can sit on a card or on the hero card', () => {
    expect(statStrip).not.toMatch(/\buseTheme\s*\(/);
    expect(statStrip).not.toMatch(/\btheme\.colors\b/);
    for (const token of ['background', 'border', 'label', 'unit'] as const) {
      expect(statStrip).toContain(`palette.${token}`);
    }
  });

  it('renders nothing rather than an empty outline when there is nothing to show', () => {
    expect(statStrip).toContain('items.length === 0');
  });
});

describe('plated stat-strip accents', () => {
  it.each(Object.keys(THEME_DEFINITIONS) as (keyof typeof THEME_DEFINITIONS)[])(
    'keeps all four weekly lines visible against their panel and card in %s',
    (id) => {
      const { mode, palette, skinPalette } = THEME_DEFINITIONS[id];
      const { background, panel } = themeColorsById[id].colorfulCard;
      const tones = skinPalette === 'memphis' ? MEMPHIS_TONES : createPaletteTones(palette, mode);
      // The panel is an alpha wash over the card, not an opaque palette swatch.
      const [red, green, blue, alpha] = panel.slice(5, -1).split(',').map(Number);
      const tint = `#${[red, green, blue].map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
      const paintedPanel = mixHex(background, tint, alpha);

      for (const key of ['lilac', 'primary', 'yellow', 'cyan'] as const) {
        const original = tones[key].fill;
        const line = contrastLineOn(original, panel, background);
        const ratio = (color: string) =>
          Math.min(contrastRatio(color, paintedPanel), contrastRatio(color, background));
        expect(ratio(line)).toBeGreaterThanOrEqual(3);
        if (ratio(original) >= 3) {
          expect(line).toBe(original);
        }
      }
    }
  );

  it('uses the computed contrast only for the existing Plated accent', () => {
    expect(statStrip).toContain('contrastLineOn(');
    expect(statStrip).toContain('palette.accentGround');
    expect(CONSUMERS[1][1]).toContain('accentGround: theme.colors.colorfulCard.background');
  });
});
