import { Check, LucideIcon } from 'lucide-react-native';
import { useIsCramped } from 'platework/src/hooks/useIsCramped';
import {
  PlatedOptionCard,
  PlatedOptionIndicator,
  PlatedOptionTile,
} from 'platework/src/skin/PlatedOptionRow';
import { ComponentType, memo, ReactElement, useCallback, useMemo } from 'react';
import { Image, Pressable, Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

export type SelectorOption<T extends string | number> = {
  id: T;
  label: string;
  description: string;
  icon: LucideIcon | ComponentType<{ size: number; color: string }>;
  iconBgColor: string;
  iconColor: string;
  imageUrl?: string;
};

type OptionsSelectorProps<T extends string | number> = {
  title: string;
  options: SelectorOption<T>[];
  selectedId?: T;
  onSelect: (id: T) => void;
  disabled?: boolean;
};

export const OptionsSelectorItem = memo(
  <T extends string | number>({
    option,
    index,
    isSelected,
    onSelect,
    disabled,
  }: {
    option: SelectorOption<T>;
    index: number;
    isSelected: boolean;
    onSelect: (id: T) => void;
    disabled?: boolean;
  }) => {
    const theme = useTheme();
    const cramped = useIsCramped();
    const Icon = option.icon as any;
    const showTile = !cramped || Boolean(option.imageUrl?.trim());
    const handlePress = useCallback(() => {
      onSelect(option.id);
    }, [option.id, onSelect]);

    if (isPlated(theme.skin)) {
      return (
        <PlatedOptionCard
          index={index}
          selected={isSelected}
          onPress={handlePress}
          disabled={disabled}
          accessibilityRole="radio"
          accessibilityLabel={option.label}
          accessibilityState={{ checked: isSelected, disabled }}
          aria-checked={isSelected}
          aria-disabled={disabled}
        >
          {({ ink, inkSoft }) => (
            <>
              {showTile ? (
                <PlatedOptionTile index={index} icon={option.icon} imageUrl={option.imageUrl} />
              ) : null}
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text
                  style={{
                    fontSize: theme.typography.fontSize.base,
                    fontWeight: theme.typography.fontWeight.bold,
                    color: ink,
                  }}
                >
                  {option.label}
                </Text>
                <Text
                  style={{
                    fontSize: theme.typography.fontSize.xs,
                    color: inkSoft,
                    marginTop: theme.spacing.padding.xsHalf,
                  }}
                >
                  {option.description}
                </Text>
              </View>
              <PlatedOptionIndicator selected={isSelected} round />
            </>
          )}
        </PlatedOptionCard>
      );
    }

    return (
      <Pressable
        key={option.id}
        onPress={handlePress}
        disabled={disabled}
        accessibilityRole="radio"
        accessibilityLabel={option.label}
        accessibilityState={{ checked: isSelected, disabled }}
        aria-checked={isSelected}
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
              borderColor: isSelected ? theme.colors.accent.primary : theme.colors.border.light,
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
                borderColor: isSelected ? theme.colors.accent.primary : theme.colors.border.default,
                backgroundColor: isSelected ? theme.colors.accent.primary : 'transparent',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {isSelected ? (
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
) as <T extends string | number>(props: {
  option: SelectorOption<T>;
  index: number;
  isSelected: boolean;
  onSelect: (id: T) => void;
  disabled?: boolean;
}) => ReactElement;

export function OptionsSelector<T extends string | number>({
  title,
  options,
  selectedId,
  onSelect,
  disabled,
}: OptionsSelectorProps<T>) {
  const theme = useTheme();
  const stableOnSelect = useCallback(
    (id: T) => {
      onSelect(id);
    },
    [onSelect]
  );

  const optionItems = useMemo(
    () =>
      options.map((option, index) => (
        <OptionsSelectorItem
          key={option.id}
          option={option}
          index={index}
          isSelected={selectedId === option.id}
          onSelect={stableOnSelect}
          disabled={disabled}
        />
      )),
    [options, selectedId, stableOnSelect, disabled]
  );

  return (
    <View accessibilityRole="radiogroup">
      <Text
        accessibilityRole="header"
        style={{
          fontSize: theme.typography.fontSize.xs,
          fontWeight: theme.typography.fontWeight.bold,
          color: theme.colors.text.secondary,
          marginBottom: theme.spacing.padding.base,
          paddingHorizontal: theme.spacing.padding.xs,
        }}
      >
        {title}
      </Text>
      <View style={{ gap: theme.spacing.gap.md }}>{optionItems}</View>
    </View>
  );
}
