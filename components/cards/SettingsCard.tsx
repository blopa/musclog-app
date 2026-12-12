import { ChevronRight } from 'lucide-react-native';
import { cloneElement, isValidElement, type ReactElement, type ReactNode, useContext } from 'react';
import { Pressable, Text, View } from 'react-native';

import { SkinSurface } from '@/components/skin/SkinSurface';
import { Sticker } from '@/components/skin/Sticker';
import { usePressTravel } from '@/components/skin/usePressTravel';
import { ListGroupContext } from '@/components/theme/ListGroup';
import { useIsCramped } from '@/hooks/useIsCramped';
import { useMeasuredWidth } from '@/hooks/useMeasuredWidth';
import { useTheme } from '@/hooks/useTheme';
import type { Theme } from '@/theme';
import { insetWidth, layoutIconRow } from '@/utils/fitText';
import { isPlated, type ToneName } from '@/utils/skin';

const MIN_TITLE_SIZE = 14;
const STICKER_SIZE = 36;
const CHIP_SIZE = 28;
const ROW_MIN_HEIGHT = 72;
const PLATED_SUBTITLE_LINES = 2;
const STICKER_TONES: ToneName[] = ['primary', 'cyan', 'pink', 'orange', 'lilac'];
const STICKER_TILTS = [-3, 2, -2, 3, -1];

type SettingsCardProps = {
  icon: ReactNode;
  title: string;
  subtitle: string;
  subtitleLines?: number;
  onPress: () => void;
  rightIcon?: ReactNode;
  titleColor?: string;
};

type RowLayout = { icon: number; trailing: number; gap: number; padding: number };

function useSettingsRow(theme: Theme, title: string, row: RowLayout) {
  const cramped = useIsCramped();
  const { width: rowWidth, fontScale, onLayout } = useMeasuredWidth();
  const { gap, padding: rowPadding } = row;
  const { showIcon, fontSize } = layoutIconRow([title], insetWidth(rowWidth, rowPadding), {
    fontSize: theme.typography.fontSize.base,
    minSize: MIN_TITLE_SIZE,
    iconRoom: row.icon + gap,
    trailingRoom: row.trailing + gap,
    dropIcon: cramped,
    fontScale,
  });

  return { gap, rowPadding, showIcon, fontSize, onLayout };
}

function withIconStyle(icon: ReactNode, size: number, color: string): ReactNode {
  return isValidElement(icon)
    ? cloneElement(icon as ReactElement<{ size?: number; color?: string }>, { size, color })
    : icon;
}

export function SettingsCard(props: SettingsCardProps) {
  const { skin } = useTheme();

  return isPlated(skin) ? <PlatedSettingsCard {...props} /> : <FlatSettingsCard {...props} />;
}

function FlatSettingsCard({
  icon,
  title,
  subtitle,
  subtitleLines = 1,
  onPress,
  rightIcon,
  titleColor,
}: SettingsCardProps) {
  const theme = useTheme();
  const { gap, rowPadding, showIcon, fontSize, onLayout } = useSettingsRow(theme, title, {
    icon: theme.size['6'],
    trailing: theme.iconSize.sm,
    gap: theme.spacing.gap.md,
    padding: theme.spacing.padding.base,
  });
  const neutralIcon = withIconStyle(icon, theme.iconSize.md, theme.colors.text.secondary);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={subtitle}
      onPress={onPress}
      android_ripple={{ color: theme.colors.background.ink10 }}
      onLayout={onLayout}
      className="min-h-[52px] flex-row items-center py-3 active:opacity-80"
      style={{ paddingHorizontal: rowPadding, gap }}
    >
      {showIcon ? (
        <View style={{ width: theme.size['6'], alignItems: 'center', justifyContent: 'center' }}>
          {neutralIcon}
        </View>
      ) : null}
      <View style={{ flex: 1, flexShrink: 1, minWidth: 0 }}>
        <Text
          style={{
            fontSize,
            fontWeight: theme.typography.fontWeight.semibold,
            color: titleColor || theme.colors.text.primary,
          }}
        >
          {title}
        </Text>
        <Text
          style={{
            fontSize: theme.typography.fontSize.sm,
            color: theme.colors.text.secondary,
          }}
          numberOfLines={subtitleLines}
        >
          {subtitle}
        </Text>
      </View>
      {rightIcon === undefined ? (
        <ChevronRight size={theme.iconSize.sm} color={theme.colors.text.tertiary} />
      ) : (
        rightIcon
      )}
    </Pressable>
  );
}

function PlatedSettingsCard({
  icon,
  title,
  subtitle,
  subtitleLines = 1,
  onPress,
  rightIcon,
  titleColor,
}: SettingsCardProps) {
  const press = usePressTravel();
  const { index } = useContext(ListGroupContext);
  const theme = useTheme();
  const { skin, iconSize, colors, typography } = theme;
  const plate = skin.plateOffset.sm;
  const { gap, rowPadding, showIcon, fontSize, onLayout } = useSettingsRow(theme, title, {
    icon: STICKER_SIZE + plate,
    trailing: CHIP_SIZE + plate,
    gap: theme.spacing.gap.base,
    padding: theme.spacing.padding.lg,
  });
  const tone = STICKER_TONES[index % STICKER_TONES.length];
  const tilt = STICKER_TILTS[index % STICKER_TILTS.length];
  const chip = skin.tones?.yellow;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={subtitle}
      onPress={onPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      android_ripple={{ color: colors.background.ink10 }}
      onLayout={onLayout}
    >
      {({ pressed }) => (
        <View
          style={{
            alignItems: 'center',
            backgroundColor: pressed ? colors.background.ink10 : undefined,
            flexDirection: 'row',
            gap,
            minHeight: ROW_MIN_HEIGHT,
            paddingHorizontal: rowPadding,
            paddingVertical: theme.spacing.padding.base,
          }}
        >
          {showIcon ? (
            <Sticker size={STICKER_SIZE} tone={tone} tilt={tilt}>
              {(ink) => withIconStyle(icon, iconSize.md, ink)}
            </Sticker>
          ) : null}
          <View style={{ flex: 1, flexShrink: 1, gap: theme.spacing.gap.xs, minWidth: 0 }}>
            <Text
              style={{
                fontSize,
                fontWeight: typography.fontWeight.semibold,
                color: titleColor || colors.text.primary,
              }}
            >
              {title}
            </Text>
            <Text
              style={{ fontSize: typography.fontSize.sm, color: colors.text.secondary }}
              numberOfLines={Math.max(subtitleLines, PLATED_SUBTITLE_LINES)}
            >
              {subtitle}
            </Text>
          </View>
          {rightIcon === undefined ? (
            <SkinSurface
              tone="yellow"
              plate="sm"
              outline="regular"
              tier="rect"
              radius={theme.borderRadius.inner}
              press={press.progress}
              faceStyle={{
                alignItems: 'center',
                height: CHIP_SIZE,
                justifyContent: 'center',
                width: CHIP_SIZE,
              }}
            >
              <ChevronRight
                size={iconSize.md}
                color={chip?.ink ?? colors.text.primary}
                strokeWidth={3}
              />
            </SkinSurface>
          ) : (
            rightIcon
          )}
        </View>
      )}
    </Pressable>
  );
}
