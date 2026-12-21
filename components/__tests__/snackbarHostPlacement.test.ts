import { readFileSync, readdirSync, statSync } from 'fs';
import { join, relative } from 'path';

const ROOT = join(__dirname, '..', '..');
const HOST = '<SnackbarHost';

function read(relativePath: string): string {
  return readFileSync(join(ROOT, relativePath), 'utf8');
}

function tsxFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name === '__tests__' || name === 'node_modules') {
      continue;
    }
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      out.push(...tsxFiles(full));
    } else if (name.endsWith('.tsx')) {
      out.push(full);
    }
  }
  return out;
}

function importsNativeModal(text: string): boolean {
  const pattern = /import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*['"]react-native['"]/g;
  for (const match of text.matchAll(pattern)) {
    const names = match[1].split(',').map((name) => name.trim());
    if (names.some((name) => name === 'Modal' || name.startsWith('Modal '))) {
      return true;
    }
  }
  return false;
}

describe('snackbar host placement', () => {
  it.each([
    'components/theme/Modal.tsx',
    'components/theme/Modal.ios.tsx',
    'components/theme/Modal.web.tsx',
    'app/app/_layout.tsx',
  ])('%s mounts the snackbar host', (file) => {
    expect(read(file)).toContain(HOST);
  });

  it.each(['components/theme/Modal.tsx', 'components/theme/Modal.ios.tsx'])(
    '%s draws the host after children and before the app lock overlay',
    (file) => {
      const text = read(file);
      const children = text.indexOf('{children}');
      const host = text.indexOf(HOST);
      const lock = text.indexOf('<AppLockOverlay />');

      expect(children).toBeGreaterThan(-1);
      expect(host).toBeGreaterThan(children);
      expect(lock).toBeGreaterThan(host);
    }
  );

  it('draws the host after children in the web modal, so its dock sits inside the modal', () => {
    const text = read('components/theme/Modal.web.tsx');
    const first = text.indexOf(HOST);
    const last = text.lastIndexOf(HOST);

    expect(text.lastIndexOf('{children}')).toBeLessThan(last);
    expect(first).toBeLessThan(last);
    expect(text.match(/<SnackbarHost \/>/g)).toHaveLength(2);
  });

  it('draws the host before the app lock overlay in the root layout', () => {
    const text = read('app/app/_layout.tsx');

    expect(text.indexOf(HOST)).toBeLessThan(text.indexOf('<AppLockOverlay />'));
  });

  it('marks only the root layout host as the one above the bottom bar', () => {
    expect(read('app/app/_layout.tsx')).toContain('<SnackbarHost isRoot />');
    expect(read('components/theme/Modal.tsx')).toContain('<SnackbarHost />');
    expect(read('components/theme/Modal.ios.tsx')).toContain('<SnackbarHost />');
    expect(read('components/theme/Modal.web.tsx')).not.toContain('<SnackbarHost isRoot');
  });

  it('gives every file that renders a raw native Modal its own host, since a native Modal is its own window', () => {
    const dirs = ['components', 'app', 'context', 'hooks'].map((dir) => join(ROOT, dir));
    const offenders = dirs
      .flatMap((dir) => tsxFiles(dir))
      .map((full) => relative(ROOT, full))
      .filter((file) => importsNativeModal(read(file)))
      .filter((file) => !read(file).includes(HOST));

    expect(offenders).toEqual([]);
  });

  it('keeps the snackbar context out of the themed Modal so snackbars never get their own window', () => {
    expect(read('context/SnackbarContext.tsx')).not.toContain('@/components/theme/Modal');
  });
});
