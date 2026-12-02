import fs from 'fs';
import path from 'path';

const root = path.resolve(__dirname, '../..');
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8');

describe('expo-file-system background session patch', () => {
  it('registers the background session on the main actor', () => {
    const swift = read('node_modules/expo-file-system/ios/Legacy/FileSystemLegacyModule.swift');
    const start = swift.indexOf('private lazy var backgroundSession');
    const getter = swift.slice(start, swift.indexOf('private lazy var foregroundSession', start));

    expect(start).toBeGreaterThan(-1);
    expect(getter).toContain('Musclog patch');
    expect(getter).toContain('MainActor.assumeIsolated');
    expect(getter).toContain('DispatchQueue.main.sync');
  });

  it('ships the patch for the installed version only', () => {
    const installed = JSON.parse(read('node_modules/expo-file-system/package.json')).version;
    const patchFile = `patches/expo-file-system+${installed}.patch`;

    expect(fs.existsSync(path.join(root, patchFile))).toBe(true);
    expect(read(patchFile)).toContain('MainActor.assumeIsolated');
  });

  it('builds expo-file-system from source on iOS so the patch is compiled', () => {
    const autolinking = JSON.parse(read('package.json')).expo.autolinking;

    expect(autolinking.ios.buildFromSource).toContain('expo-file-system');
    expect(read('ios/Podfile.lock')).toContain(
      'ExpoFileSystem:\n    :path: "../node_modules/expo-file-system/ios"'
    );
  });
});
