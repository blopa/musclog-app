import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';

const root = join(__dirname, '..', '..');

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);

    if (entry === '__tests__' || entry === 'node_modules') {
      return [];
    }

    if (statSync(path).isDirectory()) {
      return sourceFiles(path);
    }

    return /\.(ts|tsx)$/.test(entry) ? [path] : [];
  });
}

describe('web components read theme ink', () => {
  it('never reads a --text-* custom property, which does not exist', () => {
    const offenders = ['components', 'app', 'hooks', 'utils', 'node_modules/platework/src'].flatMap(
      (directory) =>
        sourceFiles(join(root, directory)).filter((file) =>
          /var\(\s*--text-/.test(readFileSync(file, 'utf8'))
        )
    );

    expect(offenders.map((file) => relative(root, file))).toEqual([]);
  });
});
