import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { useCallback, useMemo } from 'react';

import i18n from '@/lang/lang';
import { cnfLanguageFor, cnfProductFor } from '@/utils/cnf/cnfProduct';
import { searchCnf } from '@/utils/cnf/cnfSearch';
import type { CnfSourceStatus } from '@/utils/cnf/cnfStatus';
import type { CnfProduct } from '@/utils/cnf/cnfTypes';

import { useCnfCatalogue } from './useCnfCatalogue';

const MIN_TERM_LENGTH = 2;

export function useCnfSearch({
  searchTerm,
  enabled,
  pageSize,
}: {
  searchTerm: string;
  enabled: boolean;
  pageSize: number;
}): {
  products: CnfProduct[];
  total: number;
  hasMore: boolean;
  status: CnfSourceStatus;
  loadMore: () => void;
} {
  const { status, catalogue } = useCnfCatalogue(enabled);
  const language = cnfLanguageFor(i18n.resolvedLanguage ?? i18n.language);
  const term = searchTerm.trim();
  const [visible, setVisible] = useKeyedState(() => pageSize, [term, pageSize]);

  const ranked = useMemo(
    () => (catalogue && term.length >= MIN_TERM_LENGTH ? searchCnf(catalogue, term, language) : []),
    [catalogue, term, language]
  );

  const products = useMemo(
    () =>
      catalogue
        ? ranked.slice(0, visible).map((food) => cnfProductFor(catalogue, food, language))
        : [],
    [catalogue, ranked, visible, language]
  );

  const loadMore = useCallback(
    () => setVisible((count) => count + pageSize),
    [pageSize, setVisible]
  );

  return {
    products,
    total: ranked.length,
    hasMore: ranked.length > visible,
    status,
    loadMore,
  };
}
