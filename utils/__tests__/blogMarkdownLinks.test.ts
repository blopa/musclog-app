import MarkdownIt from 'markdown-it';

import { blogLinks } from '../blogMarkdownLinks';
import { renderBlogPostMarkdown } from '../blogPosts.server';

const renderer = new MarkdownIt({ html: false, linkify: true, typographer: true }).use(blogLinks);
const hrefOf = (markdown: string) => {
  const match = renderer.render(markdown).match(/<a href="([^"]*)"/);
  return match?.[1];
};

describe('blog links', () => {
  it.each([
    ['/tools/deload-calculator', '/en/tools/deload-calculator'],
    ['/blog/2026/03/musclog-version-2-is-out', '/en/blog/2026/03/musclog-version-2-is-out'],
    ['/tools/protein-calculator?units=lb#result', '/en/tools/protein-calculator?units=lb#result'],
    ['/', '/en'],
    ['https://musclog.app', 'https://musclog.app/en'],
    ['https://musclog.app/gameboy', 'https://musclog.app/en/gameboy'],
  ])('prefixes the English locale on %s', (href, expected) => {
    expect(hrefOf(`[link](${href})`)).toBe(expected);
  });

  it.each([
    '/en/tools/deload-calculator',
    '/es/tools/deload-calculator',
    '/open#workout=abc',
    '/app/test/modals',
    '/images/blog/a.webp',
    '/downloads/workout-log.pdf',
    '#anchor',
    'relative/page',
    '../page',
    '//example.com/page',
    'https://musclog.app/open#food=abc',
    'https://musclog.app.example.com/tools',
    'mailto:support@musclog.app',
  ])('leaves %s untouched', (href) => {
    expect(hrefOf(`[link](${href})`)).toBe(href);
  });

  it('prefixes links inside a rendered blog post and leaves its image sources alone', () => {
    const html = renderBlogPostMarkdown(
      '![Plan](/images/blog/plan.webp)\n\nSee [the calculator](/tools/deload-calculator) and [the top](#top).'
    );

    expect(html).toContain('<a href="/en/tools/deload-calculator">the calculator</a>');
    expect(html).toContain('<a href="#top">the top</a>');
    expect(html).toContain('src="/images/blog/plan.webp"');
  });
});
