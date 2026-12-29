import { ChevronRight } from 'lucide-react-native';
import { ChevronIndicator } from 'platework/src/components/ChevronIndicator';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { PlatedOptionCard, PlatedOptionTile } from 'platework/src/skin/PlatedOptionRow';
import { Pressable, Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

type GoalOptionItemProps = {
  icon: React.ReactNode;
  title: string;
  description: string;
  onPress: () => void;
  isRecommended?: boolean;
  isSelected?: boolean;
  disabled?: boolean;
  showChevron?: boolean;
  index?: number;
};

export function GoalOptionItem({
  icon,
  title,
  description,
  onPress,
  isRecommended = false,
  isSelected = false,
  disabled = false,
  showChevron = true,
  index = 0,
}: GoalOptionItemProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const isActive = isRecommended || isSelected;

  if (isPlated(theme.skin)) {
    return (
      <PlatedOptionCard
        index={index}
        selected={isActive}
        still={disabled}
        dimmed={disabled}
        disabled={disabled}
        accessibilityRole="button"
        onPress={disabled ? undefined : onPress}
      >
        {({ ink, inkSoft }) => (
          <>
            <PlatedOptionTile index={index} art={icon} />
            <View className="min-w-0 flex-1">
              <Text className="text-lg font-bold" style={[displayFont, { color: ink }]}>
                {title}
              </Text>
              <Text className="text-xs" style={{ color: inkSoft }}>
                {description}
              </Text>
            </View>
            {showChevron && !disabled ? (
              <ChevronIndicator icon={ChevronRight} size={theme.iconSize.md} color={ink} />
            ) : null}
          </>
        )}
      </PlatedOptionCard>
    );
  }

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
