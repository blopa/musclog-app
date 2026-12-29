import { Plus } from 'lucide-react-native';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import {
  PlatedOptionCard,
  PlatedOptionIndicator,
  PlatedOptionTile,
} from 'platework/src/skin/PlatedOptionRow';
import { isPlated } from 'platework/src/theme/skin';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';

import {
  HOME_ACTIONS,
  homeActionListLabel,
  orderHomeActionRows,
} from '@/components/home/homeActions';
import {
  type HomeActionKey,
  MAX_HOME_ACTIONS,
  MIN_HOME_ACTIONS,
  toggleHomeAction,
} from '@/constants/homeActions';
import { useTheme } from '@/hooks/useTheme';

type HomeActionsPickerProps = {
  selected: readonly HomeActionKey[];
  available: readonly HomeActionKey[];
  onChange: (next: readonly HomeActionKey[]) => void;
};

export function HomeActionsPicker({ selected, available, onChange }: HomeActionsPickerProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const plated = isPlated(theme.skin);
  const displayFont = useDisplayFont();

  const atMax = selected.length >= MAX_HOME_ACTIONS;
  const atMin = selected.length <= MIN_HOME_ACTIONS;

  const rows = orderHomeActionRows(selected, available);

  const hint = (): string => {
    if (atMax) {
      return t('settings.homeActions.hintAtMax', { max: MAX_HOME_ACTIONS });
    }

    if (atMin) {
      return t('settings.homeActions.hintAtMin', { min: MIN_HOME_ACTIONS });
    }

    return t('settings.homeActions.hintOrder');
  };

  return (
    <View>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: theme.spacing.gap.base,
          marginBottom: theme.spacing.padding.base,
          paddingHorizontal: theme.spacing.padding.xs,
        }}
      >
        <Text
          style={{
            flex: 1,
            fontSize: theme.typography.fontSize.xs,
            color: theme.colors.text.secondary,
          }}
        >
          {hint()}
        </Text>
        <Text
          style={{
            fontSize: theme.typography.fontSize.xs,
            fontWeight: theme.typography.fontWeight.bold,
            color: theme.colors.accent.primary,
          }}
        >
          {t('settings.homeActions.chosenCount', {
            chosen: selected.length,
            max: MAX_HOME_ACTIONS,
          })}
        </Text>
      </View>

      <View style={{ gap: theme.spacing.gap.md }}>
        {rows.map((key, index) => {
          const config = HOME_ACTIONS[key];
          const Icon = config.icon;
          const position = selected.indexOf(key);
          const isSelected = position !== -1;
          const isLocked = isSelected ? atMin : atMax;
          const isDimmed = isLocked && !isSelected;
          const toggle = () => onChange(toggleHomeAction(selected, key));

          return (
            <Animated.View
              key={key}
              layout={LinearTransition.springify().damping(35).stiffness(360)}
            >
              {plated ? (
                <PlatedOptionCard
                  index={index}
                  selected={isSelected}
                  still={isLocked}
                  dimmed={isDimmed}
                  disabled={isLocked}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: isSelected, disabled: isLocked }}
                  onPress={toggle}
                >
                  {({ ink }) => (
                    <>
                      <View className="min-w-0 flex-1 flex-row items-center gap-3">
                        <PlatedOptionTile index={index} icon={Icon} />
                        <Text
                          numberOfLines={1}
                          className="min-w-0 flex-1 text-lg font-bold"
                          style={[displayFont, { color: ink }]}
                        >
                          {homeActionListLabel(t(config.labelKey))}
                        </Text>
                      </View>
                      <PlatedOptionIndicator
                        selected={isSelected}
                        round={false}
                        order={position + 1}
                      />
                    </>
                  )}
                </PlatedOptionCard>
              ) : (
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: isSelected, disabled: isLocked }}
                  disabled={isLocked}
                  onPress={toggle}
                >
                  {({ pressed }) => (
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: theme.spacing.gap.base,
                        padding: theme.spacing.padding.base,
                        borderRadius: theme.borderRadius.md,
                        borderWidth: theme.borderWidth.thin,
                        borderColor: isSelected
                          ? theme.colors.accent.primary
                          : theme.colors.border.light,
                        backgroundColor: theme.colors.background.card,
                        opacity: isDimmed ? theme.colors.opacity.medium : 1,
                        transform: [{ scale: pressed ? 0.98 : 1 }],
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
                            backgroundColor: theme.colors.background.tint,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Icon size={theme.iconSize.lg} color={theme.colors.accent.primary} />
                        </View>
                        <Text
                          numberOfLines={1}
                          style={{
                            flex: 1,
                            fontSize: theme.typography.fontSize.base,
                            fontWeight: theme.typography.fontWeight.bold,
                            color: theme.colors.text.primary,
                          }}
                        >
                          {homeActionListLabel(t(config.labelKey))}
                        </Text>
                      </View>

                      <View
                        style={{
                          width: theme.size['6'],
                          height: theme.size['6'],
                          borderRadius: theme.borderRadius.full,
                          borderWidth: theme.borderWidth.medium,
                          borderColor: isSelected
                            ? theme.colors.accent.primary
                            : theme.colors.border.default,
                          backgroundColor: isSelected ? theme.colors.accent.primary : 'transparent',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {isSelected ? (
                          <Text
                            style={{
                              fontSize: theme.typography.fontSize.xs,
                              fontWeight: theme.typography.fontWeight.bold,
                              color: theme.colors.text.onAccent,
                            }}
                          >
                            {position + 1}
                          </Text>
                        ) : (
                          <Plus
                            size={theme.iconSize.xs}
                            color={theme.colors.text.tertiary}
                            strokeWidth={theme.strokeWidth.thick}
                          />
                        )}
                      </View>
                    </View>
                  )}
                </Pressable>
              )}
            </Animated.View>
          );
        })}
      </View>
    </View>
  );
}
