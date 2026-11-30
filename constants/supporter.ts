// The optional supporter purchases: three one-time (non-consumable) products that all give the same
// thank-you, a badge. They unlock nothing and are separate from Musclog Iron. Pure constants.

/** The one RevenueCat entitlement every supporter product is attached to. Not Iron's `premium`. */
export const SUPPORTER_ENTITLEMENT_ID = 'supporter';

/** Store product ids, smallest first. They carry no price, because a store can change it. */
export const SUPPORTER_PRODUCT_IDS = [
  'musclog_supporter_small',
  'musclog_supporter_medium',
  'musclog_supporter_large',
] as const;

export type SupporterProductId = (typeof SUPPORTER_PRODUCT_IDS)[number];

/** How long an unfinished or unapproved purchase is checked on again. */
export const SUPPORTER_PENDING_TTL_MS = 14 * 24 * 60 * 60 * 1000;

/** The badge's own colours, the same in every theme and on the launcher icon art. */
export const SUPPORTER_MARK_COLORS = { disc: '#ffffff', heart: '#e11d48' } as const;
