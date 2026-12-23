/** Website Storybook: consent works visually, but no scripts, telemetry, or browser storage. */
export type AnalyticsConsentState = 'accepted' | 'rejected' | null;
export type CampaignParams = Partial<Record<'utm_source' | 'utm_medium' | 'utm_campaign', string>>;

export const ANALYTICS_CONSENT_STORAGE_KEY = 'musclog.analytics-consent';
export const ANALYTICS_RESET_EVENT = 'musclog-reset-consent';

let consent: AnalyticsConsentState = null;

export const getAnalyticsConsent = (): AnalyticsConsentState => consent;
export function setAnalyticsConsent(next: AnalyticsConsentState) {
  consent = next;
}

export function resetAnalyticsConsent() {
  setAnalyticsConsent(null);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(ANALYTICS_RESET_EVENT));
  }
}

export function disableAnalytics() {}

export async function ensureAnalytics(): Promise<void> {}

export function trackAnalyticsEvent(
  _eventName: string,
  _params?: Record<string, string | number | boolean>
) {}

export function trackPageView(_pagePath: string, _pageTitle?: string) {}

export function trackStoreButtonClick(_params: {
  store: 'google_play' | 'app_store';
  availability: 'available' | 'coming_soon' | 'testflight';
}) {}

export function captureCampaign() {}

export const getCampaign = (): CampaignParams => ({});
export const withPlayReferrer = (url: string): string => url;
export function trackDemoStart() {}
