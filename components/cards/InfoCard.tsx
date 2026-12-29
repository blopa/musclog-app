import { LucideIcon, X } from 'lucide-react-native';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { useIsCramped } from 'platework/src/hooks/useIsCramped';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { Sticker } from 'platework/src/skin/Sticker';
import { usePressTravel } from 'platework/src/skin/usePressTravel';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, type TextStyle, View } from 'react-native';

import { usePlatedSkin } from '@/hooks/usePlatedSkin';
import { useTheme } from '@/hooks/useTheme';
import type { Theme } from '@/theme';
import { isPlated, type ToneName } from '@/utils/skin';
export type InsightCardVariant = 'accent' | 'neutral' | 'warning' | 'success';

export type InsightCardSize = 'xs' | 'sm' | 'md';

interface InsightCardProps {
  variant: InsightCardVariant;
  icon: LucideIcon;
  label: string;
  message: string;
  onDismiss?: () => void;
  expandable?: boolean;
  inlineLabel?: boolean;
  size?: InsightCardSize;
}

type SurfaceProps = InsightCardProps & { expanded: boolean; onPress?: () => void };

const PLATED_LOOKS: Record<
  InsightCardVariant,
  { tone: ToneName; sticker: ToneName; tilt: number }
> = {
  accent: { tone: 'cyan', sticker: 'pink', tilt: -4 },
  success: { tone: 'primary', sticker: 'yellow', tilt: 3 },
  warning: { tone: 'orange', sticker: 'paper', tilt: -3 },
  neutral: { tone: 'dark', sticker: 'lilac', tilt: 3 },
};

const PLATED_ICONS: Record<InsightCardSize, { sticker: number; icon: number }> = {
  xs: { sticker: 24, icon: 12 },
  sm: { sticker: 30, icon: 16 },
  md: { sticker: 36, icon: 18 },
};

const SLAB_CUT_SCALE = 0.75;

function sizeStylesFor(theme: Theme, size: InsightCardSize) {
  const styles = {
    xs: { iconSize: 10, fontSize: theme.typography.fontSize.xxs, circle: theme.size['5'] },
    sm: { iconSize: 12, fontSize: theme.typography.fontSize.xs, circle: theme.size['6'] },
    md: { iconSize: 16, fontSize: theme.typography.fontSize.sm, circle: theme.size['8'] },
  };

  return styles[size];
}

type InfoCardBodyProps = Pick<
  SurfaceProps,
  'label' | 'message' | 'onDismiss' | 'expandable' | 'inlineLabel' | 'expanded'
> & {
  badge: ReactNode;
  fontSize: number;
  dismissSize: number;
  dismissColor: string;
  labelStyle: TextStyle;
  messageColor: string;
};

function InfoCardBody({
  label,
  message,
  onDismiss,
  expandable,
  inlineLabel,
  expanded,
  badge,
  fontSize,
  dismissSize,
  dismissColor,
  labelStyle,
  messageColor,
}: InfoCardBodyProps) {
  const { t } = useTranslation();
  const truncated = expandable && !expanded;

  return (
    <View className="flex-row items-start gap-3">
      {badge}
      <View className="flex-1">
        {inlineLabel ? (
          <Text
            className="font-medium"
            style={{ color: messageColor, fontSize }}
            numberOfLines={truncated ? 2 : undefined}
            ellipsizeMode="tail"
          >
            <Text className="font-bold" style={[labelStyle, { fontSize }]}>
              {label}{' '}
            </Text>
            {message}
          </Text>
        ) : (
          <>
            <View className="flex-row items-center justify-between gap-2">
              <Text className="min-w-0 flex-1 font-bold" style={[labelStyle, { fontSize }]}>
                {label}
              </Text>
              {onDismiss ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('common.a11y.dismiss')}
                  onPress={onDismiss}
                  hitSlop={8}
                >
                  <X size={dismissSize} color={dismissColor} />
                </Pressable>
              ) : null}
            </View>
            <Text
              className="mt-0.5 font-medium"
              style={{ color: messageColor, fontSize }}
              numberOfLines={truncated ? 1 : undefined}
              ellipsizeMode="tail"
            >
              {message}
            </Text>
          </>
        )}
      </View>
    </View>
  );
}

function FlatInfoCard(props: SurfaceProps) {
  const theme = useTheme();
  const { variant, icon: Icon, size = 'md', expandable = true, onPress } = props;
  const { iconSize, fontSize, circle } = sizeStylesFor(theme, size);

  const variantStyles = {
    accent: {
      borderColor: `${theme.colors.accent.primary}66`,
      backgroundColor: `${theme.colors.accent.primary}33`,
      accentColor: theme.colors.accent.primary,
      iconTextColor: theme.colors.text.onAccent,
    },
    neutral: {
      borderColor: `${theme.colors.accent.tertiary}10`,
      backgroundColor: `${theme.colors.background.card}60`,
      accentColor: theme.colors.accent.primary,
      iconTextColor: theme.colors.text.onAccent,
    },
    warning: {
      borderColor: `${theme.colors.status.warning}66`,
      backgroundColor: `${theme.colors.background.card}95`,
      accentColor: theme.colors.status.warning,
      iconTextColor: theme.colors.text.primary,
    },
    success: {
      borderColor: `${theme.colors.status.success}66`,
      backgroundColor: `${theme.colors.background.card}95`,
      accentColor: theme.colors.status.success,
      iconTextColor: theme.colors.text.onAccent,
    },
  };
  const { borderColor, backgroundColor, accentColor, iconTextColor } = variantStyles[variant];
  const badge = (
    <View
      className="items-center justify-center rounded-full"
      style={{ backgroundColor: accentColor, width: circle, height: circle }}
    >
      <Icon size={iconSize} color={iconTextColor} />
    </View>
  );

  return (
    <Pressable
      onPress={onPress}
      className="rounded-card border-2 p-4"
      style={{ borderColor, backgroundColor }}
    >
      <InfoCardBody
        {...props}
        expandable={expandable}
        fontSize={fontSize}
        dismissSize={iconSize}
        dismissColor={accentColor}
        labelStyle={{ color: accentColor }}
        messageColor={theme.colors.text.primary}
        badge={badge}
      />
    </Pressable>
  );
}

function PlatedInfoCard(props: SurfaceProps) {
  const theme = useTheme();
  const skin = usePlatedSkin();
  const display = useDisplayFont();
  const cramped = useIsCramped();
  const press = usePressTravel();
  const { variant, icon: Icon, label, size = 'md', expandable = true, onPress } = props;
  const look = PLATED_LOOKS[variant];
  const badgeSize = PLATED_ICONS[size];
  const { fontSize } = sizeStylesFor(theme, size);
  const ink = skin.tones[look.tone].ink;
  const badge = cramped ? null : (
    <Sticker size={badgeSize.sticker} tone={look.sticker} tilt={look.tilt}>
      {(stickerInk) => <Icon size={badgeSize.icon} color={stickerInk} strokeWidth={2.5} />}
    </Sticker>
  );

  return (
    <Pressable
      onPress={onPress}
      onPressIn={onPress ? press.onPressIn : undefined}
      onPressOut={onPress ? press.onPressOut : undefined}
    >
      <SkinSurface
        tone={look.tone}
        plate="md"
        outline="strong"
        tier="slab"
        cutScale={SLAB_CUT_SCALE}
        radius={theme.borderRadius.control}
        seed={label}
        press={onPress ? press.progress : undefined}
        faceStyle={{ padding: theme.spacing.padding.base }}
      >
        <InfoCardBody
          {...props}
          expandable={expandable}
          fontSize={fontSize}
          dismissSize={badgeSize.icon}
          dismissColor={ink}
          labelStyle={{ ...display, color: ink }}
          messageColor={ink}
          badge={badge}
        />
      </SkinSurface>
    </Pressable>
  );
}

export function InfoCard(props: InsightCardProps) {
  const { skin } = useTheme();
  const [isExpanded, setIsExpanded] = useState(false);
  const Surface = isPlated(skin) ? PlatedInfoCard : FlatInfoCard;

  return (
    <Surface
      {...props}
      expanded={isExpanded}
      onPress={props.expandable === false ? undefined : () => setIsExpanded(!isExpanded)}
    />
  );
}
