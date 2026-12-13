import { Lock } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { LoggyPose } from '@/components/LoggyPose';
import { DecorLayer } from '@/components/skin/DecorLayer';
import type { DecorPlacement } from '@/components/skin/decorTypes';
import { SkinSurface } from '@/components/skin/SkinSurface';
import { StickerText } from '@/components/skin/StickerText';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

const LANDING_POSE_MIN_HEIGHT = 88;

const HERO_DECOR: DecorPlacement[] = [
  { shape: 'squiggle', tone: 'cyan', anchor: 'topLeft', x: 16, y: 6, size: 48, rotate: -8 },
  { shape: 'triangle', tone: 'pink', anchor: 'topRight', x: 20, y: 4, size: 24, rotate: 18 },
  { shape: 'sparks', tone: 'yellow', anchor: 'bottomLeft', x: 26, y: 4, size: 22 },
  { shape: 'stairs', tone: 'lilac', anchor: 'bottomRight', x: 18, y: 2, size: 32 },
];

type LandingHeroProps = {
  poseHeight: number;
};

/** Renders the onboarding landing hero mascot, title, tagline, and local-storage notice. */
export function LandingHero({ poseHeight }: LandingHeroProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const platedSkin = isPlated(theme.skin) ? theme.skin : null;
  const { t } = useTranslation();

  const crashReportsNotice = t('onboarding.landing.crashReports', {
    settings: t('settings.title'),
    section: t('settings.appBehaviorSettings.title'),
  });

  const renderMascot = () => {
    if (poseHeight < LANDING_POSE_MIN_HEIGHT) {
      return null;
    }

    if (platedSkin) {
      return (
        <View className="relative w-full items-center justify-center py-1">
          <DecorLayer placements={HERO_DECOR} />
          <LoggyPose pose="default" height={poseHeight} />
        </View>
      );
    }

    return <LoggyPose pose="default" height={poseHeight} />;
  };

  return (
    <View className="grow items-center justify-center gap-6 py-6">
      {renderMascot()}

      <View className="mt-2 w-full items-center gap-2">
        {platedSkin ? (
          <StickerText size={theme.typography.fontSize['4xl']} tone="primary">
            {t('onboarding.landing.appName')}
          </StickerText>
        ) : (
          <Text
            className="font-bold leading-none"
            style={{
              color: theme.colors.text.primary,
              fontSize: theme.typography.fontSize['4xl'],
              lineHeight: theme.typography.fontSize['4xl'] * 1.1,
            }}
          >
            {t('onboarding.landing.appName')}
          </Text>
        )}

        {platedSkin ? (
          <SkinSurface
            tone="cyan"
            plate="sm"
            outline="regular"
            tier="slab"
            seed="landing-tagline"
            cutScale={0.5}
            radius={theme.borderRadius.control}
            style={{
              marginTop: theme.spacing.margin.xs,
              maxWidth: theme.maxWidth.md,
              transform: [{ rotate: '-1deg' }],
            }}
            faceStyle={{
              alignItems: 'center',
              paddingHorizontal: theme.spacing.padding.md,
              paddingVertical: theme.spacing.padding['1half'],
            }}
          >
            <Text
              className="text-center font-bold"
              style={[
                displayFont,
                {
                  color: platedSkin.tones.cyan.ink,
                  fontSize: theme.typography.fontSize.base,
                },
              ]}
            >
              {t('onboarding.landing.tagline')}
            </Text>
          </SkinSurface>
        ) : (
          <Text
            className="font-bold"
            style={{
              color: theme.colors.accent.primary,
              fontSize: theme.typography.fontSize.lg,
            }}
          >
            {t('onboarding.landing.tagline')}
          </Text>
        )}

        <Text
          className="mt-2 text-center"
          style={{
            color: platedSkin ? theme.colors.text.secondary : theme.colors.text.tertiary,
            fontSize: theme.typography.fontSize.sm,
            maxWidth: theme.maxWidth.md,
            lineHeight: theme.typography.fontSize.sm * 1.5,
          }}
        >
          {t('onboarding.landing.description')}
        </Text>

        {platedSkin ? (
          <SkinSurface
            tone="paper"
            plate="sm"
            outline="regular"
            tier="rect"
            radius={theme.borderRadius.control}
            style={{
              marginTop: theme.spacing.margin.sm,
              maxWidth: theme.maxWidth.md,
              width: '100%',
            }}
            faceStyle={{
              alignItems: 'center',
              gap: theme.spacing.gap.xs,
              paddingHorizontal: theme.spacing.padding.md,
              paddingVertical: theme.spacing.padding.sm,
            }}
          >
            <View className="flex-row items-center gap-2">
              <Lock size={14} color={platedSkin.tones.paper.ink} />
              <Text
                className="font-semibold"
                style={{
                  color: platedSkin.tones.paper.ink,
                  fontSize: theme.typography.fontSize.xs,
                }}
              >
                {t('onboarding.landing.storedLocally')}
              </Text>
            </View>

            <Text
              className="text-center"
              style={{
                color: platedSkin.tones.paper.inkSoft,
                fontSize: theme.typography.fontSize.xs,
              }}
            >
              {crashReportsNotice}
            </Text>
          </SkinSurface>
        ) : (
          <>
            <View className="mt-3 flex-row items-center gap-2">
              <Lock size={14} color={theme.colors.text.secondary} />
              <Text
                style={{
                  color: theme.colors.text.secondary,
                  fontSize: theme.typography.fontSize.xs,
                }}
              >
                {t('onboarding.landing.storedLocally')}
              </Text>
            </View>

            <Text
              className="text-center"
              style={{
                color: theme.colors.text.secondary,
                fontSize: theme.typography.fontSize.xs,
                maxWidth: theme.maxWidth.md,
              }}
            >
              {crashReportsNotice}
            </Text>
          </>
        )}
      </View>
    </View>
  );
}
