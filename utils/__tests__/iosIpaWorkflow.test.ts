import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../..');
const read = (file: string) => fs.readFileSync(path.join(ROOT, file), 'utf8');

const IPA = '.github/workflows/build-ios-ipa.yml';
const RELEASE = 'scripts/release-ios.sh';

const code = (source: string) =>
  source
    .split('\n')
    .filter((line) => !line.trim().startsWith('#'))
    .join('\n');

function usesRefs(source: string): string[] {
  return source
    .split('\n')
    .map((line) => line.match(/^\s*(?:-\s+)?uses:\s*(\S+)/))
    .filter((match): match is RegExpMatchArray => match !== null)
    .map((match) => match[1]);
}

describe('iOS IPA workflow', () => {
  it('pins every action by commit SHA', () => {
    const refs = usesRefs(read(IPA));

    expect(refs.length).toBeGreaterThan(0);
    for (const ref of refs) {
      expect({ ref, pinned: /@[0-9a-f]{40}$/.test(ref) }).toEqual({ ref, pinned: true });
    }
  });

  it('passes the existing EAS token to preflight and the build without exporting it to every step', () => {
    const source = code(read(IPA));
    const preflight = source.split('- name: Sign in to App Store Connect')[1].split('- name:')[0];
    const build = source.split('- name: Build the IPA locally with EAS')[1].split('- name:')[0];
    const jobHeader = source.split('    steps:')[0];

    expect(preflight).toContain('scripts/setup-asc.sh');
    expect(preflight).toContain('EXPO_TOKEN: ${{ secrets.EXPO_TOKEN }}');
    expect(build).toContain('EXPO_TOKEN: ${{ secrets.EXPO_TOKEN }}');
    expect(jobHeader).not.toContain('secrets.EXPO_TOKEN');
  });

  it('keeps App Store Connect in bypass-keychain mode across workflow steps', () => {
    const source = code(read(IPA));
    const jobHeader = source.split('    steps:')[0];

    expect(jobHeader).toMatch(/MUSCLOG_ASC_BYPASS_KEYCHAIN:\s*'1'/);
    expect(source).toContain('--bypass-keychain');
  });

  it('builds with the local EAS build, never the cloud one', () => {
    const source = code(read(IPA));

    expect(source).toContain('scripts/release-ios.sh build --local');
    expect(source).not.toContain('eas build --platform');
    expect(source).not.toContain('--wait');
  });

  it('uses the standard Xcode 27 runner and checks the actual SDK before building', () => {
    const source = code(read(IPA));
    expect(source).toMatch(/runs-on:\s*xcode-27\s*$/m);
    expect(source.indexOf('xcrun --sdk iphoneos --show-sdk-version')).toBeGreaterThan(-1);
    expect(source.indexOf('xcrun --sdk iphoneos --show-sdk-version')).toBeLessThan(
      source.indexOf('scripts/release-ios.sh build --local')
    );
    expect(source).toContain('>= 27');
  });

  it('checks the SDK in the built IPA before artifact or TestFlight upload', () => {
    const source = code(read(IPA));
    const check = source.indexOf('python3 scripts/check-ios-ipa-sdk.py "$IPA"');
    expect(check).toBeGreaterThan(source.indexOf('scripts/release-ios.sh build --local'));
    expect(check).toBeLessThan(source.indexOf('uses: actions/upload-artifact@'));
    expect(check).toBeLessThan(source.indexOf('scripts/release-ios.sh testflight --skip-build'));
  });

  it('checks the IPA is store-signed before it is uploaded', () => {
    const source = code(read(IPA));
    const check = source.indexOf('get-task-allow');
    const upload = source.indexOf('uses: actions/upload-artifact@');

    expect(check).toBeGreaterThan(-1);
    expect(check).toBeLessThan(upload);
  });

  it('uploads to TestFlight only on request and only from main', () => {
    const source = read(IPA);

    expect(source).toContain("inputs.submit_to == 'testflight'");
    expect(source).toContain('scripts/release-ios.sh testflight --skip-build --ipa');
    expect(source).toContain('TestFlight uploads are only made from main.');
  });

  it('never submits to App Review', () => {
    const source = code(read(IPA));

    expect(source).not.toContain('release-ios.sh submit');
    expect(source).not.toContain('appstore.sh up');
  });

  it('removes the App Store Connect key at the end, even after a failure', () => {
    const source = read(IPA);
    const remove = source.indexOf('Remove the App Store Connect key');

    expect(remove).toBeGreaterThan(-1);
    expect(source.slice(remove)).toContain('if: always()');
    expect(source.slice(remove)).toContain('musclog-asc-AuthKey.p8');
  });
});

describe('release-ios.sh --local', () => {
  const script = read(RELEASE);

  it('documents and parses --local on build and testflight', () => {
    expect(script).toContain('scripts/release-ios.sh build [--ipa-out FILE] [--local]');
    expect(script).toContain('[--eas-submit] [--local] [--dry-run]');
    expect(script).toContain('--local) local_build=1; shift ;;');
  });

  it('refuses a local build anywhere but macOS', () => {
    expect(script).toContain('[[ "$(uname -s)" == Darwin ]]');
    expect(script).toContain('[[ "$local_build" -eq 0 ]] || require_mac');
  });

  it('builds locally with --local and --output, not the cloud build', () => {
    const local = script.indexOf('--profile production --local --non-interactive --output "$out"');
    const cloud = script.indexOf('--profile production --non-interactive --wait --json');

    expect(local).toBeGreaterThan(-1);
    expect(cloud).toBeGreaterThan(local);
  });
});

describe('built IPA SDK validation', () => {
  it.each<[string, boolean]>([
    ['iphoneos26.5', false],
    ['iphoneos27.0', true],
    ['iphoneos27.1', true],
    ['iphoneos28.0', true],
    ['iphonesimulator27.1', false],
    ['', false],
  ])('checks actual compiled DTSDKName %s (accepted: %s)', (sdk, accepted) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'musclog-ipa-sdk-'));
    try {
      const ipa = path.join(dir, 'fixture.ipa');
      const fixture = spawnSync(
        'python3',
        [
          '-c',
          'import plistlib, sys, zipfile; ' +
            'z = zipfile.ZipFile(sys.argv[1], "w"); ' +
            'z.writestr("Payload/Musclog.app/Info.plist", plistlib.dumps({"DTSDKName": sys.argv[2]}, fmt=plistlib.FMT_BINARY)); z.close()',
          ipa,
          sdk,
        ],
        { encoding: 'utf8' }
      );
      expect(fixture.status).toBe(0);
      const result = spawnSync('python3', [path.join(ROOT, 'scripts/check-ios-ipa-sdk.py'), ipa], {
        encoding: 'utf8',
      });
      expect(result.stderr).not.toContain("can't open file");
      expect(result.status).toBe(accepted ? 0 : 1);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
