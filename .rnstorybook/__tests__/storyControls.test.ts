import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

const STORIES_DIRECTORY = join(__dirname, '..', 'stories');
const storyFiles = readdirSync(STORIES_DIRECTORY).filter((name) => name.endsWith('.stories.tsx'));

describe('story files', () => {
  it('finds the stories', () => {
    expect(storyFiles.length).toBeGreaterThan(0);
  });

  it.each(storyFiles)(
    '%s declares every render function with an args parameter so the Controls panel shows the preview controls',
    (name) => {
      const source = readFileSync(join(STORIES_DIRECTORY, name), 'utf8');

      expect(source).not.toMatch(/render:\s*\(\s*\)\s*=>/);
    }
  );
});
