import fs from 'fs';
import path from 'path';

import {
  DEFAULT_THEME_BY_MODE,
  THEME_DEFINITIONS,
  THEME_IDS,
  defaultBackgroundFor,
  defaultPlatedFor,
  skinIdOf,
} from '@/theme.registry';

type Scheme = Record<string, unknown> & { alphas?: Record<string, unknown> };
type ThemeFile = {
  mode: string;
  extends: string;
  backgroundStrength: number;
  skinPalette: string;
  colorScheme: Scheme;
};

const DIR = path.join(__dirname, '..');
const read = (name: string) => JSON.parse(fs.readFileSync(path.join(DIR, name), 'utf8'));
const files = fs.readdirSync(DIR).filter((name) => name.endsWith('.json'));
const baseFiles = files.filter((name) => name.startsWith('base-'));
const themeFiles = files.filter((name) => !name.startsWith('base-'));
const bases: Record<string, { mode: string; colorScheme: Scheme }> = {
  dark: read('base-dark.json'),
  light: read('base-light.json'),
};
const HEX = /^#[0-9a-f]{6}$/i;
const OPTIONAL_EXTRAS = /^(surfaceAccent|brand.*|status.*|cardInk|cardInkSecondary)$/;

function colourEntries(scheme: Scheme): [string, unknown][] {
  return Object.entries(scheme).filter(([key]) => key !== 'alphas' && key !== 'cardWash');
}

describe('theme files', () => {
  it.each(baseFiles)('%s has its mode and a full colour scheme', (name) => {
    const base = read(name);

    expect(Object.keys(base).sort()).toEqual(['colorScheme', 'mode']);
    expect(name).toBe(`base-${base.mode}.json`);
    for (const [key, value] of colourEntries(base.colorScheme)) {
      expect({ key, ok: typeof value === 'string' && HEX.test(value) }).toEqual({ key, ok: true });
    }
    expect(Object.keys(base.colorScheme.alphas!).sort()).toEqual([
      'borderDefault',
      'borderLight',
      'borderSubtle',
      'hairlineFill',
    ]);
    expect(Object.values(base.colorScheme.alphas!).every((v) => typeof v === 'number')).toBe(true);
    expect(typeof base.colorScheme.cardWash).toBe('number');
  });

  it.each(themeFiles)('%s has the expected shape', (name) => {
    const theme: ThemeFile = read(name);
    const base = bases[theme.extends];

    expect(Object.keys(theme).sort()).toEqual([
      'backgroundStrength',
      'colorScheme',
      'extends',
      'mode',
      'skinPalette',
    ]);
    expect(Number.isFinite(theme.backgroundStrength)).toBe(true);
    expect(theme.backgroundStrength).toBeGreaterThanOrEqual(0);
    expect(theme.backgroundStrength).toBeLessThanOrEqual(1);
    expect(THEME_DEFINITIONS[name.replace('.json', '') as 'kinetic-depth'].backgroundStrength).toBe(
      theme.backgroundStrength
    );
    expect(['theme', 'memphis']).toContain(theme.skinPalette);
    expect(THEME_DEFINITIONS[name.replace('.json', '') as 'kinetic-depth'].skinPalette).toBe(
      theme.skinPalette
    );
    expect(theme.extends).toBe(theme.mode);
    expect(base).toBeDefined();

    for (const [key, value] of colourEntries(theme.colorScheme)) {
      expect({ key, known: key in base.colorScheme || OPTIONAL_EXTRAS.test(key) }).toEqual({
        key,
        known: true,
      });
      expect({ key, ok: typeof value === 'string' && HEX.test(value) }).toEqual({ key, ok: true });
    }
    if (theme.colorScheme.alphas) {
      expect(Object.keys(theme.colorScheme.alphas).sort()).toEqual([
        'borderDefault',
        'borderLight',
        'borderSubtle',
        'hairlineFill',
      ]);
      expect(Object.values(theme.colorScheme.alphas).every((v) => typeof v === 'number')).toBe(
        true
      );
    }
  });

  it('registers exactly the non-base files, default first', () => {
    expect([...THEME_IDS].sort()).toEqual(themeFiles.map((n) => n.replace('.json', '')).sort());
    expect(THEME_IDS[0]).toBe('kinetic-depth');
    expect(THEME_IDS).toContain(DEFAULT_THEME_BY_MODE.dark);
    expect(THEME_IDS).toContain(DEFAULT_THEME_BY_MODE.light);
  });

  it('gives every merged palette the keys kinetic-depth has', () => {
    const required = (palette: object) =>
      Object.keys(palette)
        .filter((key) => !key.startsWith('cardInk'))
        .sort();
    const expected = required(THEME_DEFINITIONS['kinetic-depth'].palette);

    for (const id of THEME_IDS) {
      const { palette } = THEME_DEFINITIONS[id as keyof typeof THEME_DEFINITIONS];
      expect({ id, keys: required(palette) }).toEqual({ id, keys: expected });
    }
  });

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
