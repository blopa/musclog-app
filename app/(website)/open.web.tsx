import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useWebsiteHref } from '@/components/website/useWebsiteHref';
import { WebsiteLoggy } from '@/components/website/WebsiteLoggy';
import { fixedPageMetadata } from '@/components/website/websiteMetadata';
import { useCountdown } from '@/hooks/useCountdown';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import {
  buildOpenSchemeUrl,
  buildOpenWebAppPath,
  OPEN_FORWARD_SECONDS,
  type OpenLink,
  type OpenLinkKind,
  parseOpenFragment,
} from '@/utils/openLink';

/**
 * The bridge for `https://musclog.app/open#<kind>=<payload>`. With the app installed and the link
 * verified, the OS opens the app instead of this page; this page is what shows when it does not
 * (an in-app browser such as an assistant's, a link tapped from another musclog.app page, no app).
 *
 * Here the visitor is sent on to the app by itself after a short countdown, through the
 * custom-scheme twin of the link. A browser may refuse a launch that no tap asked for, so the
 * button stays: it is the same URL behind a tap, which is what always lets a browser launch the app.
 *
 * The payload lives in the fragment, which is never sent to the server. It is read once and then
 * removed from the address bar, so the analytics script (which reads the page URL) never sees it.
 */
export default function Open() {
  const { t } = useTranslation(undefined, { keyPrefix: 'website.open' });
  const { formatInteger } = useFormatAppNumber();
  const href = useWebsiteHref();
  const describe = {
    food: () => t('descriptionFood'),
    'meal-plan': () => t('descriptionMealPlan'),
    share: () => t('descriptionShare'),
    workout: () => t('descriptionWorkout'),
  } satisfies Record<OpenLinkKind, () => string>;
  const [link, setLink] = useState<OpenLink | null>(null);

  useEffect(() => {
    const parsed = parseOpenFragment(window.location.hash);
    if (!parsed) {
      return;
    }

    // eslint-disable-next-line react-hooks/set-state-in-effect, react-you-might-not-need-an-effect/no-initialize-state -- the fragment exists only in the browser (the static export has none), so it is read after hydration
    setLink(parsed);
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
  }, []);

  const schemeUrl = link === null ? null : buildOpenSchemeUrl(link);
  const webAppPath = link === null ? null : buildOpenWebAppPath(link);
  const forward = useCallback(() => {
    if (schemeUrl !== null) {
      window.location.assign(schemeUrl);
    }
  }, [schemeUrl]);
  const secondsLeft = useCountdown(OPEN_FORWARD_SECONDS, schemeUrl !== null, forward);

  return (
    <main className="mx-auto flex min-h-[calc(100vh-8rem)] w-full max-w-xl flex-col justify-center px-4 py-20">
      <WebsiteLoggy pose="reading" className="mb-6 h-28 w-auto self-start sm:h-32" />
      <h1 className="text-balance text-4xl font-bold leading-tight text-text-primary sm:text-5xl">
        {t('title')}
      </h1>
      <p className="mt-4 text-balance text-base leading-7 text-text-secondary sm:text-lg">
        {link === null ? t('descriptionEmpty') : describe[link.kind]()}
      </p>

      {schemeUrl === null ? null : (
        <>
          <p className="mt-6 text-base font-semibold tabular-nums text-text-primary">
            {secondsLeft > 0
              ? t('countdown', { seconds: formatInteger(secondsLeft) })
              : t('forwarded')}
          </p>
          <a
            href={schemeUrl}
            className="site-key site-tone-primary mt-4 inline-flex w-fit items-center justify-center rounded-control bg-accent-bright px-6 py-3 text-base font-bold text-text-on-accent focus:outline-none focus:ring-2 focus:ring-accent-bright focus:ring-offset-2 focus:ring-offset-bg-primary"
          >
            {t('openButton')}
          </a>
        </>
      )}

      {webAppPath === null ? null : (
        <p className="mt-6 text-sm leading-6 text-text-secondary">
          {t('webHint')}{' '}
          <a href={href(webAppPath)} className="font-semibold text-text-primary underline">
            {t('webButton')}
          </a>
        </p>
      )}

      <p className="mt-10 text-sm leading-6 text-text-secondary">
        {t('installHint')}{' '}
        <a href={href('/download')} className="font-semibold text-text-primary underline">
          {t('installLink')}
        </a>
      </p>
    </main>
  );
}

export function generateMetadata() {
  return fixedPageMetadata('open');
}
