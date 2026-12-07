/* global __dirname */
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

function parseBumpType(argv) {
  const allowedFlags = new Set(['--major', '--minor']);
  const unknownFlags = argv.filter((arg) => !allowedFlags.has(arg));

  if (unknownFlags.length > 0) {
    throw new Error(`Unknown flag(s): ${unknownFlags.join(', ')}`);
  }

  const hasMajor = argv.includes('--major');
  const hasMinor = argv.includes('--minor');
  if (hasMajor && hasMinor) {
    throw new Error('Use only one of --major or --minor at a time');
  }

  if (hasMajor) {
    return 'major';
  }

  if (hasMinor) {
    return 'minor';
  }

  return 'patch';
}

const VERSION_PATTERN = /^\d+\.\d+\.\d+$/;

function compareVersions(a, b) {
  const left = a.split('.').map(Number);
  const right = b.split('.').map(Number);
  for (let i = 0; i < 3; i += 1) {
    if (left[i] !== right[i]) {
      return left[i] - right[i];
    }
  }

  return 0;
}

/**
 * What the command line asks for: `--major`, `--minor`, nothing (patch), or
 * `--specific <x.y.z>` (an exact version, for when the next one is not a plain increment).
 * Returns the bump type, or `{ version }` for an exact one.
 */
function parseBumpRequest(argv) {
  const index = argv.indexOf('--specific');
  if (index === -1) {
    return parseBumpType(argv);
  }

  const rest = argv.filter((_, i) => i !== index && i !== index + 1);
  if (rest.length > 0) {
    throw new Error('Use --specific <x.y.z> on its own');
  }

  const version = argv[index + 1];
  if (!version || !VERSION_PATTERN.test(version)) {
    throw new Error(`--specific needs a version like 2.18.0, got ${version ?? 'nothing'}`);
  }

  return { version };
}

function bumpVersion(version, bumpType) {
  const parts = version.split('.').map((part) => Number.parseInt(part, 10));
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    throw new Error(`Invalid version format: ${version}`);
  }

  // A bigger bump resets what is below it (2.17.8 --minor is 2.18.0, not 2.18.8).
  if (bumpType === 'major') {
    parts[0] += 1;
    parts[1] = 0;
    parts[2] = 0;
  } else if (bumpType === 'minor') {
    parts[1] += 1;
    parts[2] = 0;
  } else {
    parts[2] += 1;
  }

  return parts.join('.');
}

// An exact version must be well formed and not older than the current one (the stores refuse a
// lower version). The build number still goes up by one, as for every bump.
function exactVersion(currentVersion, requested) {
  if (!VERSION_PATTERN.test(requested)) {
    throw new Error(`Invalid version format: ${requested}`);
  }

  if (compareVersions(requested, currentVersion) < 0) {
    throw new Error(`${requested} is older than the current version ${currentVersion}`);
  }

  return requested;
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function readRequiredMatch(content, pattern, label) {
  const match = content.match(pattern);
  if (!match) {
    throw new Error(`Could not read ${label}`);
  }

  return match[1];
}

function replaceRequired(content, pattern, replacement, label) {
  if (!pattern.test(content)) {
    throw new Error(`Could not update ${label}`);
  }

  pattern.lastIndex = 0;
  return content.replace(pattern, replacement);
}

// JSON.stringify reflows short arrays (`"platforms": ["ios", "android"]`) onto one line per item,
// which the repo's Prettier then rewrites, so every bump left app.json unformatted. The format
// step runs the repo's own Prettier CLI synchronously (its API is async) with the config passed
// explicitly, so temporary fixture directories format the same way.
const PRETTIER_CLI = require.resolve('prettier/bin/prettier.cjs');
const PRETTIER_CONFIG = require.resolve('../prettier.config.js');

function formatJsonFiles(files) {
  execFileSync(process.execPath, [PRETTIER_CLI, '--write', '--config', PRETTIER_CONFIG, ...files], {
    stdio: 'ignore',
  });
}

function releasePaths(projectDir) {
  return {
    android: path.join(projectDir, 'android/app/build.gradle'),
    app: path.join(projectDir, 'app.json'),
    ios: path.join(projectDir, 'ios/MusclogLiftLogRepeat/Info.plist'),
    lock: path.join(projectDir, 'package-lock.json'),
    package: path.join(projectDir, 'package.json'),
    widgetInfo: path.join(projectDir, 'ios/ExpoWidgetsTarget/Info.plist'),
  };
}

function readReleaseVersions(projectDir) {
  const files = releasePaths(projectDir);
  const app = readJson(files.app);
  const packageJson = readJson(files.package);
  const packageLock = fs.existsSync(files.lock) ? readJson(files.lock) : undefined;
  const android = fs.readFileSync(files.android, 'utf8');
  const ios = fs.readFileSync(files.ios, 'utf8');
  const hasWidget = fs.existsSync(files.widgetInfo);
  const widget = hasWidget ? fs.readFileSync(files.widgetInfo, 'utf8') : undefined;

  const appVersion = app?.expo?.version;
  if (typeof appVersion !== 'string' || !VERSION_PATTERN.test(appVersion)) {
    throw new Error(`Invalid app.json expo.version: ${appVersion}`);
  }

  const appBuild = Number(app?.expo?.android?.versionCode);
  if (!Number.isInteger(appBuild) || appBuild < 1) {
    throw new Error(
      `Invalid app.json expo.android.versionCode: ${app?.expo?.android?.versionCode}`
    );
  }

  const rawAppIosBuild = app?.expo?.ios?.buildNumber;
  if (rawAppIosBuild == null || String(rawAppIosBuild).trim() === '') {
    throw new Error('Could not read app.json expo.ios.buildNumber');
  }

  return {
    androidBuild: Number(
      readRequiredMatch(android, /\bversionCode\s+(\d+)/, 'Android versionCode')
    ),
    androidVersion: readRequiredMatch(android, /\bversionName\s+"([^"]+)"/, 'Android versionName'),
    appBuild,
    appIosBuild: String(rawAppIosBuild),
    appVersion,
    hasWidget,
    iosBuild: readRequiredMatch(
      ios,
      /<key>CFBundleVersion<\/key>\s*<string>([^<]+)<\/string>/,
      'iOS CFBundleVersion'
    ),
    iosVersion: readRequiredMatch(
      ios,
      /<key>CFBundleShortVersionString<\/key>\s*<string>([^<]+)<\/string>/,
      'iOS CFBundleShortVersionString'
    ),
    hasLock: Boolean(packageLock),
    lockRootVersion: packageLock?.packages?.['']?.version,
    lockVersion: packageLock?.version,
    packageVersion: packageJson.version,
    ...(hasWidget
      ? {
          widgetBuild: readRequiredMatch(
            widget,
            /<key>CFBundleVersion<\/key>\s*<string>([^<]+)<\/string>/,
            'widget build number'
          ),
          widgetVersion: readRequiredMatch(
            widget,
            /<key>CFBundleShortVersionString<\/key>\s*<string>([^<]+)<\/string>/,
            'widget version'
          ),
        }
      : {}),
  };
}

function assertReleaseVersionsMatch(projectDir) {
  const versions = readReleaseVersions(projectDir);
  const versionValues = [
    versions.packageVersion,
    versions.androidVersion,
    versions.iosVersion,
    ...(versions.hasLock ? [versions.lockVersion, versions.lockRootVersion] : []),
    ...(versions.hasWidget ? [versions.widgetVersion] : []),
  ];
  const buildValues = [
    versions.appIosBuild,
    String(versions.androidBuild),
    versions.iosBuild,
    ...(versions.hasWidget ? [versions.widgetBuild] : []),
  ];
  if (versionValues.some((version) => version !== versions.appVersion)) {
    throw new Error(`Release version mismatch: ${JSON.stringify(versions)}`);
  }

  if (buildValues.some((build) => build !== String(versions.appBuild))) {
    throw new Error(`Release build-number mismatch: ${JSON.stringify(versions)}`);
  }

  return versions;
}

// The App Store listing is `ios/appstore/metadata/version/<X.Y.Z>/`, and scripts/appstore.sh
// refuses a folder that is not named after app.json's version, so it moves with every bump.
// A folder named after some other version (a stale pull) is left alone for the script to report.
function renameAppStoreVersionFolder(projectDir, fromVersion, toVersion) {
  const root = path.join(projectDir, 'ios/appstore/metadata/version');
  const from = path.join(root, fromVersion);
  const to = path.join(root, toVersion);
  if (fs.existsSync(from) && !fs.existsSync(to)) {
    fs.renameSync(from, to);
  }
}

function bumpProjectVersions(projectDir, bumpType) {
  const current = assertReleaseVersionsMatch(projectDir);
  const files = releasePaths(projectDir);
  const nextVersion =
    typeof bumpType === 'object'
      ? exactVersion(current.appVersion, bumpType.version)
      : bumpVersion(current.appVersion, bumpType);
  const nextBuild = current.appBuild + 1;
  const packageJson = readJson(files.package);
  const app = readJson(files.app);
  const packageLock = fs.existsSync(files.lock) ? readJson(files.lock) : undefined;

  packageJson.version = nextVersion;
  app.expo.version = nextVersion;
  app.expo.android.versionCode = nextBuild;
  app.expo.ios.buildNumber = String(nextBuild);
  if (packageLock) {
    packageLock.version = nextVersion;
    if (packageLock.packages?.['']) {
      packageLock.packages[''].version = nextVersion;
    }
  }

  let android = fs.readFileSync(files.android, 'utf8');
  android = replaceRequired(
    android,
    /\bversionCode\s+\d+/,
    `versionCode ${nextBuild}`,
    'Android versionCode'
  );
  android = replaceRequired(
    android,
    /\bversionName\s+"[^"]+"/,
    `versionName "${nextVersion}"`,
    'Android versionName'
  );

  let ios = fs.readFileSync(files.ios, 'utf8');
  ios = replaceRequired(
    ios,
    /(<key>CFBundleShortVersionString<\/key>\s*<string>)[^<]+(<\/string>)/,
    `$1${nextVersion}$2`,
    'iOS CFBundleShortVersionString'
  );
  ios = replaceRequired(
    ios,
    /(<key>CFBundleVersion<\/key>\s*<string>)[^<]+(<\/string>)/,
    `$1${nextBuild}$2`,
    'iOS CFBundleVersion'
  );

  let widget;
  if (fs.existsSync(files.widgetInfo)) {
    widget = fs.readFileSync(files.widgetInfo, 'utf8');
    widget = replaceRequired(
      widget,
      /(<key>CFBundleShortVersionString<\/key>\s*<string>)[^<]+(<\/string>)/,
      `$1${nextVersion}$2`,
      'widget version'
    );
    widget = replaceRequired(
      widget,
      /(<key>CFBundleVersion<\/key>\s*<string>)[^<]+(<\/string>)/,
      `$1${nextBuild}$2`,
      'widget build number'
    );
  }

  fs.writeFileSync(files.package, `${JSON.stringify(packageJson, null, 2)}\n`);
  fs.writeFileSync(files.app, `${JSON.stringify(app, null, 2)}\n`);
  formatJsonFiles([files.package, files.app]);
  if (packageLock) {
    fs.writeFileSync(files.lock, `${JSON.stringify(packageLock, null, 2)}\n`);
  }

  fs.writeFileSync(files.android, android);
  fs.writeFileSync(files.ios, ios);
  if (widget !== undefined) {
    fs.writeFileSync(files.widgetInfo, widget);
  }

  renameAppStoreVersionFolder(projectDir, current.appVersion, nextVersion);

  assertReleaseVersionsMatch(projectDir);
  return { build: nextBuild, version: nextVersion };
}

if (require.main === module) {
  const projectDir = path.resolve(__dirname, '..');
  const result = bumpProjectVersions(projectDir, parseBumpRequest(process.argv.slice(2)));
  console.log(`Release: ${result.version} (${result.build})`);
}

module.exports = {
  assertReleaseVersionsMatch,
  bumpProjectVersions,
  bumpVersion,
  compareVersions,
  parseBumpRequest,
  parseBumpType,
  readReleaseVersions,
};
