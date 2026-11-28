import { readFileSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '..', '..');

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { reject } = require('../../.ncurc.js') as { reject: string[] };
// eslint-disable-next-line @typescript-eslint/no-require-imports
const manifest = require('../../package.json') as Record<string, Record<string, string>>;

const fixes = readFileSync(join(root, 'docs', 'FIXES.md'), 'utf8');
const section = fixes.split('## Dependency versions held back')[1]?.split('\n## ')[0] ?? '';
const rows = [...section.matchAll(/^\| `([^`]+)`\s*\| `([^`]+)`/gm)].map(([, name, version]) => ({
  name,
  version,
}));

const declared: Record<string, string> = {
  ...manifest.dependencies,
  ...manifest.devDependencies,
  ...manifest.optionalDependencies,
};

describe('held-back dependency versions', () => {
  it('rejects exactly the packages docs/FIXES.md explains', () => {
    expect(rows.map((row) => row.name).sort()).toEqual([...reject].sort());
  });

  it('keeps package.json on the version each row states', () => {
    for (const { name, version } of rows) {
      expect({ name, version: declared[name] }).toEqual({ name, version });
    }
  });
});
