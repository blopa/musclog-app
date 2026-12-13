import { Check, CheckCircle2, ChevronRight, Circle } from 'lucide-react-native';
import { type ComponentProps, type ComponentType, type ReactNode, useContext } from 'react';
import { Pressable, Text, View } from 'react-native';

import { SkinPressable, useSkinInk } from '@/components/skin/SkinBox';
import { Sticker } from '@/components/skin/Sticker';
import { ListGroupContext } from '@/components/theme/ListGroup';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useIsCramped } from '@/hooks/useIsCramped';
import { useTheme } from '@/hooks/useTheme';
import { isPlated, type ToneName } from '@/utils/skin';
import type { SkinBoxTone } from '@/utils/skinBox';

export type ListRowVariant = 'card' | 'filled' | 'grouped';

type ListRowProps = {
  title: string;
  onPress?: () => void;
  subtitle?: string;
  overline?: string;
  icon?: ComponentType<{ size: number; color: string }>;
  iconColor?: string;
  leading?: ReactNode;
  titleColor?: string;
  value?: string;
  trailing?: ReactNode | null;
  variant?: ListRowVariant;
  selected?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  testID?: string;
  stickerTone?: ToneName;
  stickerTilt?: number;
};

type ListRowBodyProps = ListRowProps & {
  plated?: boolean;
  decorateIcon?: (renderIcon: (color: string) => ReactNode, color: string) => ReactNode;
};

function renderLeadingIcon(
  Icon: ComponentType<{ size: number; color: string }>,
  size: number,
  decorateIcon: ListRowBodyProps['decorateIcon'],
  color: string
): ReactNode {
  const renderIcon = (ink: string) => <Icon size={size} color={ink} />;

  return decorateIcon ? decorateIcon(renderIcon, color) : renderIcon(color);
}

export function ListRow(props: ListRowProps) {
  const { skin } = useTheme();

  return isPlated(skin) ? <PlatedListRow {...props} /> : <ListRowBody {...props} />;
}

function PlatedListRow(props: ListRowProps) {
  const cramped = useIsCramped();
  const decorate = (renderIcon: (color: string) => ReactNode, color: string) =>
    cramped ? (
      renderIcon(color)
    ) : (
      <Sticker tone={props.stickerTone ?? 'primary'} tilt={props.stickerTilt ?? 0}>
        {renderIcon}
      </Sticker>
    );

  return <ListRowBody {...props} plated decorateIcon={decorate} />;
}

function ListRowBody({
  title,
  onPress,
  subtitle,
  overline,
  icon: Icon,
  iconColor,
  leading,
  titleColor,
  value,
  trailing,
  variant = 'filled',
  selected,
  disabled = false,
  accessibilityLabel,
  testID,
  plated = false,
  decorateIcon,
}: ListRowBodyProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const isChoice = selected !== undefined;
  const isGrouped = variant === 'grouped';
  const { flush } = useContext(ListGroupContext);
  const boxed = plated && !isGrouped;
  const tone: SkinBoxTone = boxed && selected ? 'primary' : 'neutral';
  const skinInk = useSkinInk(tone);
  const accent = skinInk ?? theme.colors.accent.primary;
  const faint = skinInk ?? theme.colors.text.tertiary;
  let surface = 'rounded-control bg-bg-tint';
  if (variant === 'card') {
    surface = 'rounded-control border border-border-light bg-bg-card';
  } else if (isGrouped) {
    surface = '';
  }

  let choiceBorder = '';
  if (isChoice && !isGrouped) {
    choiceBorder = selected ? 'border-2 border-accent-primary' : 'border-2 border-transparent';
  }

  let defaultTrailing: ReactNode = <ChevronRight size={theme.iconSize.sm} color={faint} />;
  if (isChoice && isGrouped) {
    defaultTrailing = selected ? <Check size={theme.iconSize.md} color={accent} /> : null;
  } else if (isChoice) {
    defaultTrailing = selected ? (
      <CheckCircle2 size={theme.iconSize.md} color={accent} />
    ) : (
      <Circle size={theme.iconSize.md} color={faint} />
    );
  }

  const rowProps: ComponentProps<typeof Pressable> = {
    accessibilityRole: isChoice ? 'radio' : 'button',
    accessibilityLabel,
    accessibilityHint: subtitle,
    accessibilityState: isChoice ? { selected, disabled } : { disabled },
    disabled,
    onPress,
    testID,
    android_ripple: isGrouped ? { color: theme.colors.background.ink10 } : undefined,
    className: `flex-row items-center gap-3 py-3 ${
      flush && isGrouped ? 'min-h-14 px-6 active:bg-ink/5' : 'px-4 active:opacity-80'
    } ${isGrouped && !flush ? 'min-h-[52px]' : 'min-h-14'} ${surface} ${choiceBorder}`,
  };
  const content = (
    <>
      {leading ??
        (Icon
          ? renderLeadingIcon(
              Icon,
              theme.iconSize.md,
              decorateIcon,
              skinInk ??
                iconColor ??
                (isGrouped ? theme.colors.text.secondary : theme.colors.accent.primary)
            )
          : null)}
      <View className="min-w-0 flex-1">
        {overline ? (
          <Text className="text-xs font-medium text-text-secondary">{overline}</Text>
        ) : null}
        <Text
          className="text-base font-medium text-text-primary"
          style={
            plated && variant === 'card'
              ? [displayFont, titleColor ? { color: titleColor } : undefined]
              : titleColor
                ? { color: titleColor }
                : undefined
          }
          numberOfLines={2}
        >
          {title}
        </Text>
        {subtitle ? <Text className="text-xs text-text-secondary">{subtitle}</Text> : null}
      </View>
      {value ? (
        <Text className="shrink-0 text-sm text-text-secondary" numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      {trailing === undefined ? defaultTrailing : trailing}
    </>
  );

  return boxed ? (
    <SkinPressable {...(rowProps as ComponentProps<typeof SkinPressable>)} tone={tone}>
      {content}
    </SkinPressable>
  ) : (
    <Pressable {...rowProps}>{content}</Pressable>
  );
}
