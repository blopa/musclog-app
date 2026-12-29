import { Check, StickyNote } from 'lucide-react-native';
import type { OptionsMultiSelectorRowProps } from 'platework/src/components/OptionsMultiSelector/OptionsMultiSelector';
import { useTheme } from 'platework/src/hooks/useTheme';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

export function FlatOptionsMultiSelectorRow({
  option,
  selected,
  showCheckboxes,
  disablePressAnimation,
  groupColor,
  onPress,
  disabled,
}: OptionsMultiSelectorRowProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const Icon = option.icon as any;

  const optionBorderColor = () => {
    if (selected) {
      return theme.colors.accent.primary;
    }

    if (groupColor) {
      return groupColor + '40';
    }

    return theme.colors.border.light;
  };

  return (
    <Pressable onPress={onPress} disabled={disabled} style={{ flex: 1 }}>
      {({ pressed }) => (
        <View
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: theme.spacing.padding.base,
            borderRadius: theme.borderRadius.md,
            borderWidth: theme.borderWidth.thin,
            borderColor: optionBorderColor(),
            backgroundColor: groupColor ? groupColor + '08' : theme.colors.background.card,
            transform: [{ scale: pressed && !disablePressAnimation ? 0.98 : 1 }],
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: theme.spacing.gap.base,
              flex: 1,
              minWidth: 0,
            }}
          >
            <View
              style={{
                width: theme.size['10'],
                height: theme.size['10'],
                borderRadius: theme.borderRadius.full,
                backgroundColor: option.iconBgColor,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon size={theme.iconSize.lg} color={option.iconColor} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                style={{
                  fontSize: theme.typography.fontSize.base,
                  fontWeight: theme.typography.fontWeight.bold,
                  color: theme.colors.text.primary,
                }}
              >
                {option.label}
              </Text>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: theme.spacing.gap.xs,
                  marginTop: theme.spacing.padding.xsHalf,
                }}
              >
                <Text
                  style={{
                    flexShrink: 1,
                    fontSize: theme.typography.fontSize.xs,
                    color: theme.colors.text.secondary,
                  }}
                >
                  {option.description}
                </Text>
                {option.hasNotes ? (
                  <StickyNote
                    size={theme.iconSize.xs}
                    color={theme.colors.text.secondary}
                    accessibilityLabel={t('workoutDetail.notes')}
                  />
                ) : null}
              </View>
            </View>
          </View>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              flexShrink: 0,
              gap: theme.spacing.gap.sm,
              marginLeft: theme.spacing.gap.sm,
            }}
          >
            {option.trailingHighlight ? (
              <Text
                numberOfLines={1}
                style={{
                  fontSize: theme.typography.fontSize.lg,
                  fontWeight: theme.typography.fontWeight.bold,
                  color: theme.colors.accent.primary,
                }}
              >
                {option.trailingHighlight}
              </Text>
            ) : null}
            {showCheckboxes ? (
              <View
                style={{
                  width: theme.size['6'],
                  height: theme.size['6'],
                  borderRadius: theme.borderRadius.sm,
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
            ) : null}
            {!showCheckboxes && !option.trailingHighlight ? <View /> : null}
          </View>
        </View>
      )}
    </Pressable>
  );
}
