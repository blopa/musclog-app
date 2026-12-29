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
  'widgets',
  'scripts',
  'plugins',
];
const SOURCE = /\.(ts|tsx|js)$/;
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

const rootFiles = (): string[] =>
  readdirSync(root)
    .map((name) => join(root, name))
    .filter((path) => statSync(path).isFile() && SOURCE.test(path));

const PLATEWORK_PATH = String.raw`(?:\.{1,2}/node_modules/)?platework[^'"]*`;
const ESM_REEXPORT = new RegExp(
  String.raw`export\s+(?:type\s+)?(?:\*(?:\s+as\s+\w+)?|\{[^}]*\})\s+from\s+['"]${PLATEWORK_PATH}['"];?`,
  'g'
);
const CJS_REEXPORT = new RegExp(
  String.raw`module\.exports\s*=\s*require\(\s*['"]${PLATEWORK_PATH}['"]\s*\);?`,
  'g'
);

const withoutComments = (source: string): string =>
  source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|\s)\/\/[^\n]*/g, '$1')
    .replace(/^\s*['"]use strict['"];?\s*$/gm, '');

const isPlateworkReexport = (source: string): boolean => {
  const code = withoutComments(source);
  const found = (code.match(ESM_REEXPORT) ?? []).length + (code.match(CJS_REEXPORT) ?? []).length;
  const rest = code.replace(ESM_REEXPORT, '').replace(CJS_REEXPORT, '');

  return found > 0 && rest.trim() === '';
};

describe('no app file only re-exports platework', () => {
  it.each([
    "export * from 'platework/src/components/Chip';\n",
    "export {\n  Button,\n  type ButtonProps,\n} from 'platework/src/components/Button';\n",
    "export type { Theme } from 'platework/src/theme/createTheme';\n",
    "'use strict';\n\nmodule.exports = require('./node_modules/platework/theme/color');\n",
    "// A relative path on purpose: the widget bundler replaces every package import.\nmodule.exports = require('./node_modules/platework/theme/tokens');\n",
    "/* the library's skins */\nmodule.exports = require('./node_modules/platework/theme/skin');\n",
  ])('recognizes %j', (source) => {
    expect(isPlateworkReexport(source)).toBe(true);
  });

  it.each([
    "const library = require('platework/theme/skin');\nmodule.exports = { ...library, EXTRA: 1 };\n",
    "module.exports = require('./node_modules/platework/theme/tokens');\nconst extra = 1;\n",
    "export const value = 1;\nexport * from 'platework/src/components/Chip';\n",
  ])('does not flag a file that adds its own code: %j', (source) => {
    expect(isPlateworkReexport(source)).toBe(false);
  });

  it('finds no re-export-only wrapper around a platework module', () => {
    const files = [...ROOTS.flatMap((dir) => walk(join(root, dir))), ...rootFiles()];
    const offenders = files
      .filter((file) => isPlateworkReexport(readFileSync(file, 'utf8')))
      .map((file) => relative(root, file));

    expect(offenders).toEqual([]);
  });
});
