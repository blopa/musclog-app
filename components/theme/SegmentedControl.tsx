import type { ReactNode } from 'react';
import {
  Platform,
  Pressable,
  type PressableProps,
  Text,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native';

import { plateReserveStyle, SkinSurface } from '@/components/skin/SkinSurface';
import { usePressTravel } from '@/components/skin/usePressTravel';
import { useMeasuredWidth } from '@/hooks/useMeasuredWidth';
import { usePressRipple } from '@/hooks/usePressRipple';
import { useTheme } from '@/hooks/useTheme';
import { selectionHaptic } from '@/utils/feedbackHaptics';
import { labelsFitEvenly } from '@/utils/fitText';
import { isPlated } from '@/utils/skin';

type Option = {
  label: string;
  value: string;
  icon?: ReactNode | ((selected: boolean, color: string) => ReactNode);
  badge?: number;
};

type SegmentedControlVariant = 'elevated' | 'outline' | 'gradient' | 'pill';

type TestSegmentedControlProps = {
  options: Option[];
  value: string;
  onValueChange: (value: string) => void;
  variant?: SegmentedControlVariant;
  fullWidth?: boolean;
};

type SegmentOptionProps = PressableProps & {
  option: Option;
  isSelected: boolean;
  onValueChange: (value: string) => void;
};

const PILL_TRACK_PADDING = 8;
const PILL_OPTION_GAP = 4;
const PILL_OPTION_PADDING = 24;
const PLATED_OPTION_PADDING = 16;
const PILL_ICON_ROOM = 22;

function usePillFit(options: Option[], enabled: boolean) {
  const theme = useTheme();
  const { width: trackWidth, fontScale, onLayout } = useMeasuredWidth();

  if (!enabled) {
    return { fitClass: '', onLayout: undefined };
  }

  const plated = isPlated(theme.skin);
  const trackOutline = plated ? 2 * theme.skin.outline.regular : 0;
  const optionPadding = plated
    ? PLATED_OPTION_PADDING + 2 * theme.skin.outline.regular + theme.skin.plateOffset.sm
    : PILL_OPTION_PADDING;
  const iconRoom = options.some((option) => Boolean(option.icon)) ? PILL_ICON_ROOM : 0;
  const sharesEvenly = labelsFitEvenly(
    options.map((option) => option.label),
    trackWidth === null ? null : trackWidth - PILL_TRACK_PADDING - trackOutline,
    {
      fontSize: theme.typography.fontSize.sm,
      chrome: optionPadding + iconRoom,
      gap: PILL_OPTION_GAP,
      fontScale,
    }
  );

  return {
    fitClass: sharesEvenly ? 'flex-1 justify-center' : 'flex-auto justify-center',
    onLayout,
  };
}

const ARROW_STEPS: Record<string, number> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
};

type RadioKeyEvent = {
  key: string;
  target: unknown;
  currentTarget: unknown;
  preventDefault: () => void;
};

function useRadioGroupKeys(options: Option[], onValueChange: (value: string) => void) {
  if (Platform.OS !== 'web') {
    return undefined;
  }

  return (rawEvent: unknown) => {
    const event = rawEvent as RadioKeyEvent;
    const group = event.currentTarget as HTMLElement | null;
    const target = event.target as HTMLElement | null;
    const radios = group?.querySelectorAll?.('[role="radio"]');
    if (!radios || !target) {
      return;
    }

    const list = Array.from(radios) as HTMLElement[];
    const current = list.findIndex((radio) => radio === target || radio.contains(target));
    if (current < 0) {
      return;
    }

    if (event.key === ' ' || event.key === 'Spacebar') {
      event.preventDefault();
      onValueChange(options[current].value);

      return;
    }

    const step = ARROW_STEPS[event.key];
    if (!step) {
      return;
    }

    event.preventDefault();
    const next = (current + step + options.length) % options.length;
    onValueChange(options[next].value);
    list[next]?.focus();
  };
}

type SegmentAppearance = {
  trackClassName: string;
  trackStyle?: ViewStyle;
  optionClass: string;
  optionMinHeight: number;
  optionRadius: number;
  selectedInk: string;
  idleInk: string;
  labelSize: 'text-xs' | 'text-sm';
  labelStyle?: TextStyle;
};

function flatTrackClass(variant: SegmentedControlVariant, fullWidth: boolean): string {
  switch (variant) {
    case 'elevated':
    case 'gradient':
      return 'flex-row rounded-control bg-bg-cardElevated';
    case 'outline':
      return 'flex-row rounded-control bg-transparent border border-border-light';
    case 'pill':
      return `flex-row flex-wrap gap-1 rounded-control bg-bg-tint p-1 ${
        fullWidth ? 'self-stretch' : 'self-start'
      }`;
  }
}

export function SegmentedControl({
  options,
  value,
  onValueChange,
  variant = 'elevated',
  fullWidth = false,
}: TestSegmentedControlProps) {
  const theme = useTheme();
  const ripple = usePressRipple();
  const plated = isPlated(theme.skin);
  const isPill = variant === 'pill';
  const { fitClass, onLayout } = usePillFit(options, isPill && fullWidth);
  const onKeyDown = useRadioGroupKeys(options, onValueChange);

  const appearance: SegmentAppearance = {
    trackClassName: plated ? '' : flatTrackClass(variant, fullWidth),
    trackStyle:
      !plated && !isPill
        ? {
            flexWrap: 'wrap',
            minHeight: theme.size['12'],
            padding: theme.spacing.padding.xs,
            gap: theme.spacing.gap.xs,
          }
        : undefined,
    optionClass: isPill
      ? `min-w-0 justify-center ${fitClass}`
      : 'min-w-0 flex-auto justify-center self-stretch',
    optionMinHeight: isPill ? (plated ? theme.size['8'] : 36) : theme.size['10'],
    optionRadius: plated || isPill ? theme.borderRadius.inner : theme.borderRadius.xs,
    selectedInk: isPlated(theme.skin) ? theme.skin.tones.primary.ink : theme.colors.text.onAccent,
    idleInk: theme.colors.text.secondary,
    labelSize: variant === 'gradient' ? 'text-xs' : 'text-sm',
    // Android pads the glyph box asymmetrically, which sat the label below the icon.
    labelStyle:
      isPill && !plated ? { includeFontPadding: false, textAlignVertical: 'center' } : undefined,
  };

  const items = options.map((option) => (
    <SegmentItem
      key={option.value}
      option={option}
      isSelected={value === option.value}
      onValueChange={onValueChange}
      plated={plated}
      isPill={isPill}
      appearance={appearance}
      ripple={ripple}
    />
  ));

  if (plated) {
    let alignSelf: 'stretch' | 'flex-start' | undefined;
    if (isPill) {
      alignSelf = fullWidth ? 'stretch' : 'flex-start';
    }

    return (
      <View
        accessibilityRole="radiogroup"
        onLayout={onLayout}
        style={alignSelf ? { alignSelf } : undefined}
        {...{ onKeyDown }}
      >
        <SkinSurface
          tone="dark"
          plate="none"
          outline="regular"
          tier="rect"
          radius={theme.borderRadius.control}
          faceStyle={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            minHeight: isPill ? undefined : theme.size['12'],
            padding: theme.spacing.padding.xs,
            gap: theme.spacing.gap.xs,
          }}
        >
          {items}
        </SkinSurface>
      </View>
    );
  }

  return (
    <View
      className={appearance.trackClassName}
      accessibilityRole="radiogroup"
      onLayout={onLayout}
      style={appearance.trackStyle}
      {...{ onKeyDown }}
    >
      {items}
    </View>
  );
}

function SegmentOption({
  option,
  isSelected,
  onValueChange,
  children,
  ...pressable
}: SegmentOptionProps) {
  return (
    <Pressable
      {...pressable}
      accessibilityRole="radio"
      accessibilityLabel={option.label}
      accessibilityState={{ selected: isSelected, checked: isSelected }}
      aria-checked={isSelected}
      tabIndex={isSelected ? 0 : -1}
      onPress={() => {
        if (!isSelected) {
          selectionHaptic();
        }

        onValueChange(option.value);
      }}
    >
      {children}
    </Pressable>
  );
}

function SegmentBadge({ badge }: { badge: number }) {
  const theme = useTheme();

  return (
    <View
      className="absolute -right-1 -top-1 h-4 items-center justify-center rounded-full px-1"
      style={{
        backgroundColor: theme.colors.status.notificationBadge,
        minWidth: theme.size['4'],
      }}
    >
      <Text className="text-[10px] font-semibold leading-none text-text-on-accent">
        {badge > 9 ? '9+' : badge}
      </Text>
    </View>
  );
}

function SegmentItem({
  option,
  isSelected,
  onValueChange,
  plated,
  isPill,
  appearance,
  ripple,
}: {
  option: Option;
  isSelected: boolean;
  onValueChange: (value: string) => void;
  plated: boolean;
  isPill: boolean;
  appearance: SegmentAppearance;
  ripple: ReturnType<typeof usePressRipple>;
}) {
  const theme = useTheme();
  const press = usePressTravel();
  const ink = isSelected ? appearance.selectedInk : appearance.idleInk;
  const labelStateClass = isSelected
    ? 'font-semibold text-text-on-accent'
    : 'font-medium text-text-secondary';
  const labelClassName = `min-w-0 shrink text-center ${appearance.labelSize} ${labelStateClass}${
    isPill && !plated ? ' leading-5' : ''
  }`;
  const labelStyle =
    plated && isSelected ? { ...appearance.labelStyle, color: ink } : appearance.labelStyle;

  const content = (
    <SegmentContent
      option={option}
      isSelected={isSelected}
      color={ink}
      labelClassName={labelClassName}
      labelStyle={labelStyle}
    />
  );

  let surface: ReactNode;
  if (plated && isSelected) {
    surface = (
      <SkinSurface
        tone="primary"
        plate="sm"
        tier="rect"
        radius={appearance.optionRadius}
        press={press.progress}
        faceStyle={{
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: theme.spacing.padding.sm,
          paddingVertical: theme.spacing.padding['1half'],
        }}
      >
        <View className="min-w-0 flex-row items-center justify-center gap-1.5">{content}</View>
      </SkinSurface>
    );
  } else if (plated) {
    surface = (
      <View className="min-w-0 flex-row items-center justify-center gap-1.5 px-2 py-1.5">
        {content}
      </View>
    );
  } else {
    surface = (
      <View
        className={`min-w-0 flex-1 flex-row items-center justify-center gap-1.5 overflow-hidden ${
          isPill ? 'min-h-9 rounded-inner px-3 py-2' : 'px-2 py-1.5'
        }`}
        style={{
          borderRadius: appearance.optionRadius,
          ...(isSelected ? { backgroundColor: theme.colors.accent.primary } : undefined),
        }}
      >
        {content}
      </View>
    );
  }

  const interactiveProps = plated
    ? {
        onPressIn: isSelected ? press.onPressIn : undefined,
        onPressOut: isSelected ? press.onPressOut : undefined,
      }
    : ripple;

  return (
    <SegmentOption
      option={option}
      isSelected={isSelected}
      onValueChange={onValueChange}
      {...interactiveProps}
      className={
        plated && isSelected
          ? appearance.optionClass
          : `${appearance.optionClass} active:opacity-70`
      }
      hitSlop={{ top: 4, bottom: 4 }}
      style={{
        borderRadius: appearance.optionRadius,
        minHeight: appearance.optionMinHeight,
        ...(plated && !isSelected ? plateReserveStyle(theme.skin, 'sm') : undefined),
      }}
    >
      {surface}
      {option.badge ? <SegmentBadge badge={option.badge} /> : null}
    </SegmentOption>
  );
}

function SegmentContent({
  option,
  isSelected,
  color,
  labelClassName,
  labelStyle,
}: {
  option: Option;
  isSelected: boolean;
  color: string;
  labelClassName: string;
  labelStyle?: TextStyle;
}) {
  return (
    <>
      {typeof option.icon === 'function' ? option.icon(isSelected, color) : option.icon}
      <Text style={labelStyle} className={labelClassName}>
        {option.label}
      </Text>
    </>
  );
}
