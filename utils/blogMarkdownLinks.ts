import MarkdownIt from 'markdown-it';

import { localizedPath } from '@/components/website/localeRoutes';
import { SITE_ORIGIN } from '@/components/website/websiteMetadata';

type Parser = InstanceType<typeof MarkdownIt>;
type Token = ReturnType<Parser['parse']>[number];
type StateCore = InstanceType<Parser['core']['State']>;

function localizedHref(href: string): string {
  if (href === SITE_ORIGIN || href.startsWith(`${SITE_ORIGIN}/`)) {
    return `${SITE_ORIGIN}${localizedPath(href.slice(SITE_ORIGIN.length) || '/')}`;
  }

  return href.startsWith('/') && !href.startsWith('//') ? localizedPath(href) : href;
}

function localizeLinks(tokens: Token[]): void {
  for (const token of tokens) {
    if (token.type === 'link_open') {
      const href = token.attrGet('href');
      if (typeof href === 'string') {
        token.attrSet('href', localizedHref(href));
      }
    }

    if (token.children) {
      localizeLinks(token.children);
    }
  }
}

export const blogLinks = (md: Parser): void => {
  md.core.ruler.after('inline', 'blog_links', (state: StateCore) => {
    localizeLinks(state.tokens);
  });
};
