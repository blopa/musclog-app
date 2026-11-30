import { useTranslation } from 'react-i18next';

export interface BlogListingCopy {
  categoryLabel?: string;
  description: string;
  empty: string;
  listLabel: string;
  title: string;
}

export function useBlogListingCopy(category?: string, tagLabel?: string): BlogListingCopy {
  const { t } = useTranslation(undefined, { keyPrefix: 'website.blog' });

  if (tagLabel) {
    return {
      description: t('tagPage.description', { tag: tagLabel }),
      empty: t('tagPage.empty', { tag: tagLabel }),
      listLabel: t('tagPage.listLabel', { tag: tagLabel }),
      title: t('tagPage.title', { tag: tagLabel }),
    };
  }

  if (!category) {
    return {
      description: t('description'),
      empty: t('empty'),
      listLabel: t('listLabel'),
      title: t('title'),
    };
  }

  const categoryLabel = t(`categories.${category}`);

  return {
    categoryLabel,
    description: t('categoryPage.description', { category: categoryLabel }),
    empty: t('categoryPage.empty', { category: categoryLabel }),
    listLabel: t('categoryPage.listLabel', { category: categoryLabel }),
    title: t('categoryPage.title', { category: categoryLabel }),
  };
}
