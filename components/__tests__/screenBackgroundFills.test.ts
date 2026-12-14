import { readdirSync, readFileSync } from 'fs';
import { join, relative } from 'path';

const root = join(__dirname, '../..');

function sources(directory: string): string[] {
  return readdirSync(join(root, directory), { withFileTypes: true }).flatMap((entry) => {
    const file = join(directory, entry.name);

    if (entry.isDirectory()) {
      return ['__tests__', 'test', 'onboarding'].includes(entry.name) ? [] : sources(file);
    }

    return file.endsWith('.tsx') ? [file] : [];
  });
}

const FLAT_FILL = /className="(?=[^"]*\bflex-1\b)[^"]*\bbg-bg-primary\b[^"]*"/;

describe('screen background', () => {
  it('leaves the fill to the screen layout and FullScreenModal, so the Retro pattern shows', () => {
    const offenders = [...sources('app/app'), ...sources('components')].filter((file) => {
      const source = readFileSync(join(root, file), 'utf8');

      return (
        /<(MasterLayout|ScreenLayout|FullScreenModal)\b/.test(source) && FLAT_FILL.test(source)
      );
    });

    expect(offenders.map((file) => relative(root, join(root, file)))).toEqual([]);
  });
});
