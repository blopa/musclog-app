import type { LucideIcon } from 'lucide-react-native';
import { Text, type TextStyle, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

type SectionLabelProps = {
  children: string;
  tone?: 'default' | 'accent';
  size?: 'default' | 'question';
  required?: boolean;
  textStyle?: TextStyle;
  icon?: LucideIcon;
  className?: string;
};

export function SectionLabel({
  children,
  tone = 'default',
  size = 'default',
  required,
  textStyle,
  icon: Icon,
  className,
}: SectionLabelProps) {
  const theme = useTheme();
  const { skin } = theme;
  const isQuestion = size === 'question';
  const restingColor = isQuestion ? theme.colors.text.primary : theme.colors.text.secondary;
  const color = tone === 'accent' ? theme.colors.accent.primary : restingColor;
  const label = (
    <Text
      accessibilityRole="header"
      className={isQuestion ? 'text-lg font-bold' : 'text-sm font-semibold'}
      style={[textStyle, { color }]}
    >
      {children}
      {required ? <Text style={{ color: theme.colors.status.error }}> *</Text> : null}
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
              width: isQuestion ? 40 : 24,
            }}
          />
        </View>
      ) : (
        label
      )}
    </View>
  );
}
