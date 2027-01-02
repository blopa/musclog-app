import { Pressable, Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

type TargetFieldHeaderProps = {
  label: string;
  required?: boolean;
  action: { label: string; onPress: () => void } | null;
};

export function TargetFieldHeader({ label, required = false, action }: TargetFieldHeaderProps) {
  const theme = useTheme();

  return (
    <View className="flex-row items-center justify-between gap-3">
      <Text className="shrink text-sm font-medium text-text-secondary">
        {label}
        {required ? <Text style={{ color: theme.colors.status.error }}> *</Text> : null}
      </Text>
      {action ? (
        <Pressable
          accessibilityRole="button"
          onPress={action.onPress}
          className="shrink active:opacity-70"
        >
          <Text
            className="text-right text-sm font-medium"
            style={{ color: theme.colors.text.tertiary }}
          >
            {action.label}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
