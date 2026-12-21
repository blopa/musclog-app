import { Text } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

export function DisableEncryptionPhrase({ phrase }: { phrase: string }) {
  const theme = useTheme();

  return (
    <Text
      selectable
      style={{
        color: theme.colors.text.primary,
        fontSize: theme.typography.fontSize.base,
        fontWeight: theme.typography.fontWeight.bold,
      }}
    >
      {phrase}
    </Text>
  );
}
