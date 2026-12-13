import { usePathname } from 'expo-router';
import { Cookie } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useWebsiteHref } from '@/components/website/useWebsiteHref';
import {
  ANALYTICS_RESET_EVENT,
  AnalyticsConsentState,
  captureCampaign,
  disableAnalytics,
  ensureAnalytics,
  getAnalyticsConsent,
  setAnalyticsConsent,
  trackPageView,
} from '@/utils/websiteAnalytics';

import { brand, BRAND_GREEN, ink, surface } from './websiteColors';

const BANNER_DELAY_MS = 400;

export function AnalyticsConsent() {
  const { t } = useTranslation(undefined, { keyPrefix: 'website.cookieConsent' });
  const href = useWebsiteHref();
  const pathname = usePathname();
  const [consent, setConsent] = useState<AnalyticsConsentState>(() => getAnalyticsConsent());
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    captureCampaign();
  }, []);

  useEffect(() => {
    if (consent !== null) {
      return;
    }

    disableAnalytics();
    const timer = window.setTimeout(() => setVisible(true), BANNER_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [consent]);

  useEffect(() => {
    const handleReset = () => {
      setConsent(null);
      setVisible(true);
    };

    window.addEventListener(ANALYTICS_RESET_EVENT, handleReset);
    return () => window.removeEventListener(ANALYTICS_RESET_EVENT, handleReset);
  }, []);

  useEffect(() => {
    if (consent !== 'accepted') {
      return;
    }

    void ensureAnalytics().then(() => {
      trackPageView(pathname, document.title);
    });
  }, [consent, pathname]);

  const accept = () => {
    setAnalyticsConsent('accepted');
    setConsent('accepted');
  };

  const reject = () => {
    setAnalyticsConsent('rejected');
    disableAnalytics();
    setConsent('rejected');
  };

  if (!visible || consent !== null) {
    return null;
  }

  return (
    <div className="pointer-events-none fixed bottom-0 left-0 right-0 z-[180] flex justify-center p-4 md:p-6">
      <div
        role="dialog"
        aria-label={t('ariaLabel')}
        className="site-card site-tone-cyan pointer-events-auto flex w-full max-w-2xl flex-col items-start gap-4 rounded-card border p-5 sm:flex-row sm:items-center"
        style={{
          backgroundColor: surface(),
          borderColor: ink(0.08),
        }}
      >
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div
            className="site-tile site-tone-yellow mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-control border"
            style={{
              backgroundColor: brand(0.1),
              borderColor: brand(0.24),
            }}
          >
            <Cookie className="h-4 w-4" color={BRAND_GREEN} />
          </div>

          <p className="text-sm leading-relaxed text-text-tertiary">
            {t('description')}{' '}
            <a href={href('/privacy')} className="text-accent-primary underline underline-offset-2">
              {t('privacyLink')}
            </a>
            .
          </p>
        </div>

        <div className="flex w-full gap-2 sm:w-auto">
          <button
            type="button"
            onClick={reject}
            className="site-key flex-1 rounded-control border px-4 py-2 text-sm font-semibold text-text-primary transition-colors hover:bg-ink/10 sm:flex-none"
            style={{ borderColor: ink(0.16) }}
          >
            {t('reject')}
          </button>
          <button
            type="button"
            onClick={accept}
            className="site-key site-tone-primary flex-1 rounded-control px-4 py-2 text-sm font-semibold text-text-on-accent transition-colors hover:brightness-95 sm:flex-none"
            style={{ backgroundColor: BRAND_GREEN }}
          >
            {t('accept')}
          </button>
        </div>
      </div>
    </div>
  );
}
