import { createHash } from 'crypto';
import { readFileSync } from 'fs';
import { join, resolve } from 'path';

const root = join(__dirname, '..', '..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');

type ExtraPod = { name: string; podspec?: string };

const appJson = JSON.parse(read('app.json'));
const buildProperties = appJson.expo.plugins.find(
  (plugin: unknown) => Array.isArray(plugin) && plugin[0] === 'expo-build-properties'
);
const extraPods: ExtraPod[] = buildProperties[1].ios.extraPods;
const podspecPath = extraPods.find((pod) => pod.name === 'onnxruntime-c')?.podspec ?? '';

// The pod's own download host stopped working, so the app takes it from NuGet (docs/FIXES.md).
describe('iOS ONNX Runtime pod', () => {
  const podspecFile = resolve(root, 'ios', podspecPath);

  it('keeps the committed iOS project on the app.json override', () => {
    const properties = JSON.parse(read('ios/Podfile.properties.json'));

    expect(podspecPath).toBe('../podspecs/onnxruntime-c.podspec.json');
    expect(JSON.parse(properties['apple.extraPods'])).toEqual(extraPods);
  });

  it('downloads the version it names from NuGet, pinned by checksum', () => {
    const spec = JSON.parse(readFileSync(podspecFile, 'utf8'));

    expect(spec.source.http).toBe(
      `https://api.nuget.org/v3-flatcontainer/microsoft.ml.onnxruntime/${spec.version}/microsoft.ml.onnxruntime.${spec.version}.nupkg`
    );
    expect(spec.source.sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it('matches the lock', () => {
    const file = readFileSync(podspecFile);
    const { version } = JSON.parse(file.toString('utf8'));
    const lock = read('ios/Podfile.lock');

    expect(lock).toContain(`\n  - onnxruntime-c (${version})\n`);
    expect(lock).toContain(`\n  onnxruntime-c:\n    :podspec: "${podspecPath}"\n`);
    expect(lock).toContain(`\n  onnxruntime-c: ${createHash('sha1').update(file).digest('hex')}\n`);
  });
});
