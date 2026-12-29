import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';

const root = join(__dirname, '..', '..');
const ROOTS = [
  'app',
  'components',
  'context',
  'constants',
  'hooks',
  'utils',
  'services',
  'database',
];
const SOURCE = /\.(ts|tsx)$/;
const SKIPPED = new Set(['node_modules', '__snapshots__']);

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    if (SKIPPED.has(name)) {
      return [];
    }
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      return walk(path);
    }
    return SOURCE.test(name) ? [path] : [];
  });

const PLATEWORK_REEXPORT =
  /export\s+(?:type\s+)?(?:\*(?:\s+as\s+\w+)?|\{[^}]*\})\s+from\s+'platework[^']*';?/g;

const isPlateworkReexport = (source: string): boolean => {
  const rest = source.replace(PLATEWORK_REEXPORT, '');

  return rest !== source && rest.trim() === '';
};

describe('no app file only re-exports platework', () => {
  it.each([
    "export * from 'platework/src/components/Chip';\n",
    "export {\n  Button,\n  type ButtonProps,\n} from 'platework/src/components/Button';\n",
    "export type { Theme } from 'platework/src/theme/createTheme';\n",
  ])('recognizes %j', (source) => {
    expect(isPlateworkReexport(source)).toBe(true);
  });

  it('finds no re-export-only wrapper around a platework module', () => {
    const offenders = ROOTS.flatMap((dir) => walk(join(root, dir)))
      .filter((file) => isPlateworkReexport(readFileSync(file, 'utf8')))
      .map((file) => relative(root, file));

    expect(offenders).toEqual([]);
  });
});
