import { chartSkinStyle } from '@/components/charts/chartConstants';
import { THEMES } from '@/theme';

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
});
