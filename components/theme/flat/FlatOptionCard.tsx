import { ChevronRight } from 'lucide-react-native';
import { ChevronIndicator } from 'platework/src/components/ChevronIndicator';
import type { OptionCardProps } from 'platework/src/components/OptionCard';
import { Pressable, Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

export function FlatOptionCard({
  icon,
  title,
  description,
  onPress,
  isRecommended = false,
  isSelected = false,
  disabled = false,
  showChevron = true,
}: OptionCardProps) {
  const theme = useTheme();
  const isActive = isRecommended || isSelected;

  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      className={disabled ? 'opacity-50' : 'active:opacity-85'}
    >
      <View
        style={{
          borderRadius: 16,
          borderWidth: isActive ? 1.5 : 1,
          borderColor: isActive ? theme.colors.accent.primary : theme.colors.border.light,
          backgroundColor: isActive ? theme.colors.tint.primary10 : theme.colors.background.card,
          padding: 20,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
          <View
            style={{
              borderRadius: 12,
              padding: 12,
              backgroundColor: isActive
                ? theme.colors.tint.primary20
                : theme.colors.background.card,
            }}
          >
            {icon}
          </View>
          <View style={{ flex: 1 }}>
            <Text
              style={{
                fontSize: theme.typography.fontSize.base,
                fontWeight: theme.typography.fontWeight.bold,
                color: disabled ? theme.colors.text.tertiary : theme.colors.text.primary,
                marginBottom: 4,
              }}
            >
              {title}
            </Text>
            <Text
              style={{
                fontSize: theme.typography.fontSize.sm,
                color: disabled ? theme.colors.text.tertiary : theme.colors.text.secondary,
              }}
            >
              {description}
            </Text>
          </View>
          {showChevron && !disabled ? (
            <ChevronIndicator
              icon={ChevronRight}
              size={theme.iconSize.sm}
              color={isActive ? theme.colors.accent.primary : theme.colors.text.secondary}
              style={{ marginTop: 2 }}
            />
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}
