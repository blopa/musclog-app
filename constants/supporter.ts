export const SUPPORTER_ENTITLEMENT_ID = 'supporter';

export const SUPPORTER_PRODUCT_IDS = [
  'musclog_supporter_small',
  'musclog_supporter_medium',
  'musclog_supporter_large',
] as const;

export type SupporterProductId = (typeof SUPPORTER_PRODUCT_IDS)[number];

export const SUPPORTER_PENDING_TTL_MS = 14 * 24 * 60 * 60 * 1000;

export const SUPPORTER_MARK_COLORS = { disc: '#ffffff', heart: '#e11d48' } as const;
