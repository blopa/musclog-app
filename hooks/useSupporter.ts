import { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from 'react';

import type { SupporterProductId } from '@/constants/supporter';
import {
  buySupport,
  dismissSupporterNotice,
  getSupporterScreenState,
  refreshSupporterOffers,
  restoreSupport,
  setBadgeOnIcon,
  subscribeSupporterScreen,
  type SupporterScreenState,
} from '@/services/supporter/supporterActions';
import {
  getSupporterRecordSnapshot,
  loadSupporterRecord,
  subscribeSupporterRecord,
} from '@/services/supporter/supporterStore';
import {
  getPremiumActivity,
  type PremiumActivity,
  subscribePremiumActivity,
} from '@/utils/premium/premiumActivity';
import { isSupporterSellingEnabled } from '@/utils/supporter/supporterAvailability';
import { EMPTY_SUPPORTER_RECORD, type SupporterRecord } from '@/utils/supporter/supporterState';

export type SupporterWork = 'purchase' | 'restore';

export type UseSupporter = SupporterScreenState & {
  record: SupporterRecord;
  selling: boolean;
  busy: boolean;
  working: SupporterWork | null;
  buy(productId: SupporterProductId): Promise<boolean>;
  restore(): Promise<boolean>;
  setIconBadge(on: boolean): Promise<boolean>;
  retry(): Promise<void>;
};

export const SupporterFixtureContext = createContext<UseSupporter | null>(null);

function workOf(activity: PremiumActivity | null): SupporterWork | null {
  if (activity?.kind === 'supporter') {
    return 'purchase';
  }

  return activity?.kind === 'supporterRestore' ? 'restore' : null;
}

export function useSupporterRecord(): SupporterRecord | null {
  const record = useSyncExternalStore(
    subscribeSupporterRecord,
    getSupporterRecordSnapshot,
    getSupporterRecordSnapshot
  );

  useEffect(() => {
    void loadSupporterRecord();
  }, []);

  return record;
}

export function useSupporter({ load }: { load: boolean }): UseSupporter {
  const fixture = useContext(SupporterFixtureContext);
  const record = useSupporterRecord();
  const screen = useSyncExternalStore(
    subscribeSupporterScreen,
    getSupporterScreenState,
    getSupporterScreenState
  );
  const activity = useSyncExternalStore(
    subscribePremiumActivity,
    getPremiumActivity,
    getPremiumActivity
  );
  const live = load && !fixture;

  useEffect(() => {
    if (!live) {
      return undefined;
    }

    void refreshSupporterOffers();

    return dismissSupporterNotice;
  }, [live]);

  const value = useMemo<UseSupporter>(
    () => ({
      ...screen,
      record: record ?? EMPTY_SUPPORTER_RECORD,
      selling: isSupporterSellingEnabled(),
      busy: activity !== null,
      working: workOf(activity),
      buy: buySupport,
      restore: restoreSupport,
      setIconBadge: setBadgeOnIcon,
      retry: refreshSupporterOffers,
    }),
    [screen, record, activity]
  );

  return fixture ?? value;
}
