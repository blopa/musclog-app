import fs from 'node:fs';
import path from 'node:path';

const PROJECT_ROOT = path.resolve(__dirname, '../..');

type Flags = Record<string, unknown>;

function readJson<T>(file: string): T {
  return JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, file), 'utf8')) as T;
}

const flags: Flags = {
  ...readJson<Flags>('node_modules/react-native-reanimated/src/featureFlags/staticFlags.json'),
  ...readJson<{ reanimated?: { staticFeatureFlags?: Flags } }>('package.json').reanimated
    ?.staticFeatureFlags,
};

describe('Reanimated static flags', () => {
  it.each(['ANDROID_SYNCHRONOUSLY_UPDATE_UI_PROPS', 'IOS_SYNCHRONOUSLY_UPDATE_UI_PROPS'])(
    'keeps %s off, so measure() follows a moving view and taps inside it register',
    (flag) => {
      expect(String(flags[flag])).toBe('false');
    }
  );
});
