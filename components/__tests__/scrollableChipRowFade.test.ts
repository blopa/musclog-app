import { readFileSync } from 'fs';
import { join } from 'path';
import { addOpacityToHex } from 'platework/theme/color';

import { THEMES } from '@/theme';

const library = join(__dirname, '..', '..', 'node_modules', 'platework', 'src', 'components');
const source = readFileSync(join(library, 'ChipScroller.tsx'), 'utf8');
const fade = readFileSync(join(library, 'SurfaceFade.tsx'), 'utf8');

describe('the quick-pick chip row fade', () => {
  it('fades the surface color from zero alpha, never from `transparent` (transparent black)', () => {
    expect(source).toContain('useSurfaceColor()');
    expect(source).toMatch(/<SurfaceFade\s+color=\{surface\}/);
    expect(source).toContain('stops={EDGE_FADE_STOPS}');
    expect(fade).toContain('stopColor={color} stopOpacity={opacity}');
    expect(source + fade).not.toContain("'transparent'");
  });

  it('starts fully clear and ends fully opaque, so it joins the content and the surface', () => {
    const stops = source.match(/EDGE_FADE_STOPS[^=]*= \[([\s\S]*?)\];/)?.[1] ?? '';
    const alphas = [...stops.matchAll(/opacity: ([\d.]+)/g)].map((match) => Number(match[1]));
    const locations = [...stops.matchAll(/\bat: ([\d.]+)/g)].map((match) => Number(match[1]));

    expect(alphas[0]).toBe(0);
    expect(alphas[alphas.length - 1]).toBe(1);
    expect(locations[0]).toBe(0);
    expect(locations[locations.length - 1]).toBe(1);
    expect(alphas).toEqual([...alphas].sort((a, b) => a - b));
    expect(locations).toEqual([...locations].sort((a, b) => a - b));
  });

  it('keeps the surface RGB at every stop, in every theme, so no stop is tinted darker', () => {
    for (const theme of Object.values(THEMES)) {
      const surface = theme.colors.background.card;
      const channels = surface
        .replace('#', '')
        .match(/../g)!
        .map((pair) => parseInt(pair, 16))
        .join(', ');

      expect(addOpacityToHex(surface, 0)).toBe(`rgba(${channels}, 0)`);
    }
  });
});
