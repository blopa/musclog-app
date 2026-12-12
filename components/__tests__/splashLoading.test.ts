import { readFileSync } from 'fs';
import { join } from 'path';
import sharp from 'sharp';

import { darkColors } from '@/theme.tokens';

const root = join(__dirname, '..', '..');

function code(...segments: string[]): string {
  return readFileSync(join(root, ...segments), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

describe('SplashLoading', () => {
  const source = code('components', 'SplashLoading.tsx');

  it('uses no NativeWind classes, because global.css is not loaded yet on the root route', () => {
    // `app/index.tsx` renders the splash before `app/app/_layout.tsx` imports
    // `global.css`; a className there resolves to nothing and the logo drew at
    // its intrinsic 1024px size.
    expect(code('app', '_layout.tsx')).not.toContain('global.css');
    expect(source).not.toMatch(/className=/);
  });

  it('sizes the logo explicitly', () => {
    expect(source).toMatch(
      /<Image[\s\S]*?style=\{\{\s*width:\s*LOGO_SIZE,\s*height:\s*LOGO_SIZE\s*\}\}/
    );
  });

  it('matches the native splash: same icon, same size, same background', async () => {
    // The native splash (expo-splash-screen) hands over to this screen, so any
    // difference in artwork, size or background shows as a visible jump.
    const appJson = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8'));
    const plugin = appJson.expo.plugins.find(
      (entry: unknown) => Array.isArray(entry) && entry[0] === 'expo-splash-screen'
    );
    const native = plugin[1];
    const logoSize = Number(/const LOGO_SIZE = (\d+);/.exec(source)?.[1]);
    const logoPath = /require\('@\/(assets\/[^']+)'\)/.exec(source)?.[1];

    // A smaller copy of the native icon, so compare what each shows on the splash background.
    const shown = (file: string) =>
      sharp(join(root, file))
        .resize(256, 256)
        .flatten({ background: native.backgroundColor })
        .raw()
        .toBuffer();
    const [nativePixels, logoPixels] = await Promise.all([shown(native.image), shown(logoPath!)]);
    const difference =
      nativePixels.reduce((sum, value, index) => sum + Math.abs(value - logoPixels[index]), 0) /
      nativePixels.length;

    expect(difference).toBeLessThan(3);
    expect(native.imageWidth).toBe(logoSize);
    expect(native.backgroundColor.toLowerCase()).toBe(darkColors.surfaceBase.toLowerCase());
  });
});
