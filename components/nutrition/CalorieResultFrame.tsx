import MaterialIcons from '@react-native-vector-icons/material-icons/static';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { Sticker } from 'platework/src/skin/Sticker';
import { isPlated } from 'platework/src/theme/skin';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

export function CalorieResultFrame({
  children,
}: {
  children: ReactNode | ((ink: string) => ReactNode);
}) {
  const theme = useTheme();
  const ink = isPlated(theme.skin) ? theme.skin.tones.primary.ink : theme.colors.text.onAccent;
  const content = typeof children === 'function' ? children(ink) : children;

  if (isPlated(theme.skin)) {
    return (
      <SkinSurface
        tone="primary"
        plate="lg"
        plateTone="pink"
        outline="strong"
        outlineColor={theme.skin.tones.dark.outline}
        tier="slab"
        seed="calorie-result"
        radius={theme.borderRadius.card}
        style={{ marginBottom: theme.spacing.margin.lg, width: '100%' }}
        faceStyle={{ padding: theme.spacing.padding['2xl'] }}
        testID="calorie-result-card"
        decor={[{ shape: 'squiggle', tone: 'cyan', anchor: 'bottomRight', x: 16, y: 12, size: 48 }]}
      >
        <View className="absolute -top-4 right-3">
          <Sticker tone="yellow" size={52} tilt={8}>
            {(stickerInk) => (
              <MaterialIcons name="bolt" size={theme.iconSize.xl} color={stickerInk} />
            )}
          </Sticker>
        </View>
        {content}
      </SkinSurface>
    );
  }

  return (
    <View
      className="relative w-full overflow-hidden"
      style={{
        borderRadius: theme.borderRadius['3xl'],
        padding: theme.spacing.padding['2xl'],
        marginBottom: theme.spacing.margin.lg,
      }}
      testID="calorie-result-card"
    >
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: theme.colors.accent.primary,
        }}
      />
      <View className="absolute right-0 top-0 p-4">
        <MaterialIcons
          name="bolt"
          size={96}
          color={theme.colors.text.onAccent}
          style={{ opacity: 0.2 }}
        />
      </View>
      <View className="relative z-10">{content}</View>
    </View>
  );
}
