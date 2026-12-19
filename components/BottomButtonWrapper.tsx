import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { ReactNode } from 'react';
import { Platform, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { addOpacityToHex } from '@/theme';

type BottomButtonWrapperProps = {
  children: ReactNode;
  effect?: 'gradient' | 'blur';
  onHeightChange?: (height: number) => void;
  topAccessory?: ReactNode;
  topAccessoryOverlap?: number;
  topAccessoryHeight?: number;
};

export function BottomButtonWrapper({
  effect = 'gradient',
  children,
  onHeightChange,
  topAccessory,
  topAccessoryOverlap = 0,
  topAccessoryHeight = 0,
}: BottomButtonWrapperProps) {
  const theme = useTheme();

  const renderContent = () => (
    <View
      className="px-6 pb-6 pt-6"
      style={{
        paddingBottom: Platform.OS === 'web' ? theme.spacing.padding.lg : 0,
      }}
    >
      {children}
    </View>
  );

  const wrapperStyle = {
    paddingBottom: theme.spacing.padding.zero,
    paddingHorizontal: theme.spacing.padding.zero,
    backgroundColor: 'transparent',
  };

  return (
    <View
      className="absolute bottom-0 left-0 right-0"
      pointerEvents="box-none"
      style={wrapperStyle}
    >
      <View
        pointerEvents="none"
        style={{ height: Math.max(0, topAccessoryHeight - topAccessoryOverlap) }}
      />
      <View
        onLayout={
          onHeightChange ? (event) => onHeightChange(event.nativeEvent.layout.height) : undefined
        }
      >
        {effect === 'blur' ? (
          <BlurView intensity={60} tint="dark" className="w-full">
            {renderContent()}
          </BlurView>
        ) : (
          <LinearGradient
            colors={[
              theme.colors.background.primary,
              addOpacityToHex(theme.colors.background.primary, theme.colors.opacity.full),
              addOpacityToHex(theme.colors.background.primary, theme.colors.opacity.full),
              addOpacityToHex(theme.colors.background.primary, theme.colors.opacity.subtle),
            ]}
            start={{ x: 0.5, y: 1 }}
            end={{ x: 0.5, y: 0 }}
          >
            {renderContent()}
          </LinearGradient>
        )}
      </View>
      {topAccessory ? (
        <View
          pointerEvents="box-none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 0,
            height: topAccessoryHeight,
          }}
        >
          {topAccessory}
        </View>
      ) : null}
    </View>
  );
}
