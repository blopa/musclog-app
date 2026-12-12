import { readFileSync } from 'fs';
import { join } from 'path';
import sharp from 'sharp';

const root = join(__dirname, '..', '..');

function code(...segments: string[]): string {
  return readFileSync(join(root, ...segments), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

describe('SplashLoading', () => {
  const source = code('components', 'SplashLoading.native.tsx');

  it('uses inline styles and the same dark background and artwork as the native splash', () => {
    const appJson = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8'));
    const plugin = appJson.expo.plugins.find(
      (entry: unknown) => Array.isArray(entry) && entry[0] === 'expo-splash-screen'
    );
    const native = plugin[1];

    expect(source).not.toMatch(/className=/);
    expect(source).toContain(`const SPLASH_BACKGROUND = '${native.backgroundColor}'`);
    expect(source).toContain(`require('@/${native.image.slice(2)}')`);
    expect(source).toContain(`const SPLASH_SIZE = ${native.imageWidth};`);
    expect(source).toContain('backgroundColor: SPLASH_BACKGROUND');
  });

  it('renders the existing animated flex pose and preserves the wordmark below it', () => {
    expect(source).toContain('LoggyFlexAnimated');
    expect(source).toContain('useLoggyClock');
    expect(source).toContain('useReducedMotion');
  });

  it('places the flex pose at the same coordinates as the native still', async () => {
    const placement =
      /left: (\d+) \* SCALE,\s*top: (\d+) \* SCALE,\s*width: (\d+) \* SCALE,\s*height: (\d+) \* SCALE/.exec(
        source
      );
    expect(placement).not.toBeNull();
    const [left, top, width, height] = placement!.slice(1).map(Number);
    const svg = readFileSync(
      join(root, 'assets/avatars/loggy-poses/loggy-flex.svg'),
      'utf8'
    ).replace(/var\(--loggy-[\w-]+,\s*(#[\da-f]+)\)/gi, '$1');
    const [still, flex] = await Promise.all([
      sharp(join(root, 'assets/splash-loggy.png'))
        .extract({ left, top, width, height })
        .flatten({ background: '#0a0a0a' })
        .raw()
        .toBuffer(),
      sharp(Buffer.from(svg))
        .resize(width, height)
        .flatten({ background: '#0a0a0a' })
        .raw()
        .toBuffer(),
    ]);

    const difference =
      still.reduce((sum, channel, index) => sum + Math.abs(channel - flex[index]), 0) /
      still.length;
    expect(difference).toBeLessThan(1);
  });

  it('leaves transparent space between Loggy and the wordmark in the still image', async () => {
    const wordmarkTop = Number(/const WORDMARK_TOP = (\d+) \* SCALE/.exec(source)?.[1]);
    const { data } = await sharp(join(root, 'assets/splash-loggy.png'))
      .extract({ left: 0, top: wordmarkTop, width: 1024, height: 1 })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    expect(data.some((channel, index) => index % 4 === 3 && channel !== 0)).toBe(false);
  });
});
