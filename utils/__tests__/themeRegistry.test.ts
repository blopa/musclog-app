import {
  defaultBackgroundFor,
  defaultPlatedFor,
  skinIdOf,
  THEME_DEFINITIONS,
  THEME_IDS,
} from '@/theme.registry';

describe('theme defaults', () => {
  it('defaults plating and backgrounds to the two Retro themes and derives skin ids', () => {
    const memphis = THEME_IDS.filter(
      (id) => THEME_DEFINITIONS[id as keyof typeof THEME_DEFINITIONS].skinPalette === 'memphis'
    );

    expect(memphis).toEqual(['kinetic-retro', 'kinetic-retro-light']);
    for (const id of THEME_IDS) {
      const def = THEME_DEFINITIONS[id as keyof typeof THEME_DEFINITIONS];
      const isMemphis = def.skinPalette === 'memphis';

      expect({ id, skinPalette: def.skinPalette }).toEqual({
        id,
        skinPalette: isMemphis ? 'memphis' : 'theme',
      });
      expect({ id, defaultPlated: defaultPlatedFor(id) }).toEqual({
        id,
        defaultPlated: isMemphis,
      });
      expect({ id, defaultBackground: defaultBackgroundFor(id) }).toEqual({
        id,
        defaultBackground: isMemphis,
      });
      expect({ id, skinPlated: skinIdOf(id, true) }).toEqual({
        id,
        skinPlated: isMemphis ? 'memphis' : 'plated',
      });
      expect({ id, skinFlat: skinIdOf(id, false) }).toEqual({
        id,
        skinFlat: 'flat',
      });
    }
  });
});
