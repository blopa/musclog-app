import fs from 'fs';
import path from 'path';

import { retroSkinCss } from '@/components/website/retroSkinCss';
import { MEMPHIS_SWATCHES, MEMPHIS_TONES } from '@/theme.skin';
import { darkCssVariables, lightCssVariables } from '@/theme.tokens';

const css = retroSkinCss();

function selectorsOf(stylesheet: string): string[] {
  return stylesheet
    .replace(/@media[^{]+\{/g, '')
    .split('}')
    .map((rule) => rule.split('{')[0].trim())
    .filter(Boolean)
    .flatMap((selectors) => selectors.split(/,(?![^(]*\))/));
}

function declarationsOf(property: string): string[] {
  return Array.from(css.matchAll(new RegExp(`(?<![-\\w])${property}:([^;}]+)`, 'g')), (m) => m[1]);
}

function websiteRoleClasses(): string[] {
  const root = path.resolve(__dirname, '../../..');
  const names = ['components/website', 'app/(website)']
    .flatMap((folder) =>
      fs
        .readdirSync(path.join(root, folder), { encoding: 'utf8', recursive: true })
        .map((file) => path.join(root, folder, file))
    )
    .filter((file) => file.endsWith('.tsx'))
    .flatMap(
      (file) => fs.readFileSync(file, 'utf8').match(/(?<![\w-])site-[a-z]+(?:-[a-z]+)*/g) ?? []
    );

  return Array.from(new Set(names)).sort();
}

describe('retroSkinCss', () => {
  it('styles every role class the website puts on an element', () => {
    const used = websiteRoleClasses();

    expect(used).toContain('site-card');
    expect(used.filter((name) => !new RegExp(`\\.${name}(?![\\w-])`).test(css))).toEqual([]);
  });

  it('styles nothing unless the page is drawn with the memphis skin', () => {
    const selectors = selectorsOf(css);

    expect(selectors.length).toBeGreaterThan(40);
    expect(selectors.filter((s) => !s.startsWith('html[data-skin="memphis"]'))).toEqual([]);
  });

  it('keeps the app pages out of every rule but the desktop landing panel', () => {
    expect(
      selectorsOf(css).filter(
        (s) =>
          s !== 'html[data-skin="memphis"].hide-desktop-wrapper' &&
          !s.startsWith('html[data-skin="memphis"].hide-desktop-wrapper ') &&
          !s.startsWith('html[data-skin="memphis"].hide-desktop-wrapper[data-theme-id=') &&
          !s.startsWith('html[data-skin="memphis"] .expo-web-landing-')
      )
    ).toEqual([]);
  });

  it('draws hard offset plates, never a blurred halo', () => {
    const shadows = declarationsOf('box-shadow');

    expect(shadows.length).toBeGreaterThan(5);
    for (const shadow of shadows.filter((value) => !value.startsWith('none'))) {
      expect(shadow).toMatch(/^-?\d+px -?\d+px 0 /);
    }
  });

  it('takes every colour from the skin swatches and tones', () => {
    const allowed = new Set(
      [
        ...Object.values(MEMPHIS_SWATCHES),
        ...Object.values(MEMPHIS_TONES).flatMap((tone) => Object.values(tone)),
      ].map((value) => value.toLowerCase())
    );
    const written = css.match(/#[0-9a-f]{6}\b/gi) ?? [];

    expect(written.filter((hex) => !allowed.has(hex.toLowerCase()))).toEqual([]);
  });

  it('gives every bright tone its own fill and black or white ink', () => {
    for (const [name, tone] of Object.entries(MEMPHIS_TONES)) {
      expect(css).toContain(`.site-tone-${name}`);
      expect(css).toContain(
        `background-color:${tone.fill} !important;color:${tone.ink} !important`
      );
    }
  });

  it('uses the same tone variable formats in both colour modes', () => {
    expect(Object.keys(lightCssVariables).sort()).toEqual(Object.keys(darkCssVariables).sort());
    for (const key of Object.keys(darkCssVariables) as (keyof typeof darkCssVariables)[]) {
      expect(/^\d+ \d+ \d+$/.test(lightCssVariables[key])).toBe(
        /^\d+ \d+ \d+$/.test(darkCssVariables[key])
      );
    }
  });

  it('uses a visible purple focus outline on light Memphis themes', () => {
    expect(css).toContain(
      `html[data-skin="memphis"].hide-desktop-wrapper[data-theme-id="kinetic-retro-light"] :focus-visible`
    );
    expect(css).toContain(`outline:3px solid ${MEMPHIS_SWATCHES.purple} !important`);
  });
});
