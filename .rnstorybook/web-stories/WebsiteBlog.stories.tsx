import type { Meta, StoryObj } from '@storybook/react-native';

import { WebsiteStoryScope } from '@/.rnstorybook/fixtures/website/WebsiteStoryScope';
import { BlogCategoriesPage } from '@/components/website/BlogCategoriesPage';
import { BlogListingPage } from '@/components/website/BlogListingPage';
import { BlogMermaid } from '@/components/website/BlogMermaid';
import { BlogPostListing } from '@/components/website/BlogPostListing';
import { BlogPostShare } from '@/components/website/BlogPostShare';
import { BlogTagChip } from '@/components/website/BlogTagChip';
import { BlogTagsPage } from '@/components/website/BlogTagsPage';
import type {
  BlogCategorySummary,
  BlogPostPage,
  BlogPostSummary,
  BlogTagSummary,
} from '@/utils/blogPosts.server';

const meta = {
  title: 'Website/Blog',
  decorators: [
    (Story) => (
      <WebsiteStoryScope>
        <Story />
      </WebsiteStoryScope>
    ),
  ],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const posts: BlogPostSummary[] = [
  {
    category: 'product-updates',
    date: '2026-10-12',
    excerpt:
      'A practical way to repeat a routine without re-entering every exercise. Find out how planned workouts can fit around your week.',
    slug: '2026/10/workout-plans',
    tags: ['Workouts', 'Planning'],
    title: 'Plan a week of strength training',
  },
  {
    category: 'guides',
    date: '2026-09-20',
    excerpt:
      'Keep useful notes next to the foods you log and build habits without having to reconstruct your meals every day.',
    slug: '2026/09/nutrition-habits',
    tags: ['Nutrition', 'Habits', 'Meal Planning'],
    title: 'Make food logging a habit that works for you',
  },
  {
    category: 'engineering',
    date: '2026-08-03',
    excerpt:
      'A longer sample description for a technical article, to check how tags and multi-line headlines behave on narrower screens.',
    slug: '2026/08/reliable-offline-tracking',
    tags: ['Open Source', 'Engineering', 'Offline First'],
    title: 'Designing an offline-first tracker that remains useful when the network is unavailable',
  },
];

const page: BlogPostPage = {
  currentPage: 2,
  posts,
  totalPages: 7,
  totalPosts: 63,
};

const categories: BlogCategorySummary[] = [
  { category: 'product-updates', postCount: 18 },
  { category: 'guides', postCount: 11 },
  { category: 'engineering', postCount: 5 },
];

const tags: BlogTagSummary[] = [
  { label: 'Workouts', tag: 'workouts', postCount: 27 },
  { label: 'Nutrition', tag: 'nutrition', postCount: 21 },
  { label: 'Planning', tag: 'planning', postCount: 15 },
  { label: 'Habits', tag: 'habits', postCount: 9 },
  { label: 'Open Source', tag: 'open-source', postCount: 4 },
  { label: 'Engineering', tag: 'engineering', postCount: 2 },
  { label: 'Offline First', tag: 'offline-first', postCount: 1 },
];

export const BlogCategories: Story = {
  name: 'Categories overview',
  render: (_args) => <BlogCategoriesPage categories={categories} />,
};
export const BlogTags: Story = {
  name: 'Tag cloud',
  render: (_args) => <BlogTagsPage tags={tags} />,
};
export const BlogListing: Story = {
  name: 'Listing page / results',
  render: (_args) => <BlogListingPage {...page} />,
};
export const BlogCategoryListing: Story = {
  name: 'Listing page / by category',
  render: (_args) => <BlogListingPage {...page} category="guides" posts={[posts[1]]} />,
};
export const BlogTagListing: Story = {
  name: 'Listing page / by tag',
  render: (_args) => (
    <BlogListingPage
      {...page}
      currentPage={1}
      tag="workouts"
      tagLabel="Workouts"
      highlightedPosts={[posts[0]]}
      posts={[posts[1], posts[2]]}
    />
  ),
};
export const BlogPostList: Story = {
  name: 'Post listing / middle page',
  render: (_args) => <BlogPostListing {...page} />,
};
export const BlogPostListEmpty: Story = {
  name: 'Post listing / no posts',
  render: (_args) => <BlogPostListing currentPage={1} posts={[]} totalPages={1} totalPosts={0} />,
};
export const BlogTag: Story = {
  name: 'Tag chip',
  render: (_args) => (
    <div className="flex flex-wrap gap-2">
      {tags.slice(0, 4).map(({ label }) => (
        <BlogTagChip key={label} tag={label} />
      ))}
    </div>
  ),
};
export const BlogShare: Story = {
  name: 'Share buttons',
  render: (_args) => (
    <BlogPostShare
      canonicalPath="/blog/2026/10/workout-plans"
      description={posts[0].excerpt}
      title={posts[0].title}
    />
  ),
};
export const BlogMermaidFlow: Story = {
  name: 'Mermaid diagram / training workflow',
  render: (_args) => (
    <div id="storybook-blog-mermaid" className="blog-prose">
      <pre className="mermaid">
        {
          'flowchart TD\n  A[Choose workout] --> B[Log sets]\n  B --> C[Review history]\n  C --> D[Plan next session]'
        }
      </pre>
      <BlogMermaid containerId="storybook-blog-mermaid" />
    </div>
  ),
};
