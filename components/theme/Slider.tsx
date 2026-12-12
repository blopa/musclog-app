import SliderComponent from '@react-native-community/slider';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { View } from 'react-native';

import { SkinSurface } from '@/components/skin/SkinSurface';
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

const PLATED_KNOB_WIDTH = 22;
const PLATED_KNOB_HEIGHT = 26;
const PLATED_TRACK_HEIGHT = 16;
// iOS drops touches on a view below 0.01 alpha, so the native slider cannot be fully transparent.
const TOUCH_LAYER_OPACITY = 0.02;

function PlatedSlider({
  value,
  min,
  max,
  onChange,
  useGradient = true,
  gradientColors,
  variant = 'solid',
  solidColor,
  step = 1,
}: SliderProps) {
  const theme = useTheme();
  const [containerWidth, setContainerWidth] = useState(0);
  const { skin } = theme;
  const fill = solidColor || (skin.tones?.primary.fill ?? theme.colors.accent.primary);
  const progress = max > min ? Math.min(1, Math.max(0, (value - min) / (max - min))) : 0;
  const knobOuterWidth = PLATED_KNOB_WIDTH + skin.plateOffset.sm;
  const percent = `${progress * 100}%` as const;

  return (
    <View
      className="h-10 w-full justify-center"
      onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}
    >
      <View
        pointerEvents="none"
        className="absolute left-0 right-0 overflow-hidden rounded-tag"
        style={{
          height: PLATED_TRACK_HEIGHT,
          borderWidth: skin.outline.regular,
          borderColor: skin.tones?.dark.outline ?? skin.outlineColor,
          backgroundColor: skin.tones?.dark.fill ?? theme.colors.background.card,
        }}
        testID="slider-track"
      >
        <View className="h-full overflow-hidden" style={{ width: percent }}>
          {variant === 'gradient' && useGradient && containerWidth > 0 ? (
            <LinearGradient
              colors={gradientColors || theme.colors.gradients.progress}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{ width: containerWidth, height: '100%' }}
            />
          ) : (
            <View className="h-full" style={{ backgroundColor: fill }} />
          )}
        </View>
      </View>

      <View
        pointerEvents="none"
        className="absolute"
        style={{ left: percent, marginLeft: -progress * knobOuterWidth }}
        testID="slider-knob"
      >
        <SkinSurface
          tone="yellow"
          plate="sm"
          outline="regular"
          tier="rect"
          radius={theme.borderRadius.tag}
          faceStyle={{ width: PLATED_KNOB_WIDTH, height: PLATED_KNOB_HEIGHT }}
        />
      </View>

      <SliderComponent
        style={{ width: '100%', height: theme.size['10'], opacity: TOUCH_LAYER_OPACITY }}
        value={value}
        minimumValue={min}
        maximumValue={max}
        onValueChange={(next: number) => {
          if (next !== value) {
            onChange(next);
          }
        }}
        minimumTrackTintColor="transparent"
        maximumTrackTintColor="transparent"
        thumbTintColor="transparent"
        step={step}
      />
    </View>
  );
}

function FlatSlider({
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

  const solidFill = solidColor || theme.colors.accent.primary;
  const solidTrack = trackColor || theme.colors.background.ink10;
  const solidThumb = thumbColor || theme.colors.background.alwaysWhite;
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

export function Slider(props: SliderProps) {
  const theme = useTheme();

  return isPlated(theme.skin) ? <PlatedSlider {...props} /> : <FlatSlider {...props} />;
}
