import { Check } from 'lucide-react-native';
import type { OptionsSelectorRowProps } from 'platework/src/components/OptionsSelector';
import { useTheme } from 'platework/src/hooks/useTheme';
import { Image, Pressable, Text, View } from 'react-native';

export function FlatOptionsSelectorRow({
  option,
  selected,
  showTile,
  onPress,
  disabled,
}: OptionsSelectorRowProps) {
  const theme = useTheme();
  const Icon = option.icon as any;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityLabel={option.label}
      accessibilityState={{ checked: selected, disabled }}
      aria-checked={selected}
      aria-disabled={disabled}
    >
      {({ pressed }) => (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: theme.spacing.padding.base,
            borderRadius: theme.borderRadius.md,
            borderWidth: theme.borderWidth.thin,
            borderColor: selected ? theme.colors.accent.primary : theme.colors.border.light,
            backgroundColor: theme.colors.background.card,
            transform: [{ scale: pressed ? 0.98 : 1 }],
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: theme.spacing.gap.base,
              flex: 1,
            }}
          >
            {showTile ? (
              <View
                style={{
                  width: theme.size['10'],
                  height: theme.size['10'],
                  borderRadius: theme.borderRadius.full,
                  backgroundColor: option.iconBgColor,
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                }}
              >
                {option.imageUrl?.trim() ? (
                  <Image
                    source={{ uri: option.imageUrl }}
                    style={{
                      width: theme.size['10'],
                      height: theme.size['10'],
                      borderRadius: theme.borderRadius.full,
                    }}
                    resizeMode="cover"
                  />
                ) : (
                  <Icon size={theme.iconSize.lg} color={option.iconColor} />
                )}
              </View>
            ) : null}
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontSize: theme.typography.fontSize.base,
                  fontWeight: theme.typography.fontWeight.bold,
                  color: theme.colors.text.primary,
                }}
              >
                {option.label}
              </Text>
              <Text
                style={{
                  fontSize: theme.typography.fontSize.xs,
                  color: theme.colors.text.secondary,
                  marginTop: theme.spacing.padding.xsHalf,
                }}
              >
                {option.description}
              </Text>
            </View>
          </View>
          <View
            style={{
              width: theme.size['6'],
              height: theme.size['6'],
              borderRadius: theme.borderRadius.full,
              borderWidth: theme.borderWidth.medium,
              borderColor: selected ? theme.colors.accent.primary : theme.colors.border.default,
              backgroundColor: selected ? theme.colors.accent.primary : 'transparent',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {selected ? (
              <Check
                size={theme.iconSize.xs}
                color={theme.colors.text.onAccent}
                strokeWidth={theme.strokeWidth.thick}
              />
            ) : null}
          </View>
        </View>
      )}
    </Pressable>
  );
}
