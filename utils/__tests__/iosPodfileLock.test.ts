import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '../..');
const lock = readFileSync(join(root, 'ios/Podfile.lock'), 'utf8');

const [podsSection] = lock.split('\nDEPENDENCIES:');

const lockedVersions = new Map(
  [...podsSection.matchAll(/^ {2}- "?([^ /"]+) \(([^)]+)\)/gm)].map(([, pod, version]) => [
    pod,
    version,
  ])
);

const expoAndReactNativePods = [
  ...lock.matchAll(
    /^ {2}"?([^\s:"]+)"?:\n {4}:(?:path|podspec): "?\.\.\/node_modules\/(react-native|expo(?:-[a-z0-9-]+)?|@expo\/[a-z0-9-]+)(?=[/"\n])([^\n"]*)/gm
  ),
]
  .filter(
    ([, , , rest]) => !rest.startsWith('/third-party-podspecs/') && !rest.startsWith('/sdks/')
  )
  .map(([, pod, packageName]) => ({ pod, packageName }));

const installedVersion = (packageName: string): string =>
  JSON.parse(readFileSync(join(root, 'node_modules', packageName, 'package.json'), 'utf8')).version;

describe('ios/Podfile.lock', () => {
  it('lists the React Native and Expo pods it checks', () => {
    expect(expoAndReactNativePods.map(({ pod }) => pod)).toEqual(
      expect.arrayContaining(['Expo', 'ExpoModulesCore', 'React-Core-prebuilt'])
    );
  });

  it('locks them at the installed package versions, so pod install can resolve', () => {
    const stale = expoAndReactNativePods
      .filter(
        ({ pod, packageName }) =>
          lockedVersions.has(pod) && lockedVersions.get(pod) !== installedVersion(packageName)
      )
      .map(
        ({ pod, packageName }) =>
          `${pod} is locked at ${lockedVersions.get(pod)}, ${packageName} is ${installedVersion(packageName)}`
      );

    expect(stale).toEqual([]);
  });
});
