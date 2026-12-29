import type { ThemePrepaintOptions } from 'platework/src/web/themePrepaint';
import { themeCssVariables } from 'platework/theme/tokens';

import { siteBackgroundDefaults } from '@/components/website/siteBackground';
import { DEFAULT_THEME_BY_MODE, skinIdOf, THEME_IDS } from '@/theme.registry';
import { faviconHrefsByTheme } from '@/utils/favicon';
import { NEW_VISITOR_MIRROR, THEME_MIRROR_STORAGE_KEY } from '@/utils/themeMirror';
import { webDisplayFontPreloads } from '@/utils/webDisplayFont';

export function themePrepaintOptions(base = process.env.EXPO_BASE_URL): ThemePrepaintOptions {
  return {
    storageKey: THEME_MIRROR_STORAGE_KEY,
    fallbacks: {
      dark: themeCssVariables[DEFAULT_THEME_BY_MODE.dark] as Record<string, string>,
      light: themeCssVariables[DEFAULT_THEME_BY_MODE.light] as Record<string, string>,
    },
    fallbackIds: { dark: DEFAULT_THEME_BY_MODE.dark, light: DEFAULT_THEME_BY_MODE.light },
    skins: Object.fromEntries(THEME_IDS.map((id) => [id, skinIdOf(id)])),
    backgrounds: siteBackgroundDefaults(),
    fontPreloads: webDisplayFontPreloads(base),
    firstVisit: NEW_VISITOR_MIRROR,
    favicons: faviconHrefsByTheme(base),
  };
}
