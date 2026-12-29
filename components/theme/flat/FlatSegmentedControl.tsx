import {
  PILL_LABEL_STYLE,
  PILL_OPTION_PADDING,
  segmentClass,
  SegmentContent,
  type SegmentedControlProps,
  type SegmentedControlVariant,
  segmentLabelClass,
  SegmentOption,
  usePillFit,
  useRadioGroupKeys,
} from 'platework/src/components/SegmentedControl';
import { usePressRipple } from 'platework/src/hooks/usePressRipple';
import { useTheme } from 'platework/src/hooks/useTheme';
import { View } from 'react-native';

function trackClass(variant: SegmentedControlVariant, fullWidth: boolean): string {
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

export function FlatSegmentedControl({
  options,
  value,
  onValueChange,
  variant = 'elevated',
  fullWidth = false,
  className,
  style,
}: SegmentedControlProps) {
  const theme = useTheme();
  const ripple = usePressRipple();
  const isPill = variant === 'pill';
  const { fitClass, onLayout } = usePillFit(options, isPill && fullWidth, {
    optionPadding: PILL_OPTION_PADDING,
    trackOutline: 0,
  });
  const onKeyDown = useRadioGroupKeys(options, onValueChange);
  const radius = isPill ? theme.borderRadius.inner : theme.borderRadius.xs;
  const trackStyle = isPill
    ? undefined
    : {
        flexWrap: 'wrap' as const,
        minHeight: theme.size['12'],
        padding: theme.spacing.padding.xs,
        gap: theme.spacing.gap.xs,
      };

  return (
    <View
      className={`${trackClass(variant, fullWidth)}${className ? ` ${className}` : ''}`}
      accessibilityRole="radiogroup"
      onLayout={onLayout}
      style={[trackStyle, style]}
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
