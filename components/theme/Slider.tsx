import SliderComponent from '@react-native-community/slider';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

type SliderProps = {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  trackColor?: string;
  thumbColor?: string;
  useGradient?: boolean;
  gradientColors?: readonly [string, string, ...string[]];
  variant?: 'gradient' | 'solid';
  solidColor?: string;
  step?: number;
};

export function Slider({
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
}: SliderProps) {
  const theme = useTheme();
  const [containerWidth, setContainerWidth] = useState(0);

  const handleValueChange = (val: number) => {
    if (val !== value) {
      onChange(val);
    }
  };

  const tones = isPlated(theme.skin) ? theme.skin.tones : null;
  const solidFill = solidColor || (tones ? tones.primary.fill : theme.colors.accent.primary);
  const solidTrack = trackColor || (tones ? tones.dark.fill : theme.colors.background.ink10);
  const solidThumb = thumbColor || (tones ? tones.paper.fill : theme.colors.background.alwaysWhite);
  const thumbRadius = theme.spacing.padding.md;
  const progress = (value - min) / (max - min);
  const effectiveTrackWidth = Math.max(0, containerWidth - thumbRadius * 2);
  const fillWidth = thumbRadius + effectiveTrackWidth * progress;

  return (
    <View
      className="h-10 w-full justify-center"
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

      {tones && variant === 'solid' ? (
        <View
          pointerEvents="none"
          className="absolute left-0 right-0 rounded-full"
          style={{
            top: theme.size['10'] / 2 - 8,
            height: 16,
            borderWidth: theme.skin.outline.regular,
            borderColor: theme.skin.outlineColor,
          }}
        />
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
