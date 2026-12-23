import { readdirSync, readFileSync } from 'fs';
import { join, relative } from 'path';

const CATALOGUE_DIRECTORY = join(__dirname, '..');

function findStories(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      return findStories(path);
    }
    return entry.name.endsWith('.stories.tsx') ? [path] : [];
  });
}

const storyFiles = [
  ...findStories(join(CATALOGUE_DIRECTORY, 'stories')),
  ...findStories(join(CATALOGUE_DIRECTORY, 'web-stories')),
  join(CATALOGUE_DIRECTORY, 'stories', 'modals', 'ModalStoryHost.tsx'),
].map((path) => relative(CATALOGUE_DIRECTORY, path).replaceAll('\\', '/'));

describe('story files', () => {
  it('finds app, nested modal and website stories', () => {
    expect(storyFiles.some((path) => path.startsWith('stories/modals/'))).toBe(true);
    expect(storyFiles.some((path) => path.startsWith('web-stories/'))).toBe(true);
  });

  it.each(storyFiles)(
    '%s declares every render function with an args parameter so the Controls panel shows the preview controls',
    (name) => {
      const source = readFileSync(join(CATALOGUE_DIRECTORY, name), 'utf8');
      expect(source).not.toMatch(/render:\s*\(\s*\)\s*=>/);
      expect(source).not.toMatch(/render:\s*function\s+\w+\(\s*\)/);
    }
  );
});
