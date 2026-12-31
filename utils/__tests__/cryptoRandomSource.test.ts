import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../..');

const SOURCE_DIRS = [
  'app',
  'components',
  'constants',
  'context',
  'database',
  'hooks',
  'modules',
  'services',
  'utils',
  'widgets',
];

function walkSources(dir: string): string[] {
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((entry) => {
    const relative = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      return ['__tests__', 'node_modules'].includes(entry.name) ? [] : walkSources(relative);
    }

    return /\.tsx?$/.test(entry.name) ? [relative] : [];
  });
}

describe('the random source crypto-js captures when it first loads', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'crypto')!;

  afterEach(() => {
    Object.defineProperty(globalThis, 'crypto', original);
  });

  it('is there for encryption after the balance scores have loaded crypto-js first', async () => {
    const { webcrypto } = jest.requireActual('crypto');
    Object.defineProperty(globalThis, 'crypto', {
      configurable: true,
      writable: true,
      value: undefined,
    });
    let loaded!: typeof import('@/utils/encryption');

    jest.isolateModules(() => {
      jest.doMock('crypto', () => {
        throw new Error('a phone has no Node crypto');
      });
      jest.doMock('react-native-get-random-values', () => {
        globalThis.crypto ??= webcrypto;

        return {};
      });
      require('@/database/services/dietQualityCache');
      loaded = require('@/utils/encryption');
    });

    await expect(loaded.encrypt('2 eggs', 'key')).resolves.toEqual(expect.any(String));
  });

  it('is installed by every file that imports crypto-js, before crypto-js', () => {
    const offenders = SOURCE_DIRS.flatMap(walkSources).filter((file) => {
      const source = fs.readFileSync(path.join(ROOT, file), 'utf8');
      const cryptoJs = source.search(/from 'crypto-js|require\('crypto-js/);
      const polyfill = source.indexOf("import 'react-native-get-random-values';");

      return cryptoJs !== -1 && (polyfill === -1 || polyfill > cryptoJs);
    });

    expect(offenders).toEqual([]);
  });
});
