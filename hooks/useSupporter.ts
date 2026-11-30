// What the supporter screen and the badge read. The state lives in module-level stores
// (`services/supporter/`), so it outlives every screen.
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
  /** Whether buying is offered in this build. Restore and the badge never depend on it. */
  selling: boolean;
  /** Something is using the store, Musclog Iron included: every button waits. */
  busy: boolean;
  /** The supporter action that is running, for its progress line. */
  working: SupporterWork | null;
  /** Each resolves true when the app icon will change after the app is left (Android). */
  buy(productId: SupporterProductId): Promise<boolean>;
  restore(): Promise<boolean>;
  setIconBadge(on: boolean): Promise<boolean>;
  retry(): Promise<void>;
};

/**
 * Test-fixture seam only: `/app/test/modals` wraps `SupporterModal` in a provider so every state can
 * be rendered with no store and no network. The default is null and nothing in the app sets it.
 */
export const SupporterFixtureContext = createContext<UseSupporter | null>(null);

function workOf(activity: PremiumActivity | null): SupporterWork | null {
  if (activity?.kind === 'supporter') {
    return 'purchase';
  }

  return activity?.kind === 'supporterRestore' ? 'restore' : null;
}

/** The device's supporter record, or null while it is being read. Touches no SDK. */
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

/** Everything the supporter screen needs. `load` reads the store's prices while it is open. */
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
