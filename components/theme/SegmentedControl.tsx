import type { ReactNode } from 'react';
import { Platform, Pressable, type PressableProps, Text, type TextStyle, View } from 'react-native';

import { SkinSurface } from '@/components/skin/SkinSurface';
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

type SegmentOptionProps = PressableProps & {
  option: Option;
  isSelected: boolean;
  onValueChange: (value: string) => void;
};

const PILL_TRACK_PADDING = 8;
const PILL_OPTION_GAP = 4;
const PILL_OPTION_PADDING = 24;
const PILL_ICON_ROOM = 22;

function usePillFit(options: Option[], fullWidth: boolean, plateRoom: number) {
  const theme = useTheme();
  const { width: trackWidth, fontScale, onLayout } = useMeasuredWidth();
  const iconRoom = options.some((option) => Boolean(option.icon)) ? PILL_ICON_ROOM : 0;
  const sharesEvenly = labelsFitEvenly(
    options.map((option) => option.label),
    trackWidth === null ? null : trackWidth - PILL_TRACK_PADDING,
    {
      fontSize: theme.typography.fontSize.sm,
      chrome: PILL_OPTION_PADDING + plateRoom + iconRoom,
      gap: PILL_OPTION_GAP,
      fontScale,
    }
  );
  let fitClass = '';
  if (fullWidth) {
    fitClass = sharesEvenly ? 'flex-1 justify-center' : 'flex-auto justify-center';
  }

  return { fitClass, onLayout };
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

export function SegmentedControl(props: TestSegmentedControlProps) {
  const theme = useTheme();

  if (isPlated(theme.skin)) {
    return <PlatedSegmentedControl {...props} />;
  }

  return <FlatSegmentedControl {...props} />;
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

function FlatSegmentedControl({
  options,
  value,
  onValueChange,
  variant = 'elevated',
  fullWidth = false,
}: TestSegmentedControlProps) {
  const theme = useTheme();
  const ripple = usePressRipple();
  const { fitClass, onLayout: onTrackLayout } = usePillFit(options, fullWidth, 0);
  const onKeyDown = useRadioGroupKeys(options, onValueChange);

  const containerBase = 'flex-row rounded-control';
  const segmentBorderRadius = theme.borderRadius.xs;

  const getContainerClass = (variant: SegmentedControlVariant): string => {
    switch (variant) {
      case 'elevated':
      case 'gradient':
        return `${containerBase} bg-bg-cardElevated`;
      case 'outline':
        return `${containerBase} bg-transparent border border-border-light`;
      case 'pill':
        return `flex-row flex-wrap gap-1 rounded-control bg-bg-tint p-1 ${fullWidth ? 'self-stretch' : 'self-start'}`;
      default:
        return `${containerBase} bg-bg-card`;
    }
  };

  const containerClass = getContainerClass(variant);
  const labelSize = variant === 'gradient' ? 'text-xs' : 'text-sm';

  if (variant === 'pill') {
    // Android pads the glyph box asymmetrically, which sat the label below the icon.
    const pillLabelStyle: TextStyle = { includeFontPadding: false, textAlignVertical: 'center' };

    return (
      <View
        className={containerClass}
        accessibilityRole="radiogroup"
        onLayout={onTrackLayout}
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
              hitSlop={{ top: 4, bottom: 4 }}
              className={`min-h-9 min-w-0 flex-row items-center gap-1.5 overflow-hidden rounded-inner px-3 py-2 active:opacity-70 ${fitClass} ${isSelected ? 'bg-accent-primary' : ''}`}
            >
              <SegmentContent
                option={option}
                isSelected={isSelected}
                color={isSelected ? theme.colors.text.onAccent : theme.colors.text.secondary}
                labelClassName={`min-w-0 shrink text-center text-sm font-medium leading-5 ${isSelected ? 'text-text-on-accent' : 'text-text-secondary'}`}
                labelStyle={pillLabelStyle}
              />
            </SegmentOption>
          );
        })}
      </View>
    );
  }

  return (
    <View
      className={containerClass}
      accessibilityRole="radiogroup"
      {...{ onKeyDown }}
      style={{
        flexWrap: 'wrap',
        minHeight: theme.size['12'],
        padding: theme.spacing.padding.xs,
        gap: theme.spacing.gap.xs,
      }}
    >
      {options.map((option) => {
        const isSelected = value === option.value;
        const ink = isSelected ? theme.colors.text.onAccent : theme.colors.text.secondary;
        const labelClassName = `min-w-0 shrink text-center ${labelSize} ${isSelected ? 'font-semibold text-text-on-accent' : 'font-medium text-text-secondary'}`;

        return (
          <SegmentOption
            key={option.value}
            option={option}
            isSelected={isSelected}
            onValueChange={onValueChange}
            {...ripple}
            className="min-w-0 flex-auto justify-center self-stretch overflow-hidden active:opacity-70"
            hitSlop={{ top: 4, bottom: 4 }}
            style={{ borderRadius: segmentBorderRadius, minHeight: theme.size['10'] }}
          >
            {isSelected ? (
              <View
                style={{
                  flexGrow: 1,
                  paddingHorizontal: theme.spacing.padding.sm,
                  paddingVertical: theme.spacing.padding['1half'],
                  borderRadius: segmentBorderRadius,
                  backgroundColor: theme.colors.accent.primary,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <View className="min-w-0 flex-row items-center justify-center gap-1.5 self-stretch">
                  <SegmentContent
                    option={option}
                    isSelected={isSelected}
                    color={ink}
                    labelClassName={labelClassName}
                  />
                </View>
              </View>
            ) : (
              <View className="min-w-0 flex-row items-center justify-center gap-1.5 px-2 py-1.5">
                <SegmentContent
                  option={option}
                  isSelected={isSelected}
                  color={ink}
                  labelClassName={labelClassName}
                />
              </View>
            )}
            {option.badge ? <SegmentBadge badge={option.badge} /> : null}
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
  variant,
  fullWidth = false,
}: TestSegmentedControlProps) {
  const theme = useTheme();
  const skin = usePlatedSkin();
  const plateOffset = skin.plateOffset.sm;
  const isPill = variant === 'pill';
  const { fitClass, onLayout } = usePillFit(options, fullWidth, plateOffset);
  const onKeyDown = useRadioGroupKeys(options, onValueChange);
  const optionClass = isPill
    ? `min-w-0 justify-center ${fitClass}`
    : 'min-w-0 flex-auto justify-center self-stretch';
  let alignSelf: 'stretch' | 'flex-start' | undefined;
  if (isPill) {
    alignSelf = fullWidth ? 'stretch' : 'flex-start';
  }

  const selectedInk = skin.tones.primary.ink;

  return (
    <View
      accessibilityRole="radiogroup"
      onLayout={onLayout}
      style={{ alignSelf }}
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
            optionClass={optionClass}
            minHeight={theme.size[isPill ? '8' : '10']}
            plateOffset={plateOffset}
            selectedInk={selectedInk}
            secondaryInk={theme.colors.text.secondary}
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
  optionClass,
  minHeight,
  plateOffset,
  selectedInk,
  secondaryInk,
}: {
  option: Option;
  isSelected: boolean;
  onValueChange: (value: string) => void;
  optionClass: string;
  minHeight: number;
  plateOffset: number;
  selectedInk: string;
  secondaryInk: string;
}) {
  const theme = useTheme();
  const press = usePressTravel();

  return (
    <SegmentOption
      option={option}
      isSelected={isSelected}
      onValueChange={onValueChange}
      className={isSelected ? optionClass : `${optionClass} active:opacity-70`}
      hitSlop={{ top: 4, bottom: 4 }}
      onPressIn={isSelected ? press.onPressIn : undefined}
      onPressOut={isSelected ? press.onPressOut : undefined}
      style={{
        borderRadius: theme.borderRadius.inner,
        minHeight,
        ...(isSelected ? null : { paddingRight: plateOffset, paddingBottom: plateOffset }),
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
          <View className="min-w-0 flex-row items-center justify-center gap-1.5">
            <SegmentContent
              option={option}
              isSelected={isSelected}
              color={selectedInk}
              labelClassName="min-w-0 shrink text-center text-sm font-semibold"
              labelStyle={{ color: selectedInk }}
            />
          </View>
        </SkinSurface>
      ) : (
        <View className="min-w-0 flex-row items-center justify-center gap-1.5 px-2 py-1.5">
          <SegmentContent
            option={option}
            isSelected={isSelected}
            color={secondaryInk}
            labelClassName="min-w-0 shrink text-center text-sm font-medium text-text-secondary"
          />
        </View>
      )}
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
