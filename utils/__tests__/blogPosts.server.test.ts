import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { blogTagSlug } from '@/components/website/blogRoutes';

import {
  BLOG_POSTS_PER_PAGE,
  getBlogCategories,
  loadBlogCategories,
  loadBlogCategorySummaries,
  loadBlogCategoryPage,
  loadBlogCategoryPageForRoute,
  loadBlogPost,
  loadBlogPostForRoute,
  loadBlogPostPage,
  loadBlogPostPageForRoute,
  loadBlogPostSummaries,
  loadBlogTagPage,
  loadBlogTagPageForRoute,
  loadBlogTagSummaries,
  paginateBlogPosts,
  parseBlogPostSummary,
  renderBlogPostMarkdown,
} from '../blogPosts.server';

describe('blogPosts.server', () => {
  const temporaryDirectories: string[] = [];

  afterEach(async () => {
    await Promise.all(
      temporaryDirectories
        .splice(0)
        .map((directory) => rm(directory, { force: true, recursive: true }))
    );
  });

  it('loads every shipped post with valid frontmatter, newest first', async () => {
    const posts = await loadBlogPostSummaries();

    expect(posts.length).toBeGreaterThan(0);
    expect(new Set(posts.map((post) => post.slug)).size).toBe(posts.length);

    for (const post of posts) {
      expect(post.slug).toMatch(/^[a-z0-9]+(?:[-_][a-z0-9]+)*(?:\/[a-z0-9]+(?:[-_][a-z0-9]+)*)*$/i);
      expect(post.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(post.title.trim()).not.toBe('');
      expect(post.category.trim()).not.toBe('');
      expect(post.excerpt.trim()).not.toBe('');
    }

    const dates = posts.map((post) => post.date);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it('renders every shipped post body to HTML without exposing Markdown to the client', async () => {
    const summaries = await loadBlogPostSummaries();
    const posts = await Promise.all(summaries.map((summary) => loadBlogPost(summary.slug)));

    for (const post of posts) {
      expect(post.html).toContain('<p>');
      expect(post.html).toContain('<h2>');
      expect(post.html).not.toContain('```');
      for (const [openTag] of post.html.matchAll(/<pre\b[^>]*>/g)) {
        expect(openTag).toMatch(/class="(hljs|mermaid)"/);
      }
    }

    const highlighted = posts.filter((post) =>
      /<pre class="hljs"><code class="language-[a-z]+">/.test(post.html)
    );
    expect(highlighted.length).toBeGreaterThan(0);
    expect(highlighted.some((post) => post.html.includes('<span class="hljs-keyword">'))).toBe(
      true
    );
  });

  it('leaves a mermaid fence as escaped source for the browser to draw, not as highlighted code', () => {
    const html = renderBlogPostMarkdown('```mermaid\nflowchart TD\n  A[<b>x</b>] --> B\n```');

    expect(html).toContain('<pre class="mermaid">flowchart TD');
    expect(html).toContain('A[&lt;b&gt;x&lt;/b&gt;] --&gt; B');
    expect(html).not.toContain('hljs');
    expect(html).not.toContain('<b>');
  });

  it('renders rich Markdown and keeps raw HTML and unsafe links inert', () => {
    const html = renderBlogPostMarkdown(`
## Examples

> A useful quote.

| Feature | Support |
| --- | --- |
| Tables | Yes |

\`\`\`typescript
const answer: number = 42;
\`\`\`

<script>alert('nope')</script>

[unsafe](javascript:alert('nope'))
`);

    expect(html).toContain('<h2>Examples</h2>');
    expect(html).toContain('<blockquote>');
    expect(html).toContain('<table>');
    expect(html).toContain('<code class="language-typescript">');
    expect(html).toContain('<span class="hljs-keyword">const</span>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('href="javascript:');
  });

  it('discovers nested Markdown files and sorts newest posts first', async () => {
    const directory = await mkdtemp(path.join(tmpdir(), 'musclog-blog-'));
    temporaryDirectories.push(directory);
    await mkdir(path.join(directory, '2026', '08'), { recursive: true });
    await mkdir(path.join(directory, '2025', '12'), { recursive: true });
    await writeFile(
      path.join(directory, '2026', '08', 'new.md'),
      '---\ntitle: New post\ndate: 2026-08-09\ncategory: updates\ntags: [Expo]\n---\nNewest body.\n'
    );
    await writeFile(
      path.join(directory, '2025', '12', 'old.md'),
      '---\ntitle: Old post\ndate: 2025-12-01\ncategory: updates\ntags: []\ndescription: A custom summary.\n---\nOld body.\n'
    );

    const posts = await loadBlogPostSummaries(directory);

    expect(posts.map((post) => post.slug)).toEqual(['2026/08/new', '2025/12/old']);
    expect(posts[1].excerpt).toBe('A custom summary.');

    const templatePost = await loadBlogPostForRoute('[...slug]', directory);
    expect(templatePost.slug).toBe('2026/08/new');
    expect(templatePost.html).toContain('<p>Newest body.</p>');
  });

  it('paginates sorted summaries without repeating posts', () => {
    const posts = Array.from({ length: 5 }, (_, index) => ({
      category: 'updates',
      date: `2026-08-0${5 - index}`,
      excerpt: `Summary ${index + 1}`,
      slug: `post-${index + 1}`,
      tags: [],
      title: `Post ${index + 1}`,
    }));
    const firstPage = paginateBlogPosts(posts, 1, 2);
    const secondPage = paginateBlogPosts(posts, 2, 2);
    const lastPage = paginateBlogPosts(posts, 3, 2);

    expect(firstPage).toMatchObject({ currentPage: 1, totalPages: 3, totalPosts: 5 });
    expect(firstPage.posts).toEqual(posts.slice(0, 2));
    expect(secondPage.posts).toEqual(posts.slice(2, 4));
    expect(lastPage.posts).toEqual(posts.slice(4, 5));
    expect([...firstPage.posts, ...secondPage.posts, ...lastPage.posts]).toEqual(posts);
  });

  it('lists categories and paginates only the posts in the requested category', async () => {
    const directory = await mkdtemp(path.join(tmpdir(), 'musclog-blog-categories-'));
    temporaryDirectories.push(directory);
    const updatePosts = Array.from({ length: BLOG_POSTS_PER_PAGE + 1 }, (_, index) => ({
      filename: `update-${index + 1}.md`,
      markdown: `---\ntitle: Update ${index + 1}\ndate: 2026-07-${String(index + 1).padStart(2, '0')}\ncategory: updates\ntags: []\n---\nUpdate body.\n`,
    }));

    await Promise.all([
      ...updatePosts.map(({ filename, markdown }) =>
        writeFile(path.join(directory, filename), markdown)
      ),
      writeFile(
        path.join(directory, 'retro.md'),
        '---\ntitle: Retro post\ndate: 2026-06-01\ncategory: retro\ntags: []\n---\nRetro body.\n'
      ),
    ]);

    const summaries = await loadBlogPostSummaries(directory);
    expect(getBlogCategories(summaries)).toEqual(['retro', 'updates']);
    await expect(loadBlogCategories(directory)).resolves.toEqual(['retro', 'updates']);

    const firstPage = await loadBlogCategoryPage('updates', 1, directory);
    const secondPage = await loadBlogCategoryPageForRoute('updates', '2', directory);
    const templatePage = await loadBlogCategoryPageForRoute('[category]', '[page]', directory);

    expect(firstPage).toMatchObject({
      category: 'updates',
      currentPage: 1,
      totalPages: 2,
      totalPosts: BLOG_POSTS_PER_PAGE + 1,
    });
    expect(firstPage.posts).toHaveLength(BLOG_POSTS_PER_PAGE);
    expect(secondPage.posts).toHaveLength(1);
    expect(secondPage.posts.every((post) => post.category === 'updates')).toBe(true);
    expect(templatePage).toMatchObject({ category: 'retro', currentPage: 1, totalPosts: 1 });
  });

  it('counts posts per category and sorts the categories', async () => {
    const directory = await mkdtemp(path.join(tmpdir(), 'musclog-blog-category-counts-'));
    temporaryDirectories.push(directory);
    const posts: Array<[string, string]> = [
      ['b-one.md', 'updates'],
      ['b-two.md', 'updates'],
      ['b-three.md', 'updates'],
      ['a-retro.md', 'retro'],
      ['c-nutrition.md', 'nutrition'],
    ];

    await Promise.all(
      posts.map(([filename, category], index) =>
        writeFile(
          path.join(directory, filename),
          `---\ntitle: Post ${index}\ndate: 2026-07-${String(index + 1).padStart(2, '0')}\ncategory: ${category}\ntags: []\n---\nBody.\n`
        )
      )
    );

    await expect(loadBlogCategorySummaries(directory)).resolves.toEqual([
      { category: 'nutrition', postCount: 1 },
      { category: 'retro', postCount: 1 },
      { category: 'updates', postCount: 3 },
    ]);
  });

  it('loads configured pages and handles Expo dynamic route templates', async () => {
    const firstPage = await loadBlogPostPage(1);
    const templatePage = await loadBlogPostPageForRoute('[page]');

    expect(firstPage.posts).toHaveLength(Math.min(BLOG_POSTS_PER_PAGE, firstPage.totalPosts));
    expect(templatePage).toEqual(firstPage);
  });

  it('rejects invalid and out-of-range blog pages', async () => {
    await expect(loadBlogPostPageForRoute('0')).rejects.toThrow('Invalid blog page');
    await expect(loadBlogPostPageForRoute('2.5')).rejects.toThrow('Invalid blog page');
    await expect(loadBlogPostPage(999)).rejects.toThrow('Blog page 999 does not exist');
    await expect(loadBlogCategoryPage('../updates', 1)).rejects.toThrow('Invalid blog category');
    await expect(loadBlogCategoryPage('not-a-category', 1)).rejects.toThrow(
      'Blog category not-a-category does not exist'
    );
  });

  it('rejects invalid required metadata with the source path', () => {
    expect(() =>
      parseBlogPostSummary(
        '---\ntitle: Missing fields\ndate: tomorrow\ncategory: development\ntags: [Expo]\n---\nBody',
        '2026/08/broken.md'
      )
    ).toThrow('Invalid blog frontmatter in 2026/08/broken.md: "date" must use YYYY-MM-DD');

    expect(() =>
      parseBlogPostSummary(
        '---\ntitle: Bad category\ndate: 2026-08-09\ncategory: Product updates\ntags: []\n---\nBody',
        '2026/08/bad-category.md'
      )
    ).toThrow(
      'Invalid blog frontmatter in 2026/08/bad-category.md: "category" must be a lowercase, kebab-case translation key'
    );
  });

  describe('highlightOnTag frontmatter', () => {
    const markdown = (field: string) =>
      `---\ntitle: Guide\ndate: 2026-08-09\ncategory: updates\ntags: []\n${field}\n---\nGuide body.`;

    it('keeps the old summary shape when absent and accepts an empty list', () => {
      expect(parseBlogPostSummary(markdown(''), 'guide.md')).not.toHaveProperty('highlightOnTag');
      expect(parseBlogPostSummary(markdown('highlightOnTag: []'), 'guide.md')).toHaveProperty(
        'highlightOnTag',
        []
      );
    });

    it('trims valid slugs and removes duplicates while preserving order', () => {
      const summary = parseBlogPostSummary(
        markdown('highlightOnTag: [workout-history, " strength-guide ", workout-history]'),
        'guide.md'
      );

      expect(summary.highlightOnTag).toEqual(['workout-history', 'strength-guide']);
    });

    it.each([
      ['null', 'null'],
      ['a scalar', 'workout-history'],
      ['non-string entry', '[workout-history, 2]'],
      ['empty entry', '[""]'],
      ['space-only entry', '["   "]'],
      ['spaces in slug', '["workout history"]'],
      ['uppercase slug', '[Workout-history]'],
      ['path traversal', '["../private"]'],
    ])('rejects %s and reports the source path', (_case, value) => {
      expect(() =>
        parseBlogPostSummary(markdown(`highlightOnTag: ${value}`), '2026/08/bad-guide.md')
      ).toThrow(
        'Invalid blog frontmatter in 2026/08/bad-guide.md: "highlightOnTag" must be an array of non-empty lowercase, kebab-case tag slugs'
      );
    });
  });

  it('rejects path traversal in post slugs', async () => {
    await expect(loadBlogPost(['..', 'secrets'])).rejects.toThrow('Invalid blog post slug');
  });

  describe('tags', () => {
    async function tagDirectory(): Promise<string> {
      const directory = await mkdtemp(path.join(tmpdir(), 'musclog-blog-tags-'));
      temporaryDirectories.push(directory);
      const post = (name: string, date: string, tags: string) =>
        writeFile(
          path.join(directory, `${name}.md`),
          `---\ntitle: ${name}\ndate: ${date}\ncategory: updates\ntags: ${tags}\n---\nBody of ${name}.\n`
        );
      await post('c', '2026-03-01', '[Expo, "open source"]');
      await post('b', '2026-02-01', '["Open Source", Expo, "Open-Source"]');
      await post('a', '2026-01-01', '[Privacy]');
      return directory;
    }

    it('counts each post once per tag and merges spelling variants', async () => {
      const summaries = await loadBlogTagSummaries(await tagDirectory());

      expect(summaries).toEqual([
        { label: 'Expo', postCount: 2, tag: 'expo' },
        { label: 'open source', postCount: 2, tag: 'open-source' },
        { label: 'Privacy', postCount: 1, tag: 'privacy' },
      ]);
    });

    it('pages one tag with only the posts that carry it', async () => {
      const directory = await tagDirectory();
      const page = await loadBlogTagPage('open-source', 1, directory);

      expect(page.tag).toBe('open-source');
      expect(page.tagLabel).toBe('open source');
      expect(page.posts.map((post) => post.slug)).toEqual(['c', 'b']);
      expect(page.totalPosts).toBe(2);
      await expect(loadBlogTagPage('missing', 1, directory)).rejects.toThrow(
        'Blog tag missing does not exist'
      );
      await expect(loadBlogTagPage('Not Safe', 1, directory)).rejects.toThrow('Invalid blog tag');
      await expect(loadBlogTagPage('expo', 2, directory)).rejects.toThrow(
        'Blog page 2 does not exist'
      );
    });

    it('returns all matching highlights only on page one without changing tag pagination', async () => {
      const directory = await mkdtemp(path.join(tmpdir(), 'musclog-blog-tag-highlights-'));
      temporaryDirectories.push(directory);
      const total = BLOG_POSTS_PER_PAGE + 2;
      await Promise.all(
        Array.from({ length: total }, (_, index) => {
          const date = `2026-04-${String(total - index).padStart(2, '0')}`;
          const tags = index < BLOG_POSTS_PER_PAGE + 1 ? '[workout-history]' : '[]';
          return writeFile(
            path.join(directory, `post-${index}.md`),
            `---\ntitle: Post ${index}\ndate: ${date}\ncategory: updates\ntags: ${tags}\n---\nBody.\n`
          );
        })
      );
      await Promise.all([
        writeFile(
          path.join(directory, 'new-guide.md'),
          '---\ntitle: New guide\ndate: 2026-05-03\ncategory: updates\ntags: []\nhighlightOnTag: [workout-history]\n---\nGuide.\n'
        ),
        writeFile(
          path.join(directory, 'old-guide.md'),
          '---\ntitle: Old guide\ndate: 2026-01-01\ncategory: updates\ntags: []\nhighlightOnTag: [workout-history]\n---\nGuide.\n'
        ),
        writeFile(
          path.join(directory, 'nutrition-guide.md'),
          '---\ntitle: Nutrition guide\ndate: 2026-05-01\ncategory: updates\ntags: [nutrition-guide]\nhighlightOnTag: [nutrition-guide]\n---\nGuide.\n'
        ),
      ]);

      const firstPage = await loadBlogTagPage('workout-history', 1, directory);
      const secondPage = await loadBlogTagPage('workout-history', 2, directory);
      const otherTagPage = await loadBlogTagPage('nutrition-guide', 1, directory);

      expect(firstPage.highlightedPosts?.map((post) => post.slug)).toEqual([
        'new-guide',
        'old-guide',
      ]);
      expect(firstPage.highlightedPosts?.[1].tags).not.toContain('workout-history');
      expect(firstPage.posts).toHaveLength(BLOG_POSTS_PER_PAGE);
      expect(firstPage.posts.every((post) => post.tags.includes('workout-history'))).toBe(true);
      expect(firstPage).toMatchObject({
        currentPage: 1,
        totalPages: 2,
        totalPosts: BLOG_POSTS_PER_PAGE + 1,
      });
      expect(secondPage.highlightedPosts).toEqual([]);
      expect(secondPage.posts).toHaveLength(1);
      expect(secondPage.posts[0].slug).toBe(`post-${BLOG_POSTS_PER_PAGE}`);
      expect(secondPage).toMatchObject({
        currentPage: 2,
        totalPages: 2,
        totalPosts: BLOG_POSTS_PER_PAGE + 1,
      });
      expect(otherTagPage.highlightedPosts?.map((post) => post.slug)).toEqual(['nutrition-guide']);
      expect(
        otherTagPage.highlightedPosts?.every((post) =>
          post.highlightOnTag?.includes('nutrition-guide')
        )
      ).toBe(true);
      expect(
        firstPage.highlightedPosts?.some((post) => post.highlightOnTag?.includes('nutrition-guide'))
      ).toBe(false);
    });

    it('resolves the static route template to the first tag', async () => {
      const page = await loadBlogTagPageForRoute('[tag]', '1', await tagDirectory());
      expect(page.tag).toBe('expo');
    });

    it('rejects a tag with nothing URL-safe in it, since it could not be linked', () => {
      expect(() =>
        parseBlogPostSummary(
          '---\ntitle: T\ndate: 2026-01-01\ncategory: updates\ntags: ["日本"]\n---\nBody',
          'bad.md'
        )
      ).toThrow('has no letters or digits to build a URL from');
    });

    it('gives every tag of the shipped posts a page', async () => {
      const posts = await loadBlogPostSummaries();
      const summaries = await loadBlogTagSummaries();
      const slugs = new Set(summaries.map(({ tag }) => tag));

      expect(slugs.size).toBeGreaterThan(0);
      for (const post of posts) {
        for (const tag of post.tags) {
          expect(slugs.has(blogTagSlug(tag))).toBe(true);
        }
      }
    });
  });

  describe('scheduled posts', () => {
    const originalNodeEnv = process.env.NODE_ENV;

    async function postDirectory(datesBySlug: Record<string, string>): Promise<string> {
      const directory = await mkdtemp(path.join(tmpdir(), 'musclog-blog-scheduled-'));
      temporaryDirectories.push(directory);
      await Promise.all(
        Object.entries(datesBySlug).map(([name, date]) =>
          writeFile(
            path.join(directory, `${name}.md`),
            `---\ntitle: ${name}\ndate: ${date}\ncategory: updates\ntags: []\n---\nBody of ${name}.\n`
          )
        )
      );
      return directory;
    }

    beforeEach(() => {
      jest.useFakeTimers({
        now: new Date('2026-12-25T12:00:00Z'),
        doNotFake: [
          'nextTick',
          'queueMicrotask',
          'setImmediate',
          'clearImmediate',
          'setTimeout',
          'clearTimeout',
          'setInterval',
          'clearInterval',
          'performance',
          'hrtime',
        ],
      });
    });

    afterEach(() => {
      jest.useRealTimers();
      if (originalNodeEnv === undefined) {
        delete process.env.NODE_ENV;
      } else {
        process.env.NODE_ENV = originalNodeEnv;
      }
    });

    it('leaves a post dated after today out of the listing, keeping today and the past', async () => {
      const directory = await postDirectory({
        future: '2026-12-26',
        today: '2026-12-25',
        past: '2026-12-01',
      });

      const summaries = await loadBlogPostSummaries(directory);

      expect(summaries.map((post) => post.slug)).toEqual(['today', 'past']);
    });

    it('refuses to load a scheduled post by its slug', async () => {
      const directory = await postDirectory({ future: '2026-12-26' });

      await expect(loadBlogPost('future', directory)).rejects.toThrow(
        'Blog post is scheduled for 2026-12-26 and is not published: future'
      );
    });

    it('lists and loads scheduled posts when NODE_ENV is development', async () => {
      process.env.NODE_ENV = 'development';
      const directory = await postDirectory({ future: '2026-12-26', today: '2026-12-25' });

      const summaries = await loadBlogPostSummaries(directory);
      const post = await loadBlogPost('future', directory);

      expect(summaries.map((summary) => summary.slug)).toEqual(['future', 'today']);
      expect(post.slug).toBe('future');
    });
  });
});
