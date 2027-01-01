import { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from 'react';

import { useSettings } from '@/hooks/useSettings';
import { recordPremiumConsent } from '@/services/premium/premiumActions';
import {
  getPremiumOverview,
  refreshPremiumOverview,
  resetPremiumDevice,
  restorePremium,
  setUseHostedAi,
  subscribePremium,
  subscribePremiumOverview,
} from '@/services/premium/premiumStore';
import { getHostedSignal, subscribeHostedSignal } from '@/utils/premium/hostedSignal';
import {
  getPremiumActionFailure,
  getPremiumActivity,
  type PremiumActivity,
  subscribePremiumActivity,
} from '@/utils/premium/premiumActivity';
import { needsPremiumConsent } from '@/utils/premium/premiumConsent';
import type { PremiumPlan } from '@/utils/premium/premiumState';
import { isPremiumUiEnabled } from '@/utils/premium/premiumUiFlag';
import { buildPremiumViewModel, type PremiumViewModel } from '@/utils/premium/premiumUiState';

export type UsePremium = {
  enabled: boolean;
  view: PremiumViewModel;
  priceString: string | null;
  cloudPriceString: string | null;
  busy: boolean;
  activity: PremiumActivity | null;
  useHostedAi: boolean;
  subscribe(plan: PremiumPlan): Promise<boolean>;
  restore(): Promise<boolean>;
  refresh(): Promise<void>;
  setUseHostedAi(on: boolean): Promise<void>;
  reset(): Promise<void>;
  consentNeeded(nextValue: boolean): boolean;
  recordConsent(): Promise<void>;
};

type PremiumActions = Pick<
  UsePremium,
  'subscribe' | 'restore' | 'refresh' | 'setUseHostedAi' | 'reset' | 'recordConsent'
>;

const LIVE_ACTIONS: PremiumActions = {
  subscribe: subscribePremium,
  restore: restorePremium,
  refresh: refreshPremiumOverview,
  setUseHostedAi,
  reset: async () => {
    await resetPremiumDevice();
  },
  recordConsent: recordPremiumConsent,
};

const INERT_ACTIONS: PremiumActions = {
  subscribe: async () => false,
  restore: async () => false,
  refresh: async () => undefined,
  setUseHostedAi: async () => undefined,
  reset: async () => undefined,
  recordConsent: async () => undefined,
};

export const PremiumFixtureContext = createContext<UsePremium | null>(null);

export function usePremium({ load = false }: { load?: boolean } = {}): UsePremium {
  const fixture = useContext(PremiumFixtureContext);
  const enabled = isPremiumUiEnabled();
  const overview = useSyncExternalStore(
    subscribePremiumOverview,
    getPremiumOverview,
    getPremiumOverview
  );
  const activity = useSyncExternalStore(
    subscribePremiumActivity,
    getPremiumActivity,
    getPremiumActivity
  );
  const lastActionFailure = useSyncExternalStore(
    subscribePremiumActivity,
    getPremiumActionFailure,
    getPremiumActionFailure
  );
  const signal = useSyncExternalStore(subscribeHostedSignal, getHostedSignal, getHostedSignal);
  const { useHostedAi, premiumConsentVersion: consentVersion } = useSettings();
  const busy = activity !== null;

  useEffect(() => {
    if (enabled && load) {
      void refreshPremiumOverview();
    }
  }, [enabled, load]);

  const view = useMemo(
    () =>
      buildPremiumViewModel({
        status: enabled ? (overview?.status ?? null) : null,
        plan: overview?.plan ?? null,
        config: overview?.config ?? null,
        configFailure: overview?.configFailure ?? null,
        usage: overview?.usage ?? null,
        lastActionFailure,
        signal,
        busy,
      }),
    [enabled, overview, lastActionFailure, signal, busy]
  );

  const actions = enabled ? LIVE_ACTIONS : INERT_ACTIONS;
  const priceString = enabled ? (overview?.priceString ?? null) : null;
  const cloudPriceString = enabled ? (overview?.cloudPriceString ?? null) : null;

  const live = useMemo<UsePremium>(
    () => ({
      enabled,
      view,
      priceString,
      cloudPriceString,
      busy,
      activity,
      useHostedAi,
      ...actions,
      consentNeeded: (nextValue) =>
        needsPremiumConsent({
          storedVersion: consentVersion,
          nextValue,
        }),
    }),
    [
      enabled,
      view,
      priceString,
      cloudPriceString,
      busy,
      activity,
      useHostedAi,
      actions,
      consentVersion,
    ]
  );

  return fixture ?? live;
}
