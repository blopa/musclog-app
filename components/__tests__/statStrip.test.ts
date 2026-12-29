import { readFileSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '..', '..');

function code(...segments: string[]): string {
  return readFileSync(join(root, ...segments), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

const statStrip = code('node_modules', 'platework', 'src', 'components', 'StatStrip.tsx');

const CONSUMERS: [name: string, source: string][] = [
  ['DailyHomeFooter', code('components', 'home', 'DailyHomeFooter.tsx')],
  ['DailySummaryCard', code('components', 'cards', 'DailySummaryCard', 'DailySummaryCard.tsx')],
];

describe('stat strip', () => {
  it.each(CONSUMERS)('%s renders its figures through the shared strip', (_name, source) => {
    expect(source).toContain("from 'platework/src/components/StatStrip'");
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

  it('takes every color from the theme for the surface it sits on', () => {
    expect(statStrip).not.toContain('palette');
    for (const token of [
      'background.card',
      'background.primary',
      'border.light',
      'text.secondary',
      'text.primary',
      'text.primary30',
      'colorfulCard.panel',
      'colorfulCard.ink',
      'colorfulCard.inkSecondary',
    ]) {
      expect(statStrip).toContain(`colors.${token}`);
    }
  });

  it('renders nothing rather than an empty outline when there is nothing to show', () => {
    expect(statStrip).toContain('items.length === 0');
  });
});

describe('plated stat-strip readouts', () => {
  it('draws every plated cell as a PlatedStatTile, pressable or not', () => {
    expect(statStrip).toMatch(/function PlatedStatTiles[\s\S]*?<PlatedStatTile\b/);
    expect(statStrip).toContain('onPress={item.onPress}');
    expect(statStrip).not.toContain('<SkinSurface');
  });

  it('keeps flat cells level with a raised, pressable neighbour', () => {
    expect(statStrip).toContain('items.some((item) => item.onPress)');
    expect(statStrip).toContain('<PlateSlot');
    expect(statStrip).toContain("reserve={hasPressable && !item.onPress ? 'sm' : 'none'}");
  });

  it('has no separate readout branch or filled flag', () => {
    expect(statStrip).not.toContain('SkinReadout');
    expect(statStrip).not.toContain('filled');
    expect(statStrip).not.toContain('contrastLineOn');
    expect(statStrip).not.toContain('accentGround');
  });
});
