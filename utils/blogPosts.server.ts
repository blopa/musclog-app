import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import matter from 'gray-matter';
import hljs from 'highlight.js/lib/common';
import MarkdownIt from 'markdown-it';

import {
  BLOG_POSTS_PER_PAGE,
  blogTagSlug,
  isBlogPostPublished,
  SAFE_CATEGORY_KEY,
  SAFE_SLUG_SEGMENT,
  showsScheduledBlogPosts,
  totalBlogPages,
} from '@/components/website/blogRoutes';
import { blogGallery } from '@/utils/blogMarkdownGallery';
import { blogLinks } from '@/utils/blogMarkdownLinks';

export interface BlogPostSummary {
  category: string;
  date: string;
  excerpt: string;
  highlightOnTag?: string[];
  slug: string;
  tags: string[];
  title: string;
}

export interface BlogPost extends BlogPostSummary {
  html: string;
}

export interface BlogPostPage {
  currentPage: number;
  highlightedPosts?: BlogPostSummary[];
  posts: BlogPostSummary[];
  totalPages: number;
  totalPosts: number;
}

export interface BlogCategoryPostPage extends BlogPostPage {
  category: string;
}

export interface BlogTagPostPage extends BlogPostPage {
  tag: string;
  tagLabel: string;
}

interface BlogPostFrontmatter {
  category?: unknown;
  date?: unknown;
  description?: unknown;
  highlightOnTag?: unknown;
  tags?: unknown;
  title?: unknown;
}

const MARKDOWN_EXTENSION = /\.md$/i;
const ISO_CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;
const ROUTE_PAGE_NUMBER = /^[1-9]\d*$/;

const DEFAULT_POSTS_DIRECTORY = path.join(process.cwd(), 'app', '(website)', 'posts');

export { BLOG_POSTS_PER_PAGE };

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

const markdownRenderer = new MarkdownIt({
  breaks: false,
  html: false,
  linkify: true,
  typographer: true,
  highlight(code, language) {
    const normalizedLanguage = language.trim().toLowerCase();
    if (normalizedLanguage === 'mermaid') {
      return `<pre class="mermaid">${escapeHtml(code)}</pre>`;
    }

    let highlighted = escapeHtml(code);
    if (normalizedLanguage && hljs.getLanguage(normalizedLanguage)) {
      highlighted = hljs.highlight(code, {
        ignoreIllegals: true,
        language: normalizedLanguage,
      }).value;
    }

    const languageClass = normalizedLanguage
      ? ` class="language-${escapeHtml(normalizedLanguage)}"`
      : '';

    return `<pre class="hljs"><code${languageClass}>${highlighted}</code></pre>`;
  },
})
  .use(blogGallery)
  .use(blogLinks);

function frontmatterError(relativePath: string, message: string): Error {
  return new Error(`Invalid blog frontmatter in ${relativePath}: ${message}`);
}

function requiredString(value: unknown, field: string, relativePath: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw frontmatterError(relativePath, `"${field}" must be a non-empty string`);
  }

  return value.trim();
}

function normalizeDate(value: unknown, relativePath: string): string {
  const date = value instanceof Date ? value.toISOString().slice(0, 10) : value;
  if (typeof date !== 'string' || !ISO_CALENDAR_DATE.test(date)) {
    throw frontmatterError(relativePath, '"date" must use YYYY-MM-DD');
  }

  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw frontmatterError(relativePath, `"date" is not a valid calendar date: ${date}`);
  }

  return date;
}

function normalizeTags(value: unknown, relativePath: string): string[] {
  if (!Array.isArray(value) || value.some((tag) => typeof tag !== 'string' || tag.trim() === '')) {
    throw frontmatterError(relativePath, '"tags" must be an array of non-empty strings');
  }

  const tags = value.map((tag) => tag.trim());
  const unlinkable = tags.find((tag) => blogTagSlug(tag) === '');
  if (unlinkable !== undefined) {
    throw frontmatterError(
      relativePath,
      `"tags" entry "${unlinkable}" has no letters or digits to build a URL from`
    );
  }

  return tags;
}

function normalizeCategory(value: unknown, relativePath: string): string {
  const category = requiredString(value, 'category', relativePath);
  if (!SAFE_CATEGORY_KEY.test(category)) {
    throw frontmatterError(
      relativePath,
      '"category" must be a lowercase, kebab-case translation key'
    );
  }

  return category;
}

function normalizeHighlightOnTag(value: unknown, relativePath: string): string[] {
  if (
    !Array.isArray(value) ||
    value.some(
      (tag) => typeof tag !== 'string' || tag.trim() === '' || !SAFE_CATEGORY_KEY.test(tag.trim())
    )
  ) {
    throw frontmatterError(
      relativePath,
      '"highlightOnTag" must be an array of non-empty lowercase, kebab-case tag slugs'
    );
  }

  return [...new Set(value.map((tag: string) => tag.trim()))];
}

function excerptFromContent(content: string): string {
  const prose = content
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}(?:#{1,6}\s+|>\s?)/gm, '')
    .replace(/[*_~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (prose.length <= 180) {
    return prose;
  }

  const shortened = prose.slice(0, 181);
  const lastSpace = shortened.lastIndexOf(' ');
  return `${shortened.slice(0, lastSpace > 120 ? lastSpace : 180).trimEnd()}…`;
}

function slugFromRelativePath(relativePath: string): string {
  const normalizedPath = relativePath.replaceAll('\\', '/');
  const slug = normalizedPath.replace(MARKDOWN_EXTENSION, '');
  const segments = slug.split('/');

  if (segments.some((segment) => !SAFE_SLUG_SEGMENT.test(segment))) {
    throw frontmatterError(
      normalizedPath,
      'file and directory names must contain only letters, numbers, hyphens, or underscores'
    );
  }

  return slug;
}

function normalizedSlug(slug: string | string[]): string {
  const segments = Array.isArray(slug) ? slug : slug.split('/');
  if (segments.length === 0 || segments.some((segment) => !SAFE_SLUG_SEGMENT.test(segment))) {
    throw new Error('Invalid blog post slug');
  }

  return segments.join('/');
}

export function parseBlogPostSummary(markdown: string, relativePath: string): BlogPostSummary {
  const { content, data } = matter(markdown);
  const frontmatter = data as BlogPostFrontmatter;
  const normalizedPath = relativePath.replaceAll('\\', '/');
  const description =
    frontmatter.description == null
      ? excerptFromContent(content)
      : requiredString(frontmatter.description, 'description', normalizedPath);

  const summary: BlogPostSummary = {
    category: normalizeCategory(frontmatter.category, normalizedPath),
    date: normalizeDate(frontmatter.date, normalizedPath),
    excerpt: description,
    slug: slugFromRelativePath(normalizedPath),
    tags: normalizeTags(frontmatter.tags, normalizedPath),
    title: requiredString(frontmatter.title, 'title', normalizedPath),
  };

  if (frontmatter.highlightOnTag !== undefined) {
    summary.highlightOnTag = normalizeHighlightOnTag(frontmatter.highlightOnTag, normalizedPath);
  }

  return summary;
}

export function renderBlogPostMarkdown(markdown: string): string {
  return markdownRenderer.render(markdown);
}

async function markdownFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = await Promise.all(
    entries.map(async (entry) => {
      const entryPath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        return markdownFiles(entryPath);
      }

      return entry.isFile() && MARKDOWN_EXTENSION.test(entry.name) ? [entryPath] : [];
    })
  );

  return files.flat();
}

async function readBlogPostSummaries(postsDirectory: string): Promise<BlogPostSummary[]> {
  const files = await markdownFiles(postsDirectory);
  const posts = await Promise.all(
    files.map(async (file) => {
      const relativePath = path.relative(postsDirectory, file);
      return parseBlogPostSummary(await readFile(file, 'utf8'), relativePath);
    })
  );

  const visible = showsScheduledBlogPosts()
    ? posts
    : posts.filter((post) => isBlogPostPublished(post.date));

  return visible.sort((left, right) => {
    const dateOrder = right.date.localeCompare(left.date);
    return dateOrder !== 0 ? dateOrder : left.title.localeCompare(right.title);
  });
}

const summariesByDirectory = new Map<string, Promise<BlogPostSummary[]>>();

export function loadBlogPostSummaries(
  postsDirectory = DEFAULT_POSTS_DIRECTORY
): Promise<BlogPostSummary[]> {
  const cached = summariesByDirectory.get(postsDirectory);
  if (cached) {
    return cached;
  }

  const pending = readBlogPostSummaries(postsDirectory).catch((error: unknown) => {
    summariesByDirectory.delete(postsDirectory);
    throw error;
  });
  summariesByDirectory.set(postsDirectory, pending);

  return pending;
}

export function getBlogCategories(posts: BlogPostSummary[]): string[] {
  return [...new Set(posts.map((post) => post.category))].sort((left, right) =>
    left.localeCompare(right)
  );
}

export async function loadBlogCategories(
  postsDirectory = DEFAULT_POSTS_DIRECTORY
): Promise<string[]> {
  return getBlogCategories(await loadBlogPostSummaries(postsDirectory));
}

export interface BlogCategorySummary {
  category: string;
  postCount: number;
}

export async function loadBlogCategorySummaries(
  postsDirectory = DEFAULT_POSTS_DIRECTORY
): Promise<BlogCategorySummary[]> {
  const posts = await loadBlogPostSummaries(postsDirectory);

  return getBlogCategories(posts).map((category) => ({
    category,
    postCount: posts.filter((post) => post.category === category).length,
  }));
}

export interface BlogTagSummary {
  postCount: number;
  tag: string;
  label: string;
}

export function getBlogTagSummaries(posts: BlogPostSummary[]): BlogTagSummary[] {
  const byTag = new Map<string, BlogTagSummary>();

  for (const post of posts) {
    for (const slug of new Set(post.tags.map(blogTagSlug))) {
      const existing = byTag.get(slug);
      if (existing) {
        existing.postCount += 1;
        continue;
      }

      const label = post.tags.find((tag) => blogTagSlug(tag) === slug) ?? slug;
      byTag.set(slug, { label, postCount: 1, tag: slug });
    }
  }

  return [...byTag.values()].sort((left, right) => left.label.localeCompare(right.label));
}

export async function loadBlogTagSummaries(
  postsDirectory = DEFAULT_POSTS_DIRECTORY
): Promise<BlogTagSummary[]> {
  return getBlogTagSummaries(await loadBlogPostSummaries(postsDirectory));
}

export function postsWithTag(posts: BlogPostSummary[], tag: string): BlogPostSummary[] {
  return posts.filter((post) => post.tags.some((postTag) => blogTagSlug(postTag) === tag));
}

export function paginateBlogPosts(
  posts: BlogPostSummary[],
  currentPage: number,
  postsPerPage = BLOG_POSTS_PER_PAGE
): BlogPostPage {
  if (!Number.isInteger(currentPage) || currentPage < 1) {
    throw new Error('Blog page must be a positive integer');
  }

  const totalPages = totalBlogPages(posts.length, postsPerPage);
  if (currentPage > totalPages) {
    throw new Error(`Blog page ${currentPage} does not exist`);
  }

  const start = (currentPage - 1) * postsPerPage;

  return {
    currentPage,
    posts: posts.slice(start, start + postsPerPage),
    totalPages,
    totalPosts: posts.length,
  };
}

/**
 * A dynamic route parameter as a single string.
 *
 * Expo's static manifest evaluates the UNRESOLVED route template too, so every loader is also
 * called once with the literal segment (`[page]`, `[category]`, `[...slug]`) alongside the paths
 * `generateStaticParams` returned. `templateFallback` is what that call renders instead — the
 * loaders below cannot simply reject it, or the export fails.
 */
function resolveRouteParam(
  value: string | string[],
  template: string,
  templateFallback: string
): string {
  const joined = Array.isArray(value) ? value.join('/') : value;
  return joined === template ? templateFallback : joined;
}

function routePageNumber(page: string | string[], invalidMessage: string): number {
  const resolved = resolveRouteParam(page, '[page]', '1');
  if (!ROUTE_PAGE_NUMBER.test(resolved)) {
    throw new Error(invalidMessage);
  }

  return Number(resolved);
}

export async function loadBlogPostPage(
  currentPage: number,
  postsDirectory = DEFAULT_POSTS_DIRECTORY
): Promise<BlogPostPage> {
  return paginateBlogPosts(await loadBlogPostSummaries(postsDirectory), currentPage);
}

export async function loadBlogPostPageForRoute(
  page: string | string[],
  postsDirectory = DEFAULT_POSTS_DIRECTORY
): Promise<BlogPostPage> {
  return loadBlogPostPage(routePageNumber(page, 'Invalid blog page'), postsDirectory);
}

export async function loadBlogCategoryPage(
  category: string,
  currentPage: number,
  postsDirectory = DEFAULT_POSTS_DIRECTORY
): Promise<BlogCategoryPostPage> {
  if (!SAFE_CATEGORY_KEY.test(category)) {
    throw new Error('Invalid blog category');
  }

  const categoryPosts = (await loadBlogPostSummaries(postsDirectory)).filter(
    (post) => post.category === category
  );
  if (categoryPosts.length === 0) {
    throw new Error(`Blog category ${category} does not exist`);
  }

  return {
    category,
    ...paginateBlogPosts(categoryPosts, currentPage),
  };
}

export async function loadBlogTagPage(
  tag: string,
  currentPage: number,
  postsDirectory = DEFAULT_POSTS_DIRECTORY
): Promise<BlogTagPostPage> {
  if (!SAFE_CATEGORY_KEY.test(tag)) {
    throw new Error('Invalid blog tag');
  }

  const posts = await loadBlogPostSummaries(postsDirectory);
  const tagPosts = postsWithTag(posts, tag);
  const summary = getBlogTagSummaries(posts).find((candidate) => candidate.tag === tag);
  if (!summary) {
    throw new Error(`Blog tag ${tag} does not exist`);
  }

  return {
    tag,
    tagLabel: summary.label,
    highlightedPosts:
      currentPage === 1 ? posts.filter((post) => post.highlightOnTag?.includes(tag)) : [],
    ...paginateBlogPosts(tagPosts, currentPage),
  };
}

export async function loadBlogTagPageForRoute(
  tag: string | string[],
  page: string | string[] = '1',
  postsDirectory = DEFAULT_POSTS_DIRECTORY
): Promise<BlogTagPostPage> {
  const [firstTag] = await loadBlogTagSummaries(postsDirectory);
  const resolvedTag = resolveRouteParam(tag, '[tag]', firstTag?.tag ?? '');
  if (!resolvedTag) {
    throw new Error('Cannot render the static blog tag template without any tags');
  }

  return loadBlogTagPage(
    resolvedTag,
    routePageNumber(page, 'Invalid blog tag page'),
    postsDirectory
  );
}

export async function loadBlogCategoryPageForRoute(
  category: string | string[],
  page: string | string[] = '1',
  postsDirectory = DEFAULT_POSTS_DIRECTORY
): Promise<BlogCategoryPostPage> {
  const [firstCategory] = await loadBlogCategories(postsDirectory);
  const resolvedCategory = resolveRouteParam(category, '[category]', firstCategory ?? '');
  if (!resolvedCategory) {
    throw new Error('Cannot render the static blog category template without any categories');
  }

  return loadBlogCategoryPage(
    resolvedCategory,
    routePageNumber(page, 'Invalid blog category page'),
    postsDirectory
  );
}

export async function loadBlogPost(
  slug: string | string[],
  postsDirectory = DEFAULT_POSTS_DIRECTORY
): Promise<BlogPost> {
  const postSlug = normalizedSlug(slug);
  const relativePath = `${postSlug}.md`;
  const markdown = await readFile(
    path.join(postsDirectory, ...postSlug.split('/')) + '.md',
    'utf8'
  );
  const { content } = matter(markdown);
  const summary = parseBlogPostSummary(markdown, relativePath);
  if (!showsScheduledBlogPosts() && !isBlogPostPublished(summary.date)) {
    throw new Error(`Blog post is scheduled for ${summary.date} and is not published: ${postSlug}`);
  }

  return {
    ...summary,
    html: renderBlogPostMarkdown(content),
  };
}

export async function loadBlogPostForRoute(
  slug: string | string[],
  postsDirectory = DEFAULT_POSTS_DIRECTORY
): Promise<BlogPost> {
  const [firstPost] = await loadBlogPostSummaries(postsDirectory);
  const resolvedSlug = resolveRouteParam(slug, '[...slug]', firstPost?.slug ?? '');
  if (!resolvedSlug) {
    throw new Error('Cannot render the static blog route template without any posts');
  }

  return loadBlogPost(resolvedSlug, postsDirectory);
}
