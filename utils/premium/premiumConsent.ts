export const PREMIUM_CONSENT_VERSION = 6;

export function needsPremiumConsent({
  storedVersion,
  nextValue,
}: {
  storedVersion: number | null;
  nextValue: boolean;
}): boolean {
  return nextValue && storedVersion !== PREMIUM_CONSENT_VERSION;
}
