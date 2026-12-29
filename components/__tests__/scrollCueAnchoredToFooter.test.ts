import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '..', '..');

function sourceFiles(dir: string): string[] {
  return readdirSync(join(root, dir)).flatMap((name) => {
    if (name === '__tests__' || name === 'node_modules') {
      return [];
    }

    const relative = join(dir, name);

    if (statSync(join(root, relative)).isDirectory()) {
      return sourceFiles(relative);
    }

    return /\.tsx$/.test(name) ? [relative] : [];
  });
}

describe('the "more below" cue above a floating footer', () => {
  const files = [...sourceFiles('components'), ...sourceFiles('app')];

  it('is drawn inside the footer, never placed from a measured footer height', () => {
    const withFooter = files
      .map((file) => ({
        file,
        text: readFileSync(join(root, file), 'utf8').replace(/\s+/g, ' '),
      }))
      .filter(({ text }) => text.includes('<PinnedFooter'));
    const offenders = withFooter
      .filter(({ text }) => text.includes('{FadeIndicator}') && !text.includes('topAccessory={'))
      .map(({ file }) => file);

    expect(withFooter.map(({ file }) => file)).toContain('components/modals/FullScreenModal.tsx');
    expect(offenders).toEqual([]);
  });

  it('only FullScreenModal may size anything from scrollCueBottom(footerHeight)', () => {
    const users = files.filter((file) =>
      readFileSync(join(root, file), 'utf8').includes('scrollCueBottom(')
    );

    expect(users).toEqual(['components/modals/FullScreenModal.tsx']);
  });

  it('never positions a cue layer with a bottom offset taken from state', () => {
    const offenders = files.filter(
      (file) =>
        /bottom:\s*(footerHeight|scrollCueBottom)/.test(readFileSync(join(root, file), 'utf8')) &&
        !file.endsWith('FullScreenModal.tsx')
    );

    expect(offenders).toEqual([]);
  });
});
