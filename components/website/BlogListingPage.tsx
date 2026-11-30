import { useTranslation } from 'react-i18next';

import type { BlogPostPage } from '@/utils/blogPosts.server';

import { useBlogListingCopy } from './blogListingCopy';
import { BlogPostListing } from './BlogPostListing';
import { BLOG_POSTS_PER_PAGE, blogListingPath, blogTagPath } from './blogRoutes';
import { BlogCategorySeo, BlogTagSeo, WebsiteSeo } from './WebsiteSeo';
import { BlogListingJsonLd } from './WebsiteStructuredData';

export function BlogListingPage({
  category,
  tag,
  tagLabel,
  ...page
}: BlogPostPage & { category?: string; tag?: string; tagLabel?: string }) {
  const { t } = useTranslation();
  const copy = useBlogListingCopy(category, tagLabel);
  const canonicalPath = tag
    ? blogTagPath(tag, page.currentPage)
    : blogListingPath(page.currentPage, category);
  const title =
    page.currentPage === 1
      ? copy.title
      : `${copy.title} — ${t('website.blog.pageLabel', { page: page.currentPage })}`;

  let seo = <WebsiteSeo canonicalPath={canonicalPath} routeKey="blog" />;
  if (tag && tagLabel) {
    seo = (
      <BlogTagSeo
        canonicalPath={canonicalPath}
        description={copy.description}
        tagLabel={tagLabel}
        title={title}
      />
    );
  } else if (category && copy.categoryLabel) {
    seo = (
      <BlogCategorySeo
        canonicalPath={canonicalPath}
        category={copy.categoryLabel}
        description={copy.description}
        title={title}
      />
    );
  }

  return (
    <>
      {seo}
      <BlogListingJsonLd
        canonicalPath={canonicalPath}
        description={copy.description}
        positionOffset={(page.currentPage - 1) * BLOG_POSTS_PER_PAGE}
        posts={page.posts}
        title={copy.title}
      />
      <BlogPostListing {...page} category={category} tag={tag} tagLabel={tagLabel} />
    </>
  );
}
