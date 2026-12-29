import { isPlated } from 'platework/src/theme/skin';
import { Image, Text, View } from 'react-native';

import { SmartCameraRoundButton } from '@/components/SmartCameraActions';
import { useTheme } from '@/hooks/useTheme';

type MealDraftButtonProps = {
  uri: string;
  count: number;
  accessibilityLabel: string;
  onPress: () => void;
};

export function MealDraftButton({ uri, count, accessibilityLabel, onPress }: MealDraftButtonProps) {
  const theme = useTheme();
  const plated = isPlated(theme.skin);

  return (
    <View>
      <SmartCameraRoundButton
        size="md"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        tone="dark"
      >
        {() => (
          <Image
            source={{ uri }}
            resizeMode="cover"
            style={{ width: 44, height: 44, borderRadius: plated ? theme.borderRadius.tag : 22 }}
          />
        )}
      </SmartCameraRoundButton>
      <View
        className="absolute -right-1 -top-1 h-5 min-w-5 items-center justify-center rounded-full px-1"
        style={{
          backgroundColor: theme.colors.accent.primary,
          borderColor: theme.skin.outlineColor,
          borderWidth: theme.skin.outline.regular,
        }}
      >
        <Text
          className="text-xs font-semibold tabular-nums"
          style={{ color: theme.colors.text.onAccent }}
        >
          {count}
        </Text>
      </View>
    </View>
  );
}
