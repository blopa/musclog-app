import type { ThemeId } from '@/constants/settings';

export type InstallThemeTarget = ThemeId | { readonly dark: ThemeId; readonly light: ThemeId };

export type InstallThemeCampaign = Readonly<Record<string, InstallThemeTarget>>;

export type InstallThemeExperiments = Readonly<Record<string, InstallThemeCampaign>>;

/**
 * Maps each `utm_campaign` to its `utm_content` variants. Each variant resolves to
 * either a fixed `ThemeId` (ignoring system light/dark) or a `{ dark, light }`
 * pair (following system light/dark and defaulting to `dark`).
 */
export const INSTALL_THEME_EXPERIMENTS: InstallThemeExperiments = {
  retro_theme: {
    retro: { dark: 'kinetic-retro', light: 'kinetic-retro-light' },
  },
};

function lookupOwn<T>(record: Readonly<Record<string, T>>, key: string): T | undefined {
  return Object.prototype.hasOwnProperty.call(record, key) ? record[key] : undefined;
}

function resolveTarget(target: InstallThemeTarget, systemColorScheme?: string | null): ThemeId {
  if (typeof target === 'string') {
    return target;
  }

  return systemColorScheme === 'light' ? target.light : target.dark;
}

function decodeOnce(referrer: string): string {
  if (referrer.includes('=')) {
    return referrer;
  }

  try {
    return decodeURIComponent(referrer);
  } catch {
    return referrer;
  }
}

export function themeForInstallReferrer(
  referrer: string | null | undefined,
  systemColorScheme?: string | null,
  experiments: InstallThemeExperiments = INSTALL_THEME_EXPERIMENTS
): ThemeId | null {
  if (!referrer) {
    return null;
  }

  const params = new Map(
    decodeOnce(referrer)
      .split('&')
      .map((pair): [string, string] => {
        const [key, value = ''] = pair.split('=', 2);
        return [key, value];
      })
  );

  const campaign = lookupOwn(experiments, params.get('utm_campaign') ?? '');
  if (!campaign) {
    return null;
  }

  const target = lookupOwn(campaign, params.get('utm_content') ?? '');
  if (!target) {
    return null;
  }

  return resolveTarget(target, systemColorScheme);
}
