import { Heart } from 'lucide-react-native';
import { FittedText } from 'platework/src/components/FittedText';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { LoggyPose, useLoggyVisible } from '@/components/LoggyPose';
import { useTheme } from '@/hooks/useTheme';
import type { WhatsNewHeroCopy } from '@/utils/whatsNew/schema';

import { WhatsNewIconBadge } from './WhatsNewIconBadge';
import { whatsNewIcons } from './whatsNewIcons';

const COMPACT_POSE_HEIGHT = 144;
const BANNER_POSE_HEIGHT_SHARE = 0.21;
const BANNER_POSE_MIN_HEIGHT = 110;
const BANNER_POSE_MAX_HEIGHT = 220;

export function WhatsNewHero({
  copy,
  compact = false,
}: {
  copy: WhatsNewHeroCopy;
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const loggyVisible = useLoggyVisible();
  const { height: windowHeight } = useWindowDimensions();
  const bannerPoseHeight = Math.round(
    Math.min(
      BANNER_POSE_MAX_HEIGHT,
      Math.max(BANNER_POSE_MIN_HEIGHT, windowHeight * BANNER_POSE_HEIGHT_SHARE)
    )
  );

  return (
    <View className="gap-4">
      <View className="items-center gap-3">
        {copy.pose && loggyVisible ? (
          <LoggyPose pose={copy.pose} height={compact ? COMPACT_POSE_HEIGHT : bannerPoseHeight} />
        ) : (
          <WhatsNewIconBadge icon={copy.icon ? whatsNewIcons[copy.icon] : Heart} />
        )}
        <FittedText
          accessibilityRole="header"
          size={compact ? 36 : 40}
          minSize={compact ? 28 : 30}
          lineHeightRatio={1.2}
          className="self-stretch text-center text-4xl font-bold text-text-primary"
        >
          {t(copy.titleKey)}
        </FittedText>
        {copy.descriptionKey ? (
          <FittedText
            size={16}
            minSize={14}
            className="self-stretch text-center text-base leading-6 text-text-secondary"
          >
            {t(copy.descriptionKey)}
          </FittedText>
        ) : null}
      </View>
      {copy.items?.length ? (
        <View className="gap-2">
          {copy.items.map((item) => {
            const Icon = whatsNewIcons[item.icon];
            return (
              <SkinBox
                tone="info"
                nested
                key={item.id}
                className="flex-row items-center gap-3 rounded-card bg-tint-primary p-3"
              >
                <View
                  className="items-center justify-center rounded-full"
                  style={{
                    width: theme.iconSize['2xl'],
                    height: theme.iconSize['2xl'],
                    backgroundColor: theme.colors.accent.primary,
                  }}
                >
                  <Icon size={theme.iconSize.sm} color={theme.colors.text.onAccent} />
                </View>
                <FittedText
                  size={16}
                  minSize={14}
                  className="min-w-0 flex-1 text-base font-semibold text-text-primary"
                >
                  {t(item.labelKey)}
                </FittedText>
              </SkinBox>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}
