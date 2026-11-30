// The supporter sheet states the `/app/test/modals` fixture renders (one button each). Each is the
// screen's own state, built by hand: no store, no service, no network. Every action is an inert
// no-op, so nothing a fixture button does can reach the store. Audit-only: the app-store capture
// never clicks these, and no price in them is shown in a store screenshot.
import { SUPPORTER_PRODUCT_IDS, type SupporterProductId } from '@/constants/supporter';
import type { UseSupporter } from '@/hooks/useSupporter';
import type { SupporterNotice, SupporterOfferState } from '@/services/supporter/supporterActions';
import type { SupporterRecord } from '@/utils/supporter/supporterState';

export type SupporterFixtureState = {
  id: string;
  label: string;
  build(): UseSupporter;
};

const [FIRST, SECOND] = SUPPORTER_PRODUCT_IDS;

const EMPTY_RECORD: SupporterRecord = {
  owned: false,
  products: [],
  iconBadge: true,
  pending: null,
};

const readyOffers = (prices: readonly string[]): SupporterOfferState => ({
  status: 'ready',
  offers: SUPPORTER_PRODUCT_IDS.map((productId, index) => ({
    productId,
    priceString: prices[index] ?? '',
  })),
});

const DEFAULT_PRICES = ['€1.00', '€3.00', '€5.00'] as const;
const LONG_PRICES = ['TRY 1,299.99', 'IDR 49.000,00', 'ARS 12.999,00'] as const;

/** Inert actions: they resolve at once and change nothing. */
function fixtureFor(input: {
  offer: SupporterOfferState;
  notice?: SupporterNotice | null;
  buying?: SupporterProductId | null;
  record?: Partial<SupporterRecord>;
  selling?: boolean;
  working?: UseSupporter['working'];
}): UseSupporter {
  const busy = input.working !== null && input.working !== undefined;

  return {
    offer: input.offer,
    notice: input.notice ?? null,
    buying: input.buying ?? null,
    record: { ...EMPTY_RECORD, ...input.record },
    selling: input.selling ?? true,
    busy,
    working: input.working ?? null,
    buy: async (_productId: SupporterProductId) => false,
    restore: async () => false,
    setIconBadge: async (_on: boolean) => false,
    retry: async () => undefined,
  };
}

export const SUPPORTER_FIXTURE_STATES: readonly SupporterFixtureState[] = [
  {
    id: 'loading',
    label: 'Loading',
    build: () => fixtureFor({ offer: { status: 'loading' } }),
  },
  {
    id: 'ready',
    label: 'Ready',
    build: () => fixtureFor({ offer: readyOffers(DEFAULT_PRICES) }),
  },
  {
    id: 'long-prices',
    label: 'Long Prices',
    build: () => fixtureFor({ offer: readyOffers(LONG_PRICES) }),
  },
  {
    id: 'owned',
    label: 'Thank You',
    build: () =>
      fixtureFor({
        offer: readyOffers(DEFAULT_PRICES),
        notice: 'thank_you',
        record: { owned: true, products: [FIRST], iconBadge: true },
      }),
  },
  {
    id: 'pending',
    label: 'Pending',
    build: () =>
      fixtureFor({
        offer: readyOffers(DEFAULT_PRICES),
        record: {
          pending: { productId: SECOND, sinceMs: 0, awaitingApproval: true },
        },
      }),
  },
  {
    id: 'buying',
    label: 'Buying',
    build: () =>
      fixtureFor({
        offer: readyOffers(DEFAULT_PRICES),
        buying: SECOND,
        working: 'purchase',
      }),
  },
  {
    id: 'offline',
    label: 'Offline',
    build: () => fixtureFor({ offer: { status: 'error', failure: 'network' } }),
  },
  {
    id: 'not-allowed',
    label: 'Not Allowed',
    build: () => fixtureFor({ offer: { status: 'error', failure: 'not_allowed' } }),
  },
  {
    id: 'restore-only',
    label: 'Restore Only',
    build: () =>
      fixtureFor({
        offer: { status: 'ready', offers: [] },
        selling: false,
      }),
  },
  {
    id: 'failed',
    label: 'Failed',
    build: () => fixtureFor({ offer: readyOffers(DEFAULT_PRICES), notice: 'failed' }),
  },
];
