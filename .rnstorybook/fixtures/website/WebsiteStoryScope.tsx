import { createInstance } from 'i18next';
import { isPlated } from 'platework/src/theme/skin';
import { themeCssVariables } from 'platework/theme/tokens';
import { type ReactNode, useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { I18nextProvider } from 'react-i18next';
import { action } from 'storybook/actions';

import { LANGUAGE_STORAGE_KEY } from '@/components/website/localeRoutes';
import { retroSkinCss } from '@/components/website/retroSkinCss';
import { siteBackgroundCss } from '@/components/website/siteBackground';
import { websiteLoggyCss } from '@/components/website/websiteLoggyAssets';
import { ThemeScope } from '@/context/ThemeContext';
import { useTheme, useThemeId, useThemeMode } from '@/hooks/useTheme';
import { resolveThemeId } from '@/utils/themeSelection';
import { webDisplayFontCss } from '@/utils/webDisplayFont';

import {
  getServerThemeMirror,
  getThemeMirror,
  recordResolvedTheme,
  subscribeToThemeMirror,
} from './themeMirror';
import { WEBSITE_RESOURCES } from './websiteResources';

// Same public-site CSS as app/+html.tsx, scoped to the website catalogue lifetime.
const SITE_CSS = [retroSkinCss(), siteBackgroundCss(), websiteLoggyCss(), webDisplayFontCss()].join(
  '\n'
);

const navigateAction = action('Website link (preview only)');
const popupAction = action('Website popup (preview only)');

function WebsiteDocument({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const themeId = useThemeId();
  const skinId = theme.skin.id;
  const background = theme.skin.hasBackground;

  useLayoutEffect(() => {
    const html = document.documentElement;
    const variables = themeCssVariables[themeId] as Record<string, string>;
    const previousVariables = Object.keys(variables).map(
      (key) => [key, html.style.getPropertyValue(key), html.style.getPropertyPriority(key)] as const
    );
    const attributes = {
      'data-theme-id': themeId,
      'data-skin': skinId,
      'data-background': background ? 'on' : 'off',
    };
    const previousAttributes = Object.keys(attributes).map(
      (key) => [key, html.getAttribute(key)] as const
    );
    const hadSiteClass = html.classList.contains('hide-desktop-wrapper');

    for (const [key, value] of Object.entries(variables)) {
      html.style.setProperty(key, value);
    }

    for (const [key, value] of Object.entries(attributes)) {
      html.setAttribute(key, value);
    }

    html.classList.add('hide-desktop-wrapper');
    const style = document.createElement('style');
    style.textContent = SITE_CSS;
    document.head.append(style);

    return () => {
      for (const [key, value, priority] of previousVariables) {
        if (value) {
          html.style.setProperty(key, value, priority);
        } else {
          html.style.removeProperty(key);
        }
      }

      for (const [key, value] of previousAttributes) {
        if (value === null) {
          html.removeAttribute(key);
        } else {
          html.setAttribute(key, value);
        }
      }

      if (!hadSiteClass) {
        html.classList.remove('hide-desktop-wrapper');
      }

      style.remove();
    };
  }, [themeId, skinId, background]);

  // Preserve actual link/press states and actions without leaving the sandbox.
  // Popovers/menus are often portalled to body; intercept their anchors too.
  useLayoutEffect(() => {
    const preventLink = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) {
        return;
      }

      const anchor = event.target.closest('a[href]');
      if (!anchor) {
        return;
      }

      const url = anchor.getAttribute('href');
      if (!url || url.startsWith('#')) {
        return;
      }

      if (
        anchor.closest('[data-website-story]') ||
        anchor.closest('[role="dialog"]') ||
        anchor.closest('[role="menu"]') ||
        anchor.closest('#website-mobile-menu')
      ) {
        event.preventDefault();
        navigateAction(url);
      }
    };

    const previousOpen = window.open;
    window.open = (url) => {
      popupAction(String(url ?? ''));
      return null;
    };

    // WebsitePreferences stores its selected language directly. No production key
    // should be touched by a story, even on a shared browser origin.
    const { getItem, setItem, removeItem } = Storage.prototype;
    const isolatedLanguage = new Map<string, string>();
    Storage.prototype.getItem = function (key) {
      return key === LANGUAGE_STORAGE_KEY
        ? (isolatedLanguage.get(key) ?? null)
        : getItem.call(this, key);
    };

    Storage.prototype.setItem = function (key, value) {
      if (key === LANGUAGE_STORAGE_KEY) {
        isolatedLanguage.set(key, value);
      } else {
        setItem.call(this, key, value);
      }
    };

    Storage.prototype.removeItem = function (key) {
      if (key === LANGUAGE_STORAGE_KEY) {
        isolatedLanguage.delete(key);
      } else {
        removeItem.call(this, key);
      }
    };

    document.addEventListener('click', preventLink, true);
    document.addEventListener('auxclick', preventLink, true);

    return () => {
      document.removeEventListener('click', preventLink, true);
      document.removeEventListener('auxclick', preventLink, true);
      window.open = previousOpen;
      Storage.prototype.getItem = getItem;
      Storage.prototype.setItem = setItem;
      Storage.prototype.removeItem = removeItem;
    };
  }, []);

  return (
    <div
      data-website-story=""
      className="relative min-w-0 bg-bg-primary text-text-primary"
      style={{ minHeight: 180, width: '100%' }}
    >
      {children}
    </div>
  );
}

export function WebsiteStoryScope({ children }: { children: ReactNode }) {
  const outerThemeId = useThemeId();
  const outerTheme = useTheme();
  const mode = useThemeMode();
  const mirror = useSyncExternalStore(subscribeToThemeMirror, getThemeMirror, getServerThemeMirror);
  const [i18n] = useState(() => {
    const instance = createInstance();
    void instance.init({
      lng: 'en-US',
      fallbackLng: 'en-US',
      resources: WEBSITE_RESOURCES,
      interpolation: { escapeValue: false },
      initAsync: false,
    });
    return instance;
  });

  // Preview-level Theme / Plated / Background controls initialise the real
  // website palette. In-story preferences can then change the in-memory mirror.
  const plated = isPlated(outerTheme.skin);
  const background = outerTheme.skin.hasBackground;
  const skinId = outerTheme.skin.id;
  useEffect(() => {
    recordResolvedTheme(outerThemeId, outerThemeId, skinId, plated, background);
  }, [outerThemeId, skinId, plated, background]);

  const preference = mirror?.preference ?? outerThemeId;
  const themeId = resolveThemeId(preference, mode);

  return (
    <I18nextProvider i18n={i18n}>
      <ThemeScope
        themeId={themeId}
        isPlated={mirror?.plated ?? plated}
        hasBackground={mirror?.background ?? background}
      >
        <WebsiteDocument>{children}</WebsiteDocument>
      </ThemeScope>
    </I18nextProvider>
  );
}
