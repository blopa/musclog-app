import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import routes from '@/components/website/websiteRoutes.json';
import {
  BLOG_CATEGORIES_PATH,
  BLOG_TAGS_PATH,
  blogCategoryPath,
  blogListingPath,
  blogPagePath,
  blogPagePathsAfterFirst,
  blogTagPagePathsAfterFirst,
  blogTagPath,
  blogDateKey,
  blogTagSlug,
  isBlogPostPublished,
  showsScheduledBlogPosts,
  totalBlogPages,
} from '@/components/website/blogRoutes';

import { loadBlogPostPage, loadBlogPostPageForRoute, paginateBlogPosts } from '../blogPosts.server';

const { blogCategoryPaths, blogPaginationPaths } =
  require('../../scripts/generate-web-seo-files') as {
    blogCategoryPaths: (counts: Record<string, number>, postsPerPage?: number) => string[];
    blogPaginationPaths: (postCount: number, postsPerPage?: number) => string[];
  };

describe('blogRoutes', () => {
  it('names the category index at /blog/category, the parent of every category page', () => {
    expect(BLOG_CATEGORIES_PATH).toBe('/blog/category');
    expect(blogCategoryPath('retro').startsWith(BLOG_CATEGORIES_PATH + '/')).toBe(true);
    expect(routes.blogCategories.path).toBe(BLOG_CATEGORIES_PATH);
  });

  it('names the tag index at /blog/tag, the parent of every tag page', () => {
    expect(BLOG_TAGS_PATH).toBe('/blog/tag');
    expect(blogTagPath('expo')).toBe('/blog/tag/expo');
    expect(blogTagPath('expo', 3)).toBe('/blog/tag/expo/page/3');
    expect(blogTagPagePathsAfterFirst(25, 10, 'expo')).toEqual([
      '/blog/tag/expo/page/2',
      '/blog/tag/expo/page/3',
    ]);
    expect(routes.blogTags.path).toBe(BLOG_TAGS_PATH);
  });

  it('turns a free-text tag into a URL-safe slug and merges spelling variants', () => {
    expect(blogTagSlug('1RM calculator')).toBe('1rm-calculator');
    expect(blogTagSlug('Open Source')).toBe(blogTagSlug('open  source'));
    expect(blogTagSlug('Café: Reps!')).toBe('cafe-reps');
    expect(blogTagSlug('Warm-up sets')).toBe('warm-up-sets');
    expect(blogTagSlug('日本')).toBe('');
    expect(blogTagSlug('!!!')).toBe('');
  });

  it('keeps page one at the bare path so a listing has exactly one URL', () => {
    expect(blogPagePath(1)).toBe('/blog');
    expect(blogPagePath(2)).toBe('/blog/page/2');
    expect(blogCategoryPath('retro')).toBe('/blog/category/retro');
    expect(blogCategoryPath('retro', 3)).toBe('/blog/category/retro/page/3');
    expect(blogListingPath(2)).toBe('/blog/page/2');
    expect(blogListingPath(2, 'retro')).toBe('/blog/category/retro/page/2');
  });

  it('always reports at least one page, so an empty blog still has /blog', () => {
    expect(totalBlogPages(0, 10)).toBe(1);
    expect(totalBlogPages(10, 10)).toBe(1);
    expect(totalBlogPages(11, 10)).toBe(2);
  });

  it('rejects nonsensical pagination inputs rather than emitting broken URLs', () => {
    expect(() => totalBlogPages(5, 0)).toThrow('Blog posts per page must be a positive integer');
    expect(() => totalBlogPages(5, 1.5)).toThrow('Blog posts per page must be a positive integer');
    expect(() => totalBlogPages(-1, 10)).toThrow('Blog post count must be a non-negative integer');
  });

  it('lists only the pages after the first, which the caller already has', () => {
    expect(blogPagePathsAfterFirst(0, 2)).toEqual([]);
    expect(blogPagePathsAfterFirst(2, 2)).toEqual([]);
    expect(blogPagePathsAfterFirst(5, 2)).toEqual(['/blog/page/2', '/blog/page/3']);
    expect(blogPagePathsAfterFirst(3, 2, 'retro')).toEqual(['/blog/category/retro/page/2']);
  });
});

describe('sitemap and router agree on which blog pages exist', () => {
  let directory: string;

  beforeEach(async () => {
    directory = await mkdtemp(path.join(tmpdir(), 'musclog-blog-routes-'));
  });

  afterEach(async () => {
    await rm(directory, { force: true, recursive: true });
  });

  it('emits a sitemap entry for exactly the pages a loader will render', async () => {
    const postCount = 23;
    await Promise.all(
      Array.from({ length: postCount }, (_, index) =>
        writeFile(
          path.join(directory, `post-${index}.md`),
          `---\ntitle: Post ${index}\ndate: 2026-08-${String((index % 28) + 1).padStart(2, '0')}\ncategory: retro\ntags: []\n---\nBody`
        )
      )
    );

    const { totalPages } = await loadBlogPostPage(1, directory);
    const sitemapPaths = blogPaginationPaths(postCount);

    expect(sitemapPaths).toHaveLength(totalPages - 1);

    for (const [index] of sitemapPaths.entries()) {
      const page = await loadBlogPostPageForRoute(String(index + 2), directory);
      expect(page.currentPage).toBe(index + 2);
      expect(page.posts.length).toBeGreaterThan(0);
    }

    await expect(loadBlogPostPage(totalPages + 1, directory)).rejects.toThrow('does not exist');
  });

  it('emits the same category page count the loader paginates to', () => {
    const counts = { retro: 23, updates: 4 };
    const paths = blogCategoryPaths(counts);

    for (const [category, postCount] of Object.entries(counts)) {
      const posts = Array.from({ length: postCount }, (_, index) => ({
        category,
        date: '2026-08-01',
        excerpt: '',
        slug: `${category}-${index}`,
        tags: [],
        title: `Post ${index}`,
      }));
      const { totalPages } = paginateBlogPosts(posts, 1);

      expect(paths.filter((route) => route.startsWith(`/blog/category/${category}`))).toHaveLength(
        totalPages
      );
    }
  });
});

describe('blog publication date', () => {
  it('publishes a post dated today or earlier and holds back one dated after today', () => {
    const now = new Date('2026-12-26T12:00:00Z');

    expect(isBlogPostPublished('2026-12-26', now)).toBe(true);
    expect(isBlogPostPublished('2026-12-25', now)).toBe(true);
    expect(isBlogPostPublished('2026-12-27', now)).toBe(false);
  });

  it('takes the calendar date in UTC', () => {
    expect(blogDateKey(new Date('2026-12-26T23:30:00Z'))).toBe('2026-12-26');
    expect(blogDateKey(new Date('2026-12-27T00:30:00Z'))).toBe('2026-12-27');
  });

  it('shows scheduled posts only when NODE_ENV is development', () => {
    expect(showsScheduledBlogPosts({ NODE_ENV: 'development' } as NodeJS.ProcessEnv)).toBe(true);
    expect(showsScheduledBlogPosts({ NODE_ENV: 'production' } as NodeJS.ProcessEnv)).toBe(false);
    expect(showsScheduledBlogPosts({ NODE_ENV: 'test' } as NodeJS.ProcessEnv)).toBe(false);
    expect(showsScheduledBlogPosts({} as NodeJS.ProcessEnv)).toBe(false);
  });
});
