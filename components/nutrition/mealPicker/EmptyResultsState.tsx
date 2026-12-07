import { Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

export function EmptyResultsState({ message }: { message: string }) {
  const theme = useTheme();

  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: theme.spacing.padding['4xl'],
      }}
    >
      <Text
        style={{
          fontSize: theme.typography.fontSize.sm,
          color: theme.colors.text.tertiary,
          textAlign: 'center',
        }}
      >
        {message}
      </Text>
    </View>
  );
}
