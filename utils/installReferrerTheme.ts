import type { ThemeId } from '@/constants/settings';

const EXPERIMENT_CAMPAIGN = 'retro_theme';

const EXPERIMENT_THEMES: ReadonlyMap<string, ThemeId> = new Map([['retro', 'kinetic-retro']]);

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

export function themeForInstallReferrer(referrer: string | null | undefined): ThemeId | null {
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

  if (params.get('utm_campaign') !== EXPERIMENT_CAMPAIGN) {
    return null;
  }

  return EXPERIMENT_THEMES.get(params.get('utm_content') ?? '') ?? null;
}
