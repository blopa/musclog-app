import MaterialIcons from '@react-native-vector-icons/material-icons/static';
import { ChevronDown } from 'lucide-react-native';
import { ChevronIndicator } from 'platework/src/components/ChevronIndicator';
import { usePressRipple } from 'platework/src/hooks/usePressRipple';
import { FieldSurface } from 'platework/src/skin/FieldSurface';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { isPlated } from 'platework/src/theme/skin';
import type { ComponentProps } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { useTheme } from '@/hooks/useTheme';

const FOOD_ICONS: ComponentProps<typeof MaterialIcons>['name'][] = [
  'restaurant',
  'local-dining',
  'fastfood',
  'cake',
  'bakery-dining',
  'breakfast-dining',
  'lunch-dining',
  'dinner-dining',
  'icecream',
  'local-cafe',
  'coffee',
  'local-bar',
  'wine-bar',
  'set-meal',
  'ramen-dining',
  'rice-bowl',
  'soup-kitchen',
  'egg',
  'egg-alt',
  'apple',
  'local-grocery-store',
  'shopping-bag',
  'shopping-cart',
  'inventory',
  'scale',
  'monitor-weight',
];

type IconPickerProps = {
  value?: string;
  onSelect: (iconName: string) => void;
  label?: string;
};

export function IconPicker({ value, onSelect, label }: IconPickerProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const ripple = usePressRipple();
  const [modalVisible, setModalVisible] = useState(false);
  const selectedIcon = value || 'restaurant';
  const { skin } = theme;
  const plated = isPlated(skin);
  const trigger = (
    <View className="flex-row items-center justify-between px-4 py-3">
      <View className="min-w-0 flex-1 flex-row items-center gap-3">
        <View
          className="h-10 w-10 items-center justify-center rounded-full"
          style={{ backgroundColor: theme.colors.tint.primary10 }}
        >
          <MaterialIcons
            name={selectedIcon as any}
            size={theme.iconSize.md}
            color={theme.colors.accent.primary}
          />
        </View>
        <Text className="text-base text-text-primary">
          {selectedIcon || t('common.selectIcon')}
        </Text>
      </View>
      <View className="shrink-0 justify-center pl-2">
        <ChevronIndicator
          icon={ChevronDown}
          size={theme.iconSize.md}
          color={theme.colors.text.secondary}
        />
      </View>
    </View>
  );

  return (
    <View className="gap-2">
      {label ? <Text className="ml-1 text-sm font-medium text-text-secondary">{label}</Text> : null}
      <Pressable
        accessibilityRole="button"
        onPress={() => setModalVisible(true)}
        {...(plated ? undefined : ripple)}
        className={
          plated
            ? 'active:opacity-70'
            : 'overflow-hidden rounded-control border border-border-default bg-bg-tint active:opacity-70'
        }
      >
        {plated ? <FieldSurface>{trigger}</FieldSurface> : trigger}
      </Pressable>

      <BottomPopUp
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        title={label || t('common.selectIconLabel')}
        maxHeight="80%"
      >
        <ScrollView className="p-6" showsVerticalScrollIndicator={false}>
          <View className="flex-row flex-wrap" style={{ gap: theme.spacing.gap.md }}>
            {FOOD_ICONS.map((iconName) => {
              const isSelected = iconName === selectedIcon;
              return (
                <Pressable
                  key={iconName}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => {
                    onSelect(iconName);
                    setModalVisible(false);
                  }}
                  {...(plated ? undefined : ripple)}
                  className={
                    plated
                      ? 'h-14 w-14 active:opacity-70'
                      : `h-14 w-14 items-center justify-center overflow-hidden rounded-control border ${
                          isSelected
                            ? 'border-accent-primary bg-tint-primary'
                            : 'border-border-default bg-bg-card'
                        } active:opacity-70`
                  }
                  style={
                    plated
                      ? undefined
                      : {
                          borderColor: isSelected
                            ? theme.colors.accent.primary
                            : theme.colors.border.default,
                          backgroundColor: isSelected
                            ? theme.colors.tint.primary10
                            : theme.colors.background.card,
                        }
                  }
                >
                  {plated ? (
                    <SkinSurface
                      tone={isSelected ? 'primary' : 'dark'}
                      plate="none"
                      outline={isSelected ? 'strong' : 'regular'}
                      tier="rect"
                      className="h-14 w-14"
                      faceClassName="items-center justify-center"
                    >
                      <MaterialIcons
                        name={iconName}
                        size={theme.iconSize.lg}
                        color={isSelected ? skin.tones.primary.ink : theme.colors.text.secondary}
                      />
                    </SkinSurface>
                  ) : (
                    <MaterialIcons
                      name={iconName}
                      size={theme.iconSize.lg}
                      color={isSelected ? theme.colors.accent.primary : theme.colors.text.secondary}
                    />
                  )}
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      </BottomPopUp>
    </View>
  );
}
