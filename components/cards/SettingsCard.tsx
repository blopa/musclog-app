import { ChevronRight } from 'lucide-react-native';
import { ListGroupContext } from 'platework/src/components/ListGroup';
import { useIsCramped } from 'platework/src/hooks/useIsCramped';
import { useMeasuredWidth } from 'platework/src/hooks/useMeasuredWidth';
import { usePressRipple } from 'platework/src/hooks/usePressRipple';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { Sticker } from 'platework/src/skin/Sticker';
import { usePressTravel } from 'platework/src/skin/usePressTravel';
import { insetWidth, layoutIconRow } from 'platework/src/utils/fitText';
import type { PressRippleProps } from 'platework/src/utils/pressRipple';
import { cloneElement, isValidElement, type ReactElement, type ReactNode, useContext } from 'react';
import { Pressable, type PressableProps, Text, View } from 'react-native';

import { usePlatedSkin } from '@/hooks/usePlatedSkin';
import { useTheme } from '@/hooks/useTheme';
import type { Theme } from '@/theme';
import { isPlated, tiltFor, type ToneName } from '@/utils/skin';

const MIN_TITLE_SIZE = 14;
const STICKER_SIZE = 36;
const CHIP_SIZE = 28;
const ROW_MIN_HEIGHT = 72;
const PLATED_SUBTITLE_LINES = 2;
const STICKER_TONES: ToneName[] = ['primary', 'cyan', 'pink', 'orange', 'lilac'];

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

function settingsPressProps(
  { title, subtitle, onPress }: Pick<SettingsCardProps, 'title' | 'subtitle' | 'onPress'>,
  ripple: PressRippleProps
): PressableProps {
  return {
    accessibilityRole: 'button',
    accessibilityLabel: title,
    accessibilityHint: subtitle,
    onPress,
    ...ripple,
  };
}

function SettingsRowText({
  title,
  subtitle,
  titleSize,
  titleColor,
  subtitleLines,
  gap,
}: {
  title: string;
  subtitle: string;
  titleSize: number;
  titleColor?: string;
  subtitleLines: number;
  gap?: number;
}) {
  const theme = useTheme();

  return (
    <View style={{ flex: 1, flexShrink: 1, gap, minWidth: 0 }}>
      <Text
        style={{
          fontSize: titleSize,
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
  );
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
  const ripple = usePressRipple();
  const { gap, rowPadding, showIcon, fontSize, onLayout } = useSettingsRow(theme, title, {
    icon: theme.size['6'],
    trailing: theme.iconSize.sm,
    gap: theme.spacing.gap.md,
    padding: theme.spacing.padding.base,
  });
  const neutralIcon = withIconStyle(icon, theme.iconSize.md, theme.colors.text.secondary);

  return (
    <Pressable
      {...settingsPressProps({ title, subtitle, onPress }, ripple)}
      onLayout={onLayout}
      className="min-h-[52px] flex-row items-center py-3 active:opacity-80"
      style={{ paddingHorizontal: rowPadding, gap }}
    >
      {showIcon ? (
        <View style={{ width: theme.size['6'], alignItems: 'center', justifyContent: 'center' }}>
          {neutralIcon}
        </View>
      ) : null}
      <SettingsRowText
        title={title}
        subtitle={subtitle}
        titleSize={fontSize}
        titleColor={titleColor}
        subtitleLines={subtitleLines}
      />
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
  const { iconSize, colors } = theme;
  const ripple = usePressRipple('neutral', { delayed: false });
  const skin = usePlatedSkin();
  const plate = skin.plateOffset.sm;
  const { gap, rowPadding, showIcon, fontSize, onLayout } = useSettingsRow(theme, title, {
    icon: STICKER_SIZE + plate,
    trailing: CHIP_SIZE + plate,
    gap: theme.spacing.gap.base,
    padding: theme.spacing.padding.lg,
  });
  const tone = STICKER_TONES[index % STICKER_TONES.length];
  const tilt = tiltFor(index);

  return (
    <Pressable
      {...settingsPressProps({ title, subtitle, onPress }, ripple)}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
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
          <SettingsRowText
            title={title}
            subtitle={subtitle}
            titleSize={fontSize}
            titleColor={titleColor}
            subtitleLines={Math.max(subtitleLines, PLATED_SUBTITLE_LINES)}
            gap={theme.spacing.gap.xs}
          />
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
              <ChevronRight size={iconSize.md} color={skin.tones.yellow.ink} strokeWidth={3} />
            </SkinSurface>
          ) : (
            rightIcon
          )}
        </View>
      )}
    </Pressable>
  );
}
