import { LinearGradient } from 'expo-linear-gradient';
import { addOpacityToHex } from 'platework/theme/color';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewStyle,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/hooks/useTheme';
import { type Theme } from '@/theme';

export const SMALL_SCREEN_HEIGHT = 700;

export type SmartCameraFrameVariant = 'barcode' | 'portrait';

const SCAN_LINE_GLOW_HEIGHT = 56;
const SCAN_LINE_GLOW_FRAME_SHARE = 0.4;
const SCAN_LINE_SWEEP_MS = 1800;

const getFrameSizeStyle = (
  variant: SmartCameraFrameVariant,
  isSmallScreen: boolean,
  screenHeight: number,
  theme: Theme
): ViewStyle => {
  if (variant === 'barcode') {
    return { height: screenHeight * (isSmallScreen ? 0.15 : 0.2) };
  }

  return {
    aspectRatio: theme.aspectRatio.portrait,
    maxHeight: screenHeight * (isSmallScreen ? 0.5 : 0.55),
  };
};

const BARCODE_GLYPH_BARS = [
  3, 1, 2, 1, 1, 4, 1, 2, 3, 1, 1, 2, 4, 1, 2, 1, 3, 1, 1, 2, 1, 4, 2, 1, 3, 1, 2, 2, 1, 1, 3, 1, 2,
  4, 1, 1, 2, 3, 1, 2,
];

function BarcodeGlyph() {
  const theme = useTheme();

  return (
    <View
      pointerEvents="none"
      className="absolute inset-0 flex-row items-stretch justify-center gap-[2px] px-4 py-10"
      style={{ opacity: theme.colors.opacity.subtle }}
    >
      {BARCODE_GLYPH_BARS.map((barWidth, index) => (
        <View
          key={index}
          style={{
            backgroundColor: theme.colors.text.alwaysWhite,
            flexGrow: barWidth,
            flexShrink: 1,
          }}
        />
      ))}
    </View>
  );
}

type FrameScrimProps = {
  overscan: number;
};

function FrameScrim({ overscan }: FrameScrimProps) {
  const theme = useTheme();
  const scrimStyle: ViewStyle = {
    backgroundColor: theme.colors.background.scrim40,
    position: 'absolute',
  };

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View
        style={[
          scrimStyle,
          { bottom: '100%', height: overscan, left: -overscan, right: -overscan },
        ]}
      />
      <View
        style={[scrimStyle, { height: overscan, left: -overscan, right: -overscan, top: '100%' }]}
      />
      <View style={[scrimStyle, { bottom: 0, right: '100%', top: 0, width: overscan }]} />
      <View style={[scrimStyle, { bottom: 0, left: '100%', top: 0, width: overscan }]} />
    </View>
  );
}

type ScanLineProps = {
  frameHeight: number;
  active: boolean;
};

function ScanLine({ active, frameHeight }: ScanLineProps) {
  const theme = useTheme();
  const progress = useSharedValue(0);
  // Reanimated would jump a repeating sweep to its end under reduced motion, parking the glow
  // band at the bottom of the frame like a rendering fault, so the line is not drawn at all.
  const reduceMotion = useReducedMotion();
  const isRunning = active && frameHeight > 0 && !reduceMotion;
  const glowHeight = Math.min(SCAN_LINE_GLOW_HEIGHT, frameHeight * SCAN_LINE_GLOW_FRAME_SHARE);

  useEffect(() => {
    if (!isRunning) {
      return;
    }

    progress.value = 0;
    progress.value = withRepeat(
      withTiming(1, { duration: SCAN_LINE_SWEEP_MS, easing: Easing.inOut(Easing.quad) }),
      -1,
      true
    );

    return () => cancelAnimation(progress);
  }, [isRunning, progress]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: progress.value * frameHeight - glowHeight / 2 }],
  }));

  if (!isRunning) {
    return null;
  }

  const transparentAccent = addOpacityToHex(theme.colors.accent.primary, theme.colors.opacity.zero);

  return (
    <View pointerEvents="none" className="absolute inset-0 overflow-hidden rounded-card">
      <Animated.View
        style={[
          {
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: glowHeight,
          },
          animatedStyle,
        ]}
      >
        <LinearGradient
          colors={[transparentAccent, theme.colors.accent.primary40, transparentAccent]}
          style={StyleSheet.absoluteFill}
        />
        <View
          className="absolute left-0 right-0"
          style={{
            top: glowHeight / 2,
            height: theme.borderWidth.thin,
            backgroundColor: theme.colors.accent.primary,
          }}
        />
      </Animated.View>
    </View>
  );
}

type SmartCameraFrameProps = {
  variant: SmartCameraFrameVariant;
  isCapturing?: boolean;
};

export function SmartCameraFrame({ isCapturing = false, variant }: SmartCameraFrameProps) {
  const theme = useTheme();
  const { height: screenHeight, width: screenWidth } = useWindowDimensions();
  const [frameHeight, setFrameHeight] = useState(0);
  const isBarcodeScan = variant === 'barcode';
  const isSmallScreen = screenHeight < SMALL_SCREEN_HEIGHT;
  const scrimOverscan = Math.max(screenHeight, screenWidth);

  return (
    <View
      className="relative w-full rounded-card"
      onLayout={(event) => setFrameHeight(event.nativeEvent.layout.height)}
      style={{
        ...getFrameSizeStyle(variant, isSmallScreen, screenHeight, theme),
        flexShrink: 1,
        minHeight: 0,
        borderWidth: theme.borderWidth.thin,
        borderColor: theme.colors.overlay.alwaysWhite20,
        overflow: 'visible',
      }}
    >
      <FrameScrim overscan={scrimOverscan} />

      {isBarcodeScan ? <BarcodeGlyph /> : null}

      <View
        className="absolute -left-1 -top-1 h-8 w-8 rounded-tl-control border-l-2 border-t-2"
        style={{ borderColor: theme.colors.accent.primary }}
      />
      <View
        className="absolute -right-1 -top-1 h-8 w-8 rounded-tr-control border-r-2 border-t-2"
        style={{ borderColor: theme.colors.accent.primary }}
      />
      <View
        className="absolute -bottom-1 -left-1 h-8 w-8 rounded-bl-control border-b-2 border-l-2"
        style={{ borderColor: theme.colors.accent.primary }}
      />
      <View
        className="absolute -bottom-1 -right-1 h-8 w-8 rounded-br-control border-b-2 border-r-2"
        style={{ borderColor: theme.colors.accent.primary }}
      />

      {isBarcodeScan ? <ScanLine active={!isCapturing} frameHeight={frameHeight} /> : null}

      {isCapturing ? (
        <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
          <ActivityIndicator
            size="large"
            color={theme.colors.text.alwaysWhite}
            style={{ transform: [{ scale: 1.6 }] }}
          />
        </View>
      ) : null}
    </View>
  );
}

export function SmartCameraFrameOverlay(props: SmartCameraFrameProps) {
  return (
    <View pointerEvents="none" className="absolute inset-0 items-center justify-center px-6">
      <SmartCameraFrame {...props} />
    </View>
  );
}
