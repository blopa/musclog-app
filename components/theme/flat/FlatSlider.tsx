import SliderComponent from '@react-native-community/slider';
import { LinearGradient } from 'expo-linear-gradient';
import type { SliderProps } from 'platework/src/components/Slider';
import { useTheme } from 'platework/src/hooks/useTheme';
import { useState } from 'react';
import { View } from 'react-native';

export function FlatSlider({
  value,
  min,
  max,
  onChange,
  trackColor,
  thumbColor,
  useGradient = true,
  gradientColors,
  variant = 'solid',
  solidColor,
  step = 1,
  className,
  style,
}: SliderProps) {
  const theme = useTheme();
  const [containerWidth, setContainerWidth] = useState(0);

  const handleValueChange = (val: number) => {
    if (val !== value) {
      onChange(val);
    }
  };

  const solidFill = solidColor || theme.colors.accent.primary;
  const solidTrack = trackColor || theme.colors.background.ink10;
  const solidThumb = thumbColor || theme.colors.background.alwaysWhite;
  const thumbRadius = theme.spacing.padding.md;
  const progress = (value - min) / (max - min);
  const effectiveTrackWidth = Math.max(0, containerWidth - thumbRadius * 2);
  const fillWidth = thumbRadius + effectiveTrackWidth * progress;

  return (
    <View
      className={
        className ? `h-10 w-full justify-center ${className}` : 'h-10 w-full justify-center'
      }
      style={style}
      onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}
    >
      {variant === 'gradient' ? (
        <View
          className="absolute left-0.5 right-0.5 h-1.5 rounded-full"
          style={{ backgroundColor: trackColor || theme.colors.background.ink10 }}
        />
      ) : null}

      {variant === 'gradient' && useGradient && containerWidth > 0 ? (
        <View
          className="absolute left-0.5 h-1.5 overflow-hidden rounded-full"
          style={{ width: fillWidth }}
        >
          <LinearGradient
            colors={gradientColors || theme.colors.gradients.progress}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{ width: containerWidth, height: '100%' }}
          />
        </View>
      ) : null}

      <SliderComponent
        style={{
          width: '100%',
          height: theme.size['10'],
          zIndex: variant === 'gradient' ? theme.zIndex.aboveBase : theme.zIndex.base,
        }}
        value={value}
        minimumValue={min}
        maximumValue={max}
        onValueChange={handleValueChange}
        minimumTrackTintColor={variant === 'solid' ? solidFill : 'transparent'}
        maximumTrackTintColor={variant === 'solid' ? solidTrack : 'transparent'}
        thumbTintColor={solidThumb}
        step={step}
      />
    </View>
  );
}
