import type { LucideIcon } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

type SectionLabelProps = {
  children: string;
  tone?: 'default' | 'accent';
  icon?: LucideIcon;
  className?: string;
};

export function SectionLabel({
  children,
  tone = 'default',
  icon: Icon,
  className,
}: SectionLabelProps) {
  const theme = useTheme();
  const { skin } = theme;
  const color = tone === 'accent' ? theme.colors.accent.primary : theme.colors.text.secondary;
  const label = (
    <Text accessibilityRole="header" className="text-sm font-semibold" style={{ color }}>
      {children}
    </Text>
  );

  return (
    <View className={`flex-row items-center gap-1.5 ${className ?? ''}`}>
      {Icon ? <Icon size={theme.iconSize.sm} color={color} /> : null}
      {isPlated(skin) ? (
        <View className="items-start gap-1">
          {label}
          <View
            accessible={false}
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
            style={{
              backgroundColor: skin.tones.primary.fill,
              height: skin.outline.strong,
              width: 24,
            }}
          />
        </View>
      ) : (
        label
      )}
    </View>
  );
}
