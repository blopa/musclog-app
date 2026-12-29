import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../..');

const yamlFiles = (dir: string): string[] =>
  fs
    .readdirSync(path.join(ROOT, dir), { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.ya?ml$/.test(file))
    .map((file) => path.join(dir, file));

const scriptsIn = (dir: string): Record<string, string> =>
  JSON.parse(fs.readFileSync(path.join(ROOT, dir, 'package.json'), 'utf8')).scripts;

const calls = [...yamlFiles('.github/workflows'), ...yamlFiles('.github/actions')].flatMap((file) =>
  Array.from(
    fs
      .readFileSync(path.join(ROOT, file), 'utf8')
      .matchAll(/\bnpm (?:--prefix (\S+) )?run ([\w:.-]+)/g),
    ([, prefix = '.', script]) => ({ file, prefix, script })
  )
);

describe('npm scripts named by workflows', () => {
  it('finds the calls', () => {
    expect(calls.length).toBeGreaterThan(0);
  });

  it('all exist in the package they run in', () => {
    expect(calls.filter(({ prefix, script }) => !(script in scriptsIn(prefix)))).toEqual([]);
  });
});
