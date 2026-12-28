import type { ReactNode } from 'react';
import { Platform, Pressable, type PressableProps, Text, type TextStyle, View } from 'react-native';

import { plateReserveStyle, SkinSurface } from '@/components/skin/SkinSurface';
import { usePressTravel } from '@/components/skin/usePressTravel';
import { useMeasuredWidth } from '@/hooks/useMeasuredWidth';
import { usePlatedSkin } from '@/hooks/usePlatedSkin';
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

type SegmentOptionProps = Omit<PressableProps, 'children'> & {
  children: ReactNode;
  option: Option;
  isSelected: boolean;
  onValueChange: (value: string) => void;
};

const PILL_TRACK_PADDING = 8;
const PILL_OPTION_GAP = 4;
const PILL_OPTION_PADDING = 24;
const PLATED_OPTION_PADDING = 16;
const PILL_ICON_ROOM = 22;
// Android pads the glyph box asymmetrically, which sat the label below the icon.
const PILL_LABEL_STYLE: TextStyle = { includeFontPadding: false, textAlignVertical: 'center' };

function usePillFit(
  options: Option[],
  enabled: boolean,
  { optionPadding, trackOutline }: { optionPadding: number; trackOutline: number }
) {
  const theme = useTheme();
  const { width: trackWidth, fontScale, onLayout } = useMeasuredWidth();

  if (!enabled) {
    return { fitClass: '', onLayout: undefined };
  }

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

function segmentClass(variant: SegmentedControlVariant, fitClass: string): string {
  return variant === 'pill'
    ? `min-w-0 justify-center ${fitClass}`
    : 'min-w-0 flex-auto justify-center self-stretch';
}

function segmentLabelClass(variant: SegmentedControlVariant, isSelected: boolean): string {
  const size = variant === 'gradient' ? 'text-xs' : 'text-sm';
  const state = isSelected
    ? 'font-semibold text-text-on-accent'
    : 'font-medium text-text-secondary';

  return `min-w-0 shrink text-center ${size} ${state}`;
}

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

export function SegmentedControl(props: TestSegmentedControlProps) {
  const { skin } = useTheme();

  return isPlated(skin) ? (
    <PlatedSegmentedControl {...props} />
  ) : (
    <FlatSegmentedControl {...props} />
  );
}

function FlatSegmentedControl({
  options,
  value,
  onValueChange,
  variant = 'elevated',
  fullWidth = false,
}: TestSegmentedControlProps) {
  const theme = useTheme();
  const ripple = usePressRipple();
  const isPill = variant === 'pill';
  const { fitClass, onLayout } = usePillFit(options, isPill && fullWidth, {
    optionPadding: PILL_OPTION_PADDING,
    trackOutline: 0,
  });
  const onKeyDown = useRadioGroupKeys(options, onValueChange);
  const radius = isPill ? theme.borderRadius.inner : theme.borderRadius.xs;

  return (
    <View
      className={flatTrackClass(variant, fullWidth)}
      accessibilityRole="radiogroup"
      onLayout={onLayout}
      style={
        isPill
          ? undefined
          : {
              flexWrap: 'wrap',
              minHeight: theme.size['12'],
              padding: theme.spacing.padding.xs,
              gap: theme.spacing.gap.xs,
            }
      }
      {...{ onKeyDown }}
    >
      {options.map((option) => {
        const isSelected = value === option.value;

        return (
          <SegmentOption
            key={option.value}
            option={option}
            isSelected={isSelected}
            onValueChange={onValueChange}
            {...ripple}
            className={`${segmentClass(variant, fitClass)} active:opacity-70`}
            style={{ borderRadius: radius, minHeight: isPill ? 36 : theme.size['10'] }}
          >
            <View
              className={`min-w-0 flex-1 flex-row items-center justify-center gap-1.5 overflow-hidden ${
                isPill ? 'min-h-9 rounded-inner px-3 py-2' : 'px-2 py-1.5'
              }`}
              style={{
                borderRadius: radius,
                ...(isSelected ? { backgroundColor: theme.colors.accent.primary } : undefined),
              }}
            >
              <SegmentContent
                option={option}
                isSelected={isSelected}
                color={isSelected ? theme.colors.text.onAccent : theme.colors.text.secondary}
                labelClassName={`${segmentLabelClass(variant, isSelected)}${isPill ? ' leading-5' : ''}`}
                labelStyle={isPill ? PILL_LABEL_STYLE : undefined}
              />
            </View>
          </SegmentOption>
        );
      })}
    </View>
  );
}

function PlatedSegmentedControl({
  options,
  value,
  onValueChange,
  variant = 'elevated',
  fullWidth = false,
}: TestSegmentedControlProps) {
  const theme = useTheme();
  const skin = usePlatedSkin();
  const isPill = variant === 'pill';
  const { fitClass, onLayout } = usePillFit(options, isPill && fullWidth, {
    optionPadding: PLATED_OPTION_PADDING + 2 * skin.outline.regular + skin.plateOffset.sm,
    trackOutline: 2 * skin.outline.regular,
  });
  const onKeyDown = useRadioGroupKeys(options, onValueChange);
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
        {options.map((option) => (
          <PlatedSegment
            key={option.value}
            option={option}
            isSelected={value === option.value}
            onValueChange={onValueChange}
            variant={variant}
            fitClass={fitClass}
          />
        ))}
      </SkinSurface>
    </View>
  );
}

function PlatedSegment({
  option,
  isSelected,
  onValueChange,
  variant,
  fitClass,
}: {
  option: Option;
  isSelected: boolean;
  onValueChange: (value: string) => void;
  variant: SegmentedControlVariant;
  fitClass: string;
}) {
  const theme = useTheme();
  const skin = usePlatedSkin();
  const press = usePressTravel();
  const selectedInk = skin.tones.primary.ink;
  const ink = isSelected ? selectedInk : theme.colors.text.secondary;
  const content = (
    <SegmentContent
      option={option}
      isSelected={isSelected}
      color={ink}
      labelClassName={segmentLabelClass(variant, isSelected)}
      labelStyle={isSelected ? { color: ink } : undefined}
    />
  );

  return (
    <SegmentOption
      option={option}
      isSelected={isSelected}
      onValueChange={onValueChange}
      onPressIn={isSelected ? press.onPressIn : undefined}
      onPressOut={isSelected ? press.onPressOut : undefined}
      className={`${segmentClass(variant, fitClass)} ${isSelected ? '' : 'active:opacity-70'}`}
      style={{
        borderRadius: theme.borderRadius.inner,
        minHeight: theme.size[variant === 'pill' ? '8' : '10'],
        ...(isSelected ? undefined : plateReserveStyle(skin, 'sm')),
      }}
    >
      {isSelected ? (
        <SkinSurface
          tone="primary"
          plate="sm"
          tier="rect"
          radius={theme.borderRadius.inner}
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
      ) : (
        <View className="min-w-0 flex-row items-center justify-center gap-1.5 px-2 py-1.5">
          {content}
        </View>
      )}
    </SegmentOption>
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
      hitSlop={{ top: 4, bottom: 4 }}
      onPress={() => {
        if (!isSelected) {
          selectionHaptic();
        }

        onValueChange(option.value);
      }}
    >
      {children}
      {option.badge ? <SegmentBadge badge={option.badge} /> : null}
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
