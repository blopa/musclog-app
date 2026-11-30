import websiteLoggyPoses from '@/components/website/websiteLoggyPoses.json';
import { LOGGY_CLASSIC, loggyColorsForTheme, loggyPaletteId } from '@/constants/loggyTheme';
import { THEME_IDS } from '@/theme.registry';
import { withExpoBaseUrl } from '@/utils/withExpoBaseUrl';

export type WebsiteLoggyPose = keyof typeof websiteLoggyPoses;

export const WEBSITE_LOGGY_VIEWBOX: Record<WebsiteLoggyPose, { width: number; height: number }> =
  websiteLoggyPoses;

export const WEBSITE_LOGGY_POSES = Object.keys(websiteLoggyPoses) as WebsiteLoggyPose[];

export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export const WEBSITE_LOGGY_CLASS = 'website-loggy';

export function websiteLoggyPoseClass(pose: WebsiteLoggyPose): string {
  return `${WEBSITE_LOGGY_CLASS}-${pose}`;
}

export function websiteLoggySrc(
  pose: WebsiteLoggyPose,
  themeId: string,
  still = false,
  base?: string
): string {
  return withExpoBaseUrl(
    `/images/loggy/${loggyPaletteId(themeId)}/loggy-${pose}${still ? '-still' : ''}.svg`,
    base
  );
}

export function websiteLoggyBox(pose: WebsiteLoggyPose): { aspectRatio: string } {
  const { width, height } = WEBSITE_LOGGY_VIEWBOX[pose];

  return { aspectRatio: `${width} / ${height}` };
}

function themesByPalette(): Map<string, string[]> {
  const groups = new Map<string, string[]>();

  for (const themeId of THEME_IDS as readonly string[]) {
    const paletteId = loggyPaletteId(themeId);
    groups.set(paletteId, [...(groups.get(paletteId) ?? []), themeId]);
  }

  return groups;
}

function isClassic(themeId: string): boolean {
  const colors = loggyColorsForTheme(themeId);

  return (['body', 'shade', 'deep'] as const).every((role) => colors[role] === LOGGY_CLASSIC[role]);
}

export function websiteLoggyCss(base?: string): string {
  const groups = [...themesByPalette()];
  const classic = groups.find(([paletteId]) => isClassic(paletteId))?.[0] ?? groups[0][0];
  const others = groups.filter(([paletteId]) => paletteId !== classic);

  const rules = (still: boolean) =>
    WEBSITE_LOGGY_POSES.flatMap((pose) => {
      const selector = `.${websiteLoggyPoseClass(pose)}`;
      const image = (themeId: string) => `url(${websiteLoggySrc(pose, themeId, still, base)})`;

      return [
        `${selector}{background-image:${image(classic)}}`,
        ...others.map(
          ([paletteId, themeIds]) =>
            `${themeIds.map((themeId) => `html[data-theme-id="${themeId}"] ${selector}`).join(',')}` +
            `{background-image:${image(paletteId)}}`
        ),
      ];
    });

  return [
    `.${WEBSITE_LOGGY_CLASS}{display:block;background-position:center;background-repeat:no-repeat;background-size:contain}`,
    ...rules(false),
    `@media ${REDUCED_MOTION_QUERY}{${rules(true).join('')}}`,
  ].join('\n');
}
