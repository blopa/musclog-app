const blogConfig = require('./blogConfig.json');

const BLOG_POSTS_PER_PAGE = blogConfig.postsPerPage;

const SAFE_SLUG_SEGMENT = /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/i;

const SAFE_CATEGORY_KEY = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function blogDateKey(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

function isBlogPostPublished(postDate, now = new Date()) {
  return postDate <= blogDateKey(now);
}

function showsScheduledBlogPosts(env = process.env) {
  return env.NODE_ENV === 'development';
}

function totalBlogPages(postCount, postsPerPage = BLOG_POSTS_PER_PAGE) {
  if (!Number.isInteger(postsPerPage) || postsPerPage < 1) {
    throw new Error('Blog posts per page must be a positive integer');
  }

  if (!Number.isInteger(postCount) || postCount < 0) {
    throw new Error('Blog post count must be a non-negative integer');
  }

  return Math.max(1, Math.ceil(postCount / postsPerPage));
}

function blogPostPath(slug) {
  return `/blog/${slug}`;
}

function blogPagePath(page) {
  return page === 1 ? '/blog' : `/blog/page/${page}`;
}

const BLOG_CATEGORIES_PATH = '/blog/category';

function blogCategoryPath(category, page = 1) {
  const root = `${BLOG_CATEGORIES_PATH}/${category}`;
  return page === 1 ? root : `${root}/page/${page}`;
}

function blogListingPath(page, category) {
  return category ? blogCategoryPath(category, page) : blogPagePath(page);
}

const BLOG_TAGS_PATH = '/blog/tag';

function blogTagSlug(tag) {
  return String(tag)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function blogTagPath(tag, page = 1) {
  const root = `${BLOG_TAGS_PATH}/${tag}`;
  return page === 1 ? root : `${root}/page/${page}`;
}

function blogPagePathsAfterFirst(postCount, postsPerPage = BLOG_POSTS_PER_PAGE, category) {
  const pageCount = totalBlogPages(postCount, postsPerPage);
  return Array.from({ length: pageCount - 1 }, (_, index) => blogListingPath(index + 2, category));
}

function blogTagPagePathsAfterFirst(postCount, postsPerPage = BLOG_POSTS_PER_PAGE, tag) {
  const pageCount = totalBlogPages(postCount, postsPerPage);
  return Array.from({ length: pageCount - 1 }, (_, index) => blogTagPath(tag, index + 2));
}

module.exports = {
  BLOG_CATEGORIES_PATH,
  BLOG_POSTS_PER_PAGE,
  BLOG_TAGS_PATH,
  blogCategoryPath,
  blogDateKey,
  blogListingPath,
  blogPagePath,
  blogPostPath,
  blogPagePathsAfterFirst,
  blogTagPagePathsAfterFirst,
  blogTagPath,
  blogTagSlug,
  isBlogPostPublished,
  SAFE_CATEGORY_KEY,
  SAFE_SLUG_SEGMENT,
  showsScheduledBlogPosts,
  totalBlogPages,
};
