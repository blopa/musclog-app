import { Check, CheckCircle2, ChevronRight, Circle } from 'lucide-react-native';
import { type ComponentProps, type ComponentType, type ReactNode, useContext } from 'react';
import { Pressable, Text, View } from 'react-native';

import { PlatedOptionIndicator } from '@/components/skin/PlatedOptionRow';
import { SkinPressable, useSkinInk } from '@/components/skin/SkinBox';
import { Sticker } from '@/components/skin/Sticker';
import { ChevronIndicator } from '@/components/theme/ChevronIndicator';
import { ListGroupContext } from '@/components/theme/ListGroup';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useIsCramped } from '@/hooks/useIsCramped';
import { usePressRipple } from '@/hooks/usePressRipple';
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
  const choiceTone: ToneName = props.selected ? 'yellow' : 'dark';
  const isGroupedChoice = props.variant === 'grouped' && props.selected !== undefined;
  const stickerTone = isGroupedChoice ? choiceTone : (props.stickerTone ?? 'primary');
  const decorate = (renderIcon: (color: string) => ReactNode, color: string) =>
    cramped ? (
      renderIcon(color)
    ) : (
      <Sticker tone={stickerTone} tilt={props.stickerTilt ?? 0}>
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
  const ripple = usePressRipple();
  const isChoice = selected !== undefined;
  const isGrouped = variant === 'grouped';
  const { flush } = useContext(ListGroupContext);
  const boxed = plated && !isGrouped;
  const picked = isGrouped && selected === true;
  const tone: SkinBoxTone = plated && selected ? 'primary' : 'neutral';
  const pickedFill =
    picked && plated && isPlated(theme.skin) ? theme.skin.tones.primary.fill : null;
  const skinInk = useSkinInk(tone);
  const accent = skinInk ?? theme.colors.accent.primary;
  const faint = skinInk ?? theme.colors.text.tertiary;
  let surface = 'rounded-control bg-bg-tint';
  if (variant === 'card') {
    surface = 'rounded-control border border-border-light bg-bg-card';
  } else if (isGrouped) {
    surface = picked && !plated ? 'bg-accent-primary/10' : '';
  }

  let choiceBorder = '';
  if (isChoice && !isGrouped) {
    choiceBorder = selected ? 'border-2 border-accent-primary' : 'border-2 border-transparent';
  }

  let defaultTrailing: ReactNode = (
    <ChevronIndicator compact icon={ChevronRight} size={theme.iconSize.sm} color={faint} />
  );
  if (picked) {
    defaultTrailing = plated ? (
      <PlatedOptionIndicator selected round />
    ) : (
      <View className="h-6 w-6 items-center justify-center rounded-full bg-accent-primary">
        <Check size={theme.iconSize.sm} color={theme.colors.text.onAccent} strokeWidth={3} />
      </View>
    );
  } else if (isChoice && isGrouped) {
    defaultTrailing = null;
  } else if (isChoice) {
    defaultTrailing = selected ? (
      <CheckCircle2 size={theme.iconSize.md} color={accent} />
    ) : (
      <Circle size={theme.iconSize.md} color={faint} />
    );
  }

  const titleInk = skinInk ?? titleColor;
  const titleStyle = titleInk ? { color: titleInk } : undefined;

  const rowProps: ComponentProps<typeof Pressable> = {
    accessibilityRole: isChoice ? 'radio' : 'button',
    accessibilityLabel,
    accessibilityHint: subtitle,
    accessibilityState: isChoice ? { selected, disabled } : { disabled },
    disabled,
    onPress,
    testID,
    ...ripple,
    style: pickedFill ? { backgroundColor: pickedFill } : undefined,
    className: `flex-row items-center gap-3 py-3 ${
      flush && isGrouped ? 'min-h-14 px-6 active:bg-ink/5' : 'px-4 active:opacity-80'
    } ${isGrouped && !flush ? 'min-h-[52px]' : 'min-h-14'} ${surface} ${choiceBorder}${
      !boxed && !isGrouped ? ' overflow-hidden' : ''
    }`,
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
                (isGrouped && !picked ? theme.colors.text.secondary : theme.colors.accent.primary)
            )
          : null)}
      <View className="min-w-0 flex-1">
        {overline ? (
          <Text className="text-xs font-medium text-text-secondary">{overline}</Text>
        ) : null}
        <Text
          className={`text-base text-text-primary ${picked ? 'font-semibold' : 'font-medium'}`}
          style={plated && variant === 'card' ? [displayFont, titleStyle] : titleStyle}
          numberOfLines={2}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            className="text-xs text-text-secondary"
            style={skinInk ? { color: skinInk } : undefined}
          >
            {subtitle}
          </Text>
        ) : null}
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
