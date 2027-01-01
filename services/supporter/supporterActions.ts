import { SETTINGS } from '@/constants/settingDefinitions';
import type { SupporterProductId } from '@/constants/supporter';
import { SettingsService } from '@/database/services/SettingsService';
import type { SupporterOffer } from '@/services/premium/revenueCat';
import {
  loadSupporterOffers,
  purchaseSupporter,
  restoreSupporter,
  type SupporterResult,
} from '@/services/supporter/supporterService';
import { setSupporterIconBadge } from '@/services/supporter/supporterStore';
import { syncAppIconWithTheme } from '@/services/themeAppIcon';
import { createListeners } from '@/utils/createListeners';
import {
  beginPremiumActivity,
  endPremiumActivity,
  type PremiumActivityKind,
} from '@/utils/premium/premiumActivity';
import { isSupporterSellingEnabled } from '@/utils/supporter/supporterAvailability';
import type { SupporterFailure } from '@/utils/supporter/supporterReport';

export type SupporterOfferState =
  | { status: 'loading' }
  | { status: 'ready'; offers: SupporterOffer[] }
  | { status: 'error'; failure: SupporterFailure };

export type SupporterNotice =
  'thank_you' | 'restored' | 'restore_failed' | Exclude<SupporterFailure, 'cancelled' | 'busy'>;

export type SupporterScreenState = {
  offer: SupporterOfferState;
  notice: SupporterNotice | null;
  buying: SupporterProductId | null;
};

const INITIAL: SupporterScreenState = { offer: { status: 'loading' }, notice: null, buying: null };

let state: SupporterScreenState = INITIAL;
let offerInFlight: Promise<void> | null = null;
const { subscribe, notify } = createListeners();

function publish(patch: Partial<SupporterScreenState>): void {
  state = { ...state, ...patch };
  notify();
}

export const subscribeSupporterScreen = subscribe;

export function getSupporterScreenState(): SupporterScreenState {
  return state;
}

export function refreshSupporterOffers(): Promise<void> {
  if (!offerInFlight) {
    if (state.offer.status !== 'ready') {
      publish({ offer: { status: 'loading' } });
    }

    offerInFlight = loadSupporterOffers({ selling: isSupporterSellingEnabled() })
      .then((result) => {
        publish({
          offer: result.ok
            ? { status: 'ready', offers: result.offers }
            : { status: 'error', failure: result.failure },
        });
      })
      .catch(() => publish({ offer: { status: 'error', failure: 'failed' } }))
      .finally(() => {
        offerInFlight = null;
      });
  }

  return offerInFlight;
}

async function applyAppIcon(): Promise<boolean> {
  try {
    return await syncAppIconWithTheme(await SettingsService.get(SETTINGS.theme));
  } catch {
    return false;
  }
}

function noticeFor(kind: PremiumActivityKind, failure: SupporterFailure): SupporterNotice | null {
  if (failure === 'cancelled' || failure === 'busy') {
    return null;
  }

  return failure === 'failed' && kind === 'supporterRestore' ? 'restore_failed' : failure;
}

async function runStoreAction(
  kind: PremiumActivityKind,
  success: 'thank_you' | 'restored',
  action: () => Promise<SupporterResult>
): Promise<boolean> {
  if (!beginPremiumActivity(kind)) {
    return false;
  }

  publish({ notice: null });

  try {
    const result = await action().catch((): SupporterResult => ({ ok: false, failure: 'failed' }));

    if (result.ok) {
      publish({ notice: success });

      return await applyAppIcon();
    }

    const { failure } = result;

    publish({
      notice: noticeFor(kind, failure),
      ...(failure === 'not_allowed' ? { offer: { status: 'error' as const, failure } } : {}),
    });

    return false;
  } finally {
    endPremiumActivity(kind, { ok: false, failure: null });
  }
}

export function buySupport(productId: SupporterProductId): Promise<boolean> {
  return runStoreAction('supporter', 'thank_you', async () => {
    publish({ buying: productId });

    try {
      return await purchaseSupporter(productId);
    } finally {
      publish({ buying: null });
    }
  });
}

export function restoreSupport(): Promise<boolean> {
  return runStoreAction('supporterRestore', 'restored', restoreSupporter);
}

export async function setBadgeOnIcon(on: boolean): Promise<boolean> {
  await setSupporterIconBadge(on);

  return applyAppIcon();
}

export function dismissSupporterNotice(): void {
  if (state.notice !== null) {
    publish({ notice: null });
  }
}

export function resetSupporterActions(): void {
  state = INITIAL;
  offerInFlight = null;
  notify();
}
