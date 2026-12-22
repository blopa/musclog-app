import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const { isDeployDue, postDates } = require('../blog-posts-due') as {
  isDeployDue: (input: { event?: string; dates: string[]; today: string }) => boolean;
  postDates: (directory?: string) => string[];
};

describe('blog-posts-due', () => {
  describe('isDeployDue', () => {
    it.each(['push', 'workflow_dispatch', undefined])('is always due for %p', (event) => {
      expect(isDeployDue({ event, dates: [], today: '2026-12-25' })).toBe(true);
    });

    it('is due on a schedule only when a post is dated today', () => {
      expect(
        isDeployDue({ event: 'schedule', dates: ['2026-12-24', '2026-12-26'], today: '2026-12-25' })
      ).toBe(false);
      expect(
        isDeployDue({ event: 'schedule', dates: ['2026-12-24', '2026-12-25'], today: '2026-12-25' })
      ).toBe(true);
    });
  });

  describe('postDates', () => {
    let directory: string;

    beforeEach(async () => {
      directory = await mkdtemp(path.join(tmpdir(), 'musclog-blog-due-'));
    });

    afterEach(async () => {
      await rm(directory, { force: true, recursive: true });
    });

    it('reads the date of every Markdown post in nested folders, whatever its quoting', async () => {
      await mkdir(path.join(directory, '2026', '08'), { recursive: true });
      await writeFile(
        path.join(directory, '2026', '08', 'unquoted.md'),
        '---\ntitle: A\ndate: 2026-08-01\n---\nBody\n'
      );
      await writeFile(
        path.join(directory, '2026', '08', 'single.md'),
        "---\ntitle: B\ndate: '2026-08-02'\n---\nBody\n"
      );
      await writeFile(
        path.join(directory, 'double.md'),
        '---\ntitle: C\ndate: "2026-08-03"\n---\nBody\n'
      );
      await writeFile(path.join(directory, 'no-date.md'), '---\ntitle: D\n---\nBody\n');
      await writeFile(path.join(directory, 'no-frontmatter.md'), '# Plain\n');
      await writeFile(path.join(directory, 'notes.txt'), 'date: 2026-08-04\n');

      expect(postDates(directory).sort()).toEqual(['2026-08-01', '2026-08-02', '2026-08-03']);
    });
  });

  it('runs the blog deploy workflow on a schedule and gates the build on the due check', async () => {
    const workflow = await readFile(
      path.join(__dirname, '..', '..', '.github', 'workflows', 'deploy-gh-pages.yml'),
      'utf8'
    );

    expect(workflow).toMatch(/schedule:\s*\n\s*-\s*cron:\s*'[^']+'/);
    expect(workflow).toContain('node scripts/blog-posts-due.js');
    expect(workflow).toContain('needs: due');
    expect(workflow).toContain("needs.due.outputs.due == 'true'");
  });
});
