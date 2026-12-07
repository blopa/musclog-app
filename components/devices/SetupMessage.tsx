import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

type SetupMessageProps = {
  icon: LucideIcon;
  title: string;
  body?: string;
  children?: ReactNode;
};

export function SetupMessage({ icon: Icon, title, body, children }: SetupMessageProps) {
  const theme = useTheme();

  return (
    <View className="gap-5">
      <Icon size={theme.iconSize['4xl']} color={theme.colors.text.secondary} />
      <View className="gap-2">
        <Text
          accessibilityRole="header"
          accessibilityLiveRegion="polite"
          className="text-2xl font-bold text-text-primary"
        >
          {title}
        </Text>
        {body ? <Text className="text-base text-text-secondary">{body}</Text> : null}
      </View>
      {children}
    </View>
  );
}
