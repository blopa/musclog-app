import { existsSync, readdirSync, readFileSync, statSync } from 'fs';
import { dirname, join, relative, sep } from 'path';

const ROOT = join(__dirname, '..', '..');

const SKIPPED_DIRECTORIES = new Set([
  'node_modules',
  'vendor',
  'dist',
  'android',
  'ios',
  '.expo',
  'docs',
  'scripts',
  'premium-worker',
  'cloud-worker',
  'infra',
  'gameboy',
  'tiny-decision-model',
  'coach-context-model',
  'public',
  'screenshots',
  'tests',
  '__tests__',
]);

const SKIPPED_PATHS = new Set([
  'services/premium-worker',
  'services/premium-worker/',
  'services/cloud-worker',
  'services/cloud-worker/',
]);

const ENGINE_TARGETS = [
  'services/scales/',
  'utils/scales/',
  'database/services/ScaleReadingService',
  'services/devices/radioArbiter',
];

const SCALE_CAPTURE = 'app/app/test/scale-capture';

const SPECIFIER_PATTERNS = [
  /\bfrom\s+['"]([^'"]+)['"]/g,
  /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  /\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  /\bimport\s+['"]([^'"]+)['"]/g,
];

function sourceFiles(folder: string): string[] {
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);
    const relativePath = relative(ROOT, path).split(sep).join('/');
    if (SKIPPED_DIRECTORIES.has(name) || SKIPPED_PATHS.has(relativePath)) {
      return [];
    }

    if (statSync(path).isDirectory()) {
      return sourceFiles(path);
    }

    return /\.(ts|tsx)$/.test(name) && !name.endsWith('.d.ts') ? [path] : [];
  });
}

function repoPath(path: string): string {
  return relative(ROOT, path).split(sep).join('/');
}

function resolveSpecifier(importer: string, specifier: string): string | null {
  if (specifier.startsWith('@/')) {
    return specifier.slice(2).replace(/\.(ts|tsx|js)$/, '');
  }

  if (specifier.startsWith('.')) {
    const resolved = repoPath(join(dirname(join(ROOT, importer)), specifier));

    return resolved.replace(/\.(ts|tsx|js)$/, '');
  }

  return null;
}

function importsOf(file: string): { specifier: string; target: string | null }[] {
  const source = readFileSync(join(ROOT, file), 'utf8');
  const found: { specifier: string; target: string | null }[] = [];

  for (const pattern of SPECIFIER_PATTERNS) {
    for (const match of source.matchAll(pattern)) {
      const specifier = match[1];
      found.push({ specifier, target: resolveSpecifier(file, specifier) });
    }
  }

  return found;
}

function isEngineTarget(target: string | null): boolean {
  if (target === null) {
    return false;
  }

  return ENGINE_TARGETS.some((prefix) =>
    prefix.endsWith('/') ? target.startsWith(prefix) : target === prefix
  );
}

function isCaptureTarget(target: string | null): boolean {
  return target === SCALE_CAPTURE;
}

function allowedEngineImport(importer: string, target: string): boolean {
  if (importer.startsWith('services/scales/') || importer.startsWith('utils/scales/')) {
    return true;
  }

  if (
    importer === 'database/services/ScaleReadingService.ts' ||
    importer === 'database/models/ScaleReading.ts' ||
    importer === 'app/app/test/scale-capture.tsx' ||
    importer === 'services/devices/radioArbiter.ts'
  ) {
    return true;
  }

  if (importer === 'hooks/useDeviceDiscovery.ts') {
    return target === 'services/devices/radioArbiter';
  }

  if (importer === 'database/services/weighInTwins.ts' || importer === 'services/cloud/settle.ts') {
    return target === 'utils/scales/weighInMatch';
  }

  return false;
}

const FILES = sourceFiles(ROOT).map(repoPath);

function importsIntoEngine(): { importer: string; specifier: string; target: string }[] {
  return FILES.flatMap((file) =>
    importsOf(file)
      .filter((entry) => isEngineTarget(entry.target))
      .map((entry) => ({
        importer: file,
        specifier: entry.specifier,
        target: entry.target as string,
      }))
  );
}

function importsOfCapture(): string[] {
  return FILES.filter((file) => importsOf(file).some((entry) => isCaptureTarget(entry.target)));
}

jest.setTimeout(120_000);

describe('scale engine isolation', () => {
  it('walks the whole source tree before judging it', () => {
    expect(FILES.length).toBeGreaterThan(300);
    expect(FILES).toContain('app/_layout.tsx');
    expect(FILES).toContain('database/services/ScaleReadingService.ts');
  });

  it('is imported only by the files allowed to use it', () => {
    const unexpected = importsIntoEngine()
      .filter((entry) => !allowedEngineImport(entry.importer, entry.target))
      .map((entry) => `${entry.importer} imports ${entry.specifier}`);

    expect(unexpected).toEqual([]);
  });

  it('keeps the health sync to the match helper alone', () => {
    const scaleTargetsOf = (file: string) =>
      importsOf(file)
        .map((entry) => entry.target)
        .filter(
          (target) =>
            target !== null && (target.includes('scales') || target.includes('ScaleReading'))
        );

    for (const file of [
      'services/healthConnectFitness.ts',
      'services/healthConnectFitness.ios.ts',
    ]) {
      expect(importsOf(file).map((entry) => entry.target)).toContain(
        'database/services/weighInTwins'
      );
      expect({ file, scaleTargets: scaleTargetsOf(file) }).toEqual({ file, scaleTargets: [] });
    }

    expect(scaleTargetsOf('database/services/weighInTwins.ts')).toEqual([
      'utils/scales/weighInMatch',
    ]);
  });

  it('is not imported by the scale capture screen from any file', () => {
    expect(importsOfCapture()).toEqual([]);
  });

  it('is not reached from app start', () => {
    const bootHooks = readdirSync(join(ROOT, 'hooks/boot')).map((name) => `hooks/boot/${name}`);
    const startFiles = [
      'app/_layout.tsx',
      'components/AppBoot.tsx',
      ...bootHooks,
      'app/app/_layout.tsx',
    ];

    for (const file of startFiles) {
      if (!existsSync(join(ROOT, file))) {
        continue;
      }

      const engineImports = importsOf(file).filter((entry) => isEngineTarget(entry.target));

      expect({ file, engineImports: engineImports.map((entry) => entry.specifier) }).toEqual({
        file,
        engineImports: [],
      });
    }
  });

  it('keeps the scale capture screen behind the production guard', () => {
    const layout = readFileSync(join(ROOT, 'app/app/test/_layout.tsx'), 'utf8');

    expect(layout).toContain('isProduction');
  });
});
