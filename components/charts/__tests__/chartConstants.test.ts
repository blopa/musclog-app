import { chartSkinStyle } from '@/components/charts/chartConstants';
import { resolveTheme, THEMES } from '@/theme';

describe('chartSkinStyle', () => {
  it('leaves flat skins unchanged', () => {
    expect(chartSkinStyle(THEMES['kinetic-depth'])).toBeNull();
  });

  it('uses the skin tones and outline for plated charts', () => {
    const theme = THEMES['kinetic-retro'];
    const tones = theme.skin.tones!;

    expect(chartSkinStyle(theme)).toEqual({
      palette: [
        tones.primary.fill,
        tones.pink.fill,
        tones.cyan.fill,
        tones.orange.fill,
        tones.yellow.fill,
        tones.lilac.fill,
      ],
      semanticColors: new Map([
        [theme.colors.status.success, tones.primary.fill],
        [theme.colors.status.info, tones.cyan.fill],
        [theme.colors.status.error, tones.pink.fill],
        [theme.colors.status.warning, tones.orange.fill],
        [theme.colors.status.purple, tones.lilac.fill],
        [theme.colors.status.indigo, tones.lilac.fill],
      ]),
      outlineColor: theme.skin.outlineColor,
      outlineWidth: theme.skin.outline.regular,
    });
  });

  it('keeps the theme own chart colors and outline on palette-derived plated skins', () => {
    const theme = resolveTheme('kinetic-scope', { isPlated: true, hasBackground: false });
    const style = chartSkinStyle(theme);

    expect(style).toEqual({
      palette: [
        theme.colors.accent.primary,
        theme.colors.status.info,
        theme.colors.status.purple,
        theme.colors.status.warning,
        theme.colors.status.rose,
        theme.colors.status.indigo,
      ],
      semanticColors: new Map(),
      outlineColor: theme.skin.outlineColor,
      outlineWidth: theme.skin.outline.regular,
    });
    expect(style?.palette).not.toContain(theme.skin.tones!.paper.fill);
  });
});
