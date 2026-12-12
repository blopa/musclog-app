import { useWebsiteHref } from '@/components/website/useWebsiteHref';

import { blogTagPath, blogTagSlug } from './blogRoutes';
import { brand, BRAND_GREEN_BRIGHT } from './websiteColors';

export function BlogTagChip({ className = '', tag }: { className?: string; tag: string }) {
  const href = useWebsiteHref();

  return (
    <a
      href={href(blogTagPath(blogTagSlug(tag)))}
      className={`site-chip rounded-full border py-1 text-xs font-semibold transition-colors hover:border-accent-bright/60 hover:text-accent-pale ${className}`}
      style={{
        backgroundColor: brand(0.09),
        borderColor: brand(0.24),
        color: BRAND_GREEN_BRIGHT,
      }}
    >
      {tag}
    </a>
  );
}
