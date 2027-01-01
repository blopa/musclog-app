#!/usr/bin/env node
/* eslint-disable no-undef */

/**
 * Generates public/robots.txt, public/sitemap.xml and public/llms.txt before
 * each web export, so all three stay in sync with what actually ships. Runs
 * alongside sync-web-images.js in the web pipelines (see package.json).
 *
 * Fixed routes are derived from components/website/websiteRoutes.json — the
 * same registry components/website/WebsiteSeo.tsx reads for titles, canonical
 * URLs and robots directives. Program page paths come from components/website/programRoutes.js. Blog post and category sitemap paths are derived
 * from the Markdown files that generate those dynamic routes, and their URL
 * shapes come from components/website/blogRoutes.js — the same module the Expo
 * Router loaders and the listing components use, so this file cannot advertise
 * a page the router does not build. Blog category, tag and their pagination
 * paths are derived the same way (the tag cloud at /blog/tag is a fixed route).
 *
 * Every public page lives under a language prefix (components/website/localeRoutes.js is the one
 * source of those rules). A translated page gets one sitemap <url> per locale, each carrying the
 * same full hreflang set (x-default is English); English-only pages (the blog) get one /en/ <url>
 * and no alternates. An unprefixed address serves a copy of the English page (scripts/write-unprefixed-pages.js) whose canonical is the `/en/…` URL, so it is never listed. llms.txt links English URLs.
 */
const fs = require('fs');
const projectLinks = require('../constants/projectLinks.json');
const path = require('path');
const matter = require('gray-matter');

const {
  blogCategoryPath,
  blogPostPath,
  blogPagePathsAfterFirst,
  blogTagPagePathsAfterFirst,
  blogTagPath,
  blogTagSlug,
  isBlogPostPublished,
  SAFE_CATEGORY_KEY,
  SAFE_SLUG_SEGMENT,
} = require('../components/website/blogRoutes');
const { PROGRAM_SLUGS, programPath } = require('../components/website/programRoutes');
const websiteRoutes = require('../components/website/websiteRoutes.json');
const {
  hreflangAlternatePaths,
  localePrefixesFor,
  localizedPath,
} = require('../components/website/localeRoutes');

const SITE_ORIGIN = 'https://musclog.app';
const BLOG_POSTS_DIRECTORY = path.join(path.resolve(__dirname, '..'), 'app', '(website)', 'posts');
const MARKDOWN_EXTENSION = /\.md$/i;

// Order the llms.txt sections appear in. A route naming a section outside this
// list is a typo, and fails the build rather than vanishing from the output.
const LLMS_SECTIONS = ['Product', 'Guide', 'Support & Policies', 'Source & Extras'];

// Non-route entries for llms.txt, keyed by the section they belong to.
const LLMS_EXTERNAL_LINKS = {
  'Source & Extras': [
    {
      title: 'GitHub Repository',
      summary: 'Full source code, issues, and license (open-source).',
      url: projectLinks.githubRepoUrl,
    },
  ],
};

const LLMS_INTRO = [
  '> Musclog is a free, open-source, local-first fitness and nutrition tracker for Android, iOS, and web. It logs workouts, tracks macros with AI photo/barcode meal recognition, and charts progress — all with data stored privately on-device rather than in the cloud.',
  '',
  'Musclog is built and maintained in the open; the full source is on GitHub. This file summarizes the public marketing site at https://musclog.app for AI assistants and agents — for the product itself, see the Download and FAQ pages below.',
].join('\n');

// AI answer/citation crawlers explicitly allowed so Musclog can be discovered
// and cited by AI assistants and AI-powered search (agentic SEO). All are
// already covered by the default `User-agent: *` allow, but listing them
// explicitly avoids relying on an AI crawler's own default-allow behavior,
// which varies by vendor and changes over time.
const AI_CRAWLER_USER_AGENTS = [
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'Claude-SearchBot',
  'Claude-User',
  'anthropic-ai',
  'PerplexityBot',
  'Perplexity-User',
  'Google-Extended',
  'Applebot-Extended',
  'CCBot',
];

/** A route is indexable unless it carries a `robots` directive saying otherwise. */
function isIndexable(route) {
  return !route.robots || !route.robots.includes('noindex');
}

const routes = Object.values(websiteRoutes);
const indexableRoutes = routes.filter(isIndexable);
const noindexRoutes = routes.filter((route) => !isIndexable(route));

const ISO_CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;

function isPublishedBlogPostFile(postsDirectory, file) {
  const { date } = matter(fs.readFileSync(file, 'utf8')).data;
  const postDate = date instanceof Date ? date.toISOString().slice(0, 10) : date;
  if (typeof postDate !== 'string' || !ISO_CALENDAR_DATE.test(postDate)) {
    const relativePath = path.relative(postsDirectory, file).replaceAll('\\', '/');
    throw new Error(`Invalid blog date in ${relativePath}: date must use YYYY-MM-DD`);
  }

  return isBlogPostPublished(postDate);
}

function discoverBlogPostFiles(postsDirectory) {
  const files = [];

  function visit(directory) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const entryPath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        visit(entryPath);
      } else if (entry.isFile() && MARKDOWN_EXTENSION.test(entry.name)) {
        files.push(entryPath);
      }
    }
  }

  visit(postsDirectory);
  return files.filter((file) => isPublishedBlogPostFile(postsDirectory, file)).sort();
}

function discoverBlogPostPaths(postsDirectory = BLOG_POSTS_DIRECTORY) {
  return discoverBlogPostFiles(postsDirectory).map((file) => {
    const relativePath = path.relative(postsDirectory, file).replaceAll('\\', '/');
    const slug = relativePath.replace(MARKDOWN_EXTENSION, '');
    if (slug.split('/').some((segment) => !SAFE_SLUG_SEGMENT.test(segment))) {
      throw new Error(`Invalid blog post path for a public URL: ${relativePath}`);
    }

    return blogPostPath(slug);
  });
}

function discoverBlogCategoryPostCounts(postsDirectory = BLOG_POSTS_DIRECTORY) {
  const counts = new Map();

  for (const file of discoverBlogPostFiles(postsDirectory)) {
    const relativePath = path.relative(postsDirectory, file).replaceAll('\\', '/');
    const { category } = matter(fs.readFileSync(file, 'utf8')).data;
    if (typeof category !== 'string' || !SAFE_CATEGORY_KEY.test(category.trim())) {
      throw new Error(
        `Invalid blog category in ${relativePath}: category must be a lowercase, kebab-case translation key`
      );
    }

    const normalizedCategory = category.trim();
    counts.set(normalizedCategory, (counts.get(normalizedCategory) ?? 0) + 1);
  }

  return Object.fromEntries(
    [...counts.entries()].sort(([left], [right]) => left.localeCompare(right))
  );
}

/**
 * Counts posts per tag slug. A post counts once per slug even when two of its tags share one
 * ("Open Source" and "open source" both key `open-source`), so the count matches the listing.
 */
function discoverBlogTagPostCounts(postsDirectory = BLOG_POSTS_DIRECTORY) {
  const counts = new Map();

  for (const file of discoverBlogPostFiles(postsDirectory)) {
    const relativePath = path.relative(postsDirectory, file).replaceAll('\\', '/');
    const { tags } = matter(fs.readFileSync(file, 'utf8')).data;
    const isValidTagList =
      Array.isArray(tags) && tags.every((tag) => typeof tag === 'string' && tag.trim().length > 0);
    if (!isValidTagList) {
      throw new Error(
        `Invalid blog tag in ${relativePath}: tags must be an array of non-empty strings`
      );
    }

    const slugs = new Set(
      tags.map((tag) => {
        const slug = blogTagSlug(tag.trim());
        if (!slug) {
          throw new Error(
            `Invalid blog tag in ${relativePath}: "${tag}" has no URL-safe characters`
          );
        }

        return slug;
      })
    );
    for (const slug of slugs) {
      counts.set(slug, (counts.get(slug) ?? 0) + 1);
    }
  }

  return Object.fromEntries(
    [...counts.entries()].sort(([left], [right]) => left.localeCompare(right))
  );
}

const blogPostPaths = discoverBlogPostPaths();
const blogCategoryPostCounts = discoverBlogCategoryPostCounts();
const blogTagPostCounts = discoverBlogTagPostCounts();

function blogPaginationPaths(postCount, postsPerPage) {
  return blogPagePathsAfterFirst(postCount, postsPerPage);
}

const blogPagePaths = blogPaginationPaths(blogPostPaths.length);

function blogCategoryPaths(categoryPostCounts, postsPerPage) {
  return Object.entries(categoryPostCounts)
    .sort(([left], [right]) => left.localeCompare(right))
    .flatMap(([category, postCount]) => {
      if (!SAFE_CATEGORY_KEY.test(category) || !Number.isInteger(postCount) || postCount < 1) {
        throw new Error('Blog category counts must use URL-safe categories and positive integers');
      }

      return [
        blogCategoryPath(category),
        ...blogPagePathsAfterFirst(postCount, postsPerPage, category),
      ];
    });
}

const blogCategoryPagePaths = blogCategoryPaths(blogCategoryPostCounts);

function blogTagPaths(tagPostCounts, postsPerPage) {
  return Object.entries(tagPostCounts)
    .sort(([left], [right]) => left.localeCompare(right))
    .flatMap(([tag, postCount]) => {
      if (!SAFE_CATEGORY_KEY.test(tag) || !Number.isInteger(postCount) || postCount < 1) {
        throw new Error('Blog tag counts must use URL-safe tag slugs and positive integers');
      }

      return [blogTagPath(tag), ...blogTagPagePathsAfterFirst(postCount, postsPerPage, tag)];
    });
}

const blogTagPagePaths = blogTagPaths(blogTagPostCounts);

// One page per bundled workout program; the slugs come from the same module the router reads.
const programPaths = PROGRAM_SLUGS.map((slug) => programPath(slug));

/** An absolute URL for a public path (already carrying its language prefix). */
function absoluteUrl(routePath) {
  return `${SITE_ORIGIN}${routePath}`;
}

/** Every indexable LOGICAL path the sitemap covers, before language prefixes are applied. */
function sitemapLogicalPaths() {
  return [
    ...indexableRoutes.map((route) => route.path),
    ...programPaths,
    ...blogPagePaths,
    ...blogCategoryPagePaths,
    ...blogTagPagePaths,
    ...blogPostPaths,
  ];
}

/** Public pages kept out of the sitemap (noindex) that still exist under a language prefix, e.g. `/premium`. */
function noindexPrefixedLogicalPaths() {
  return noindexRoutes.map((route) => route.path);
}

function generateRobotsTxt() {
  const disallowLines = noindexRoutes.map((route) => `Disallow: ${route.path}`).join('\n');
  const aiBlocks = AI_CRAWLER_USER_AGENTS.map((agent) => `User-agent: ${agent}\nAllow: /\n`).join(
    '\n'
  );

  return (
    `# Musclog — ${SITE_ORIGIN}\n` +
    '# Auto-generated by scripts/generate-web-seo-files.js — do not edit by hand.\n\n' +
    '# Standard web crawlers\n' +
    'User-agent: *\n' +
    'Allow: /\n' +
    `${disallowLines}\n\n` +
    '# AI assistants / answer engines — explicitly allowed for citation and\n' +
    '# discovery (see /llms.txt for an agent-friendly summary of this site).\n' +
    `${aiBlocks}\n` +
    `Sitemap: ${SITE_ORIGIN}/sitemap.xml\n`
  );
}

function generateSitemapXml() {
  const urls = sitemapLogicalPaths()
    .flatMap((logicalPath) => {
      const alternates = hreflangAlternatePaths(logicalPath)
        .map(
          ([hreflang, urlPath]) =>
            `\n    <xhtml:link rel="alternate" hreflang="${hreflang}" href="${absoluteUrl(urlPath)}"/>`
        )
        .join('');

      return localePrefixesFor(logicalPath).map(
        (prefix) =>
          `  <url>\n    <loc>${absoluteUrl(localizedPath(logicalPath, prefix))}</loc>${alternates}\n  </url>`
      );
    })
    .join('\n');

  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<!-- Auto-generated by scripts/generate-web-seo-files.js — do not edit by hand. -->\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
    `${urls}\n` +
    '</urlset>\n'
  );
}

function generateLlmsTxt() {
  const unknownSections = routes
    .filter((route) => route.llms && !LLMS_SECTIONS.includes(route.llms.section))
    .map((route) => route.llms.section);

  if (unknownSections.length > 0) {
    throw new Error(
      `websiteRoutes.json references unknown llms.txt section(s): ${unknownSections.join(', ')}. ` +
        `Known sections: ${LLMS_SECTIONS.join(', ')}.`
    );
  }

  const sections = LLMS_SECTIONS.map((section) => {
    const links = [
      ...(LLMS_EXTERNAL_LINKS[section] ?? []),
      ...routes
        .filter((route) => route.llms?.section === section)
        .map((route) => ({ ...route.llms, url: absoluteUrl(localizedPath(route.path, 'en')) })),
    ];

    return `## ${section}\n\n${links
      .map((link) => `- [${link.title}](${link.url}): ${link.summary}`)
      .join('\n')}`;
  });

  return `# Musclog\n\n${LLMS_INTRO}\n\n${sections.join('\n\n')}\n`;
}

function main() {
  const publicDir = path.join(path.resolve(__dirname, '..'), 'public');

  fs.writeFileSync(path.join(publicDir, 'robots.txt'), generateRobotsTxt());
  fs.writeFileSync(path.join(publicDir, 'sitemap.xml'), generateSitemapXml());
  fs.writeFileSync(path.join(publicDir, 'llms.txt'), generateLlmsTxt());

  console.log(
    '[generate-web-seo-files] wrote public/robots.txt, public/sitemap.xml and public/llms.txt',
    `(${sitemapLogicalPaths().length} indexable routes)`
  );
}

if (require.main === module) {
  main();
}

module.exports = {
  blogCategoryPaths,
  blogPaginationPaths,
  blogTagPaths,
  discoverBlogCategoryPostCounts,
  discoverBlogPostPaths,
  discoverBlogTagPostCounts,
  generateLlmsTxt,
  generateRobotsTxt,
  generateSitemapXml,
  noindexPrefixedLogicalPaths,
  sitemapLogicalPaths,
  SITE_ORIGIN,
};
