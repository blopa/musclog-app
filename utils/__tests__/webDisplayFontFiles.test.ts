import { readFileSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '..', '..');

describe('web display font files', () => {
  it.each(['OFL.txt', 'Rubik-ExtraBoldItalic.ttf'])(
    '%s in public matches the copy shipped by platework',
    (name) => {
      const appCopy = readFileSync(join(root, 'public', 'fonts', 'rubik', name));
      const libraryCopy = readFileSync(
        join(root, 'node_modules', 'platework', 'assets', 'fonts', 'rubik', name)
      );

      expect(appCopy.equals(libraryCopy)).toBe(true);
    }
  );
});
