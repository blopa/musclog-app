import { Dumbbell, Flame, Trophy, Zap } from 'lucide-react-native';
import { FittedText } from 'platework/src/components/FittedText';
import { ToggleInput } from 'platework/src/components/ToggleInput';
import { useMeasuredWidth } from 'platework/src/hooks/useMeasuredWidth';
import type { DecorPlacement } from 'platework/src/skin/decorTypes';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { Sticker } from 'platework/src/skin/Sticker';
import { StickerText } from 'platework/src/skin/StickerText';
import { fitLineFontSize } from 'platework/src/utils/fitText';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { LoggyPose, useLoggyVisible } from '@/components/LoggyPose';
import { ThemeScope } from '@/context/ThemeContext';
import { useTheme } from '@/hooks/useTheme';
import type { useThemePreview } from '@/hooks/useThemePreview';
import type { WhatsNewBlock } from '@/utils/whatsNew/schema';

type ThemeBlock = Extract<WhatsNewBlock, { type: 'theme' }>;

const HEADLINE_SIZE = 56;
const HEADLINE_MIN_SIZE = 20;
const HEADLINE_GLYPH_RATIO = 0.66;
const HEADLINE_FRAME_INSET = 16;
const STICKER_SIZE = 48;
const POSE_HEIGHT_SHARE = 0.18;
const POSE_MIN_HEIGHT = 96;
const POSE_MAX_HEIGHT = 168;

const DECOR: DecorPlacement[] = [
  { shape: 'squiggle', tone: 'cyan', anchor: 'topLeft', x: 10, y: 16 },
  { shape: 'triangle', tone: 'pink', anchor: 'topRight', x: 14, y: 14 },
  { shape: 'halftone', tone: 'pink', anchor: 'topRight', x: 12, y: 60 },
  { shape: 'sparks', tone: 'lilac', anchor: 'bottomLeft', x: 12, y: 72 },
  { shape: 'stairs', tone: 'cyan', anchor: 'bottomRight', x: 10, y: 72 },
];

const STICKERS = [
  { Icon: Dumbbell, tone: 'cyan', tilt: -8 },
  { Icon: Flame, tone: 'pink', tilt: 7 },
  { Icon: Trophy, tone: 'primary', tilt: -6 },
  { Icon: Zap, tone: 'lilac', tilt: 8 },
] as const;

function ThemePoster({ block }: { block: ThemeBlock }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const loggyVisible = useLoggyVisible();
  const { height: windowHeight } = useWindowDimensions();
  const { width: headlineWidth, fontScale, onLayout: onHeadlineLayout } = useMeasuredWidth();
  const headline = t(`settings.theme.options.${block.themeId}.label`);
  const headlineSize = fitLineFontSize(
    headline,
    headlineWidth === null ? null : headlineWidth - HEADLINE_FRAME_INSET,
    {
      maxSize: HEADLINE_SIZE,
      minSize: HEADLINE_MIN_SIZE,
      fontScale,
      glyphWidthRatio: HEADLINE_GLYPH_RATIO,
    }
  );
  const poseHeight = Math.round(
    Math.min(POSE_MAX_HEIGHT, Math.max(POSE_MIN_HEIGHT, windowHeight * POSE_HEIGHT_SHARE))
  );

  return (
    <SkinSurface
      tone="yellow"
      plate="lg"
      outline="strong"
      decor={DECOR}
      faceStyle={{
        alignItems: 'center',
        gap: theme.spacing.gap.md,
        padding: theme.spacing.padding.lg,
      }}
    >
      <View className="items-center self-stretch" onLayout={onHeadlineLayout}>
        <StickerText size={headlineSize}>{headline}</StickerText>
      </View>
      {block.pose && loggyVisible ? <LoggyPose pose={block.pose} height={poseHeight} /> : null}
      <View className="flex-row flex-wrap justify-center gap-3">
        {STICKERS.map(({ Icon, tone, tilt }) => (
          <Sticker key={tone} tone={tone} tilt={tilt} size={STICKER_SIZE}>
            {(ink) => <Icon size={theme.iconSize.lg} color={ink} />}
          </Sticker>
        ))}
      </View>
    </SkinSurface>
  );
}

export function WhatsNewThemePreview({
  block,
  themePreview,
  disabled,
}: {
  block: ThemeBlock;
  themePreview: ReturnType<typeof useThemePreview>;
  disabled?: boolean;
}) {
  const { t } = useTranslation();

  return (
    <View className="gap-6">
      <View
        accessible
        accessibilityRole="header"
        accessibilityLabel={t(block.titleKey)}
        pointerEvents="none"
      >
        <ThemeScope themeId={block.themeId} fill={false}>
          <ThemePoster block={block} />
        </ThemeScope>
      </View>
      <ToggleInput
        items={[
          {
            key: block.id,
            label: t(block.toggleLabelKey),
            value: themePreview.preference === block.themeId,
            disabled,
            onValueChange: (next) => void themePreview.setEnabled(block.themeId, next),
          },
        ]}
      />
      <FittedText
        size={18}
        minSize={16}
        className="text-center text-lg leading-7 text-text-secondary"
      >
        {t(block.descriptionKey)}
      </FittedText>
    </View>
  );
}
