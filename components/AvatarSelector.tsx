import { Check, type LucideIcon } from 'lucide-react-native';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { Sticker } from 'platework/src/skin/Sticker';
import { isPlated } from 'platework/src/theme/skin';
import { createElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { AvatarColor } from '@/types/AvatarColor';
import { AvatarIcon } from '@/types/AvatarIcon';
import {
  getAvatarBackgroundColor,
  getAvatarColor,
  getAvatarStickerTone,
} from '@/utils/avatarColorUtils';
import { getAvatarIcon } from '@/utils/avatarUtils';

interface AvatarSelectorProps {
  selectedAvatar: AvatarIcon;
  selectedColor: AvatarColor;
  onAvatarSelect: (avatar: AvatarIcon) => void;
  onColorSelect?: (color: AvatarColor) => void;
  avatarOptions: { icon: AvatarIcon; component: LucideIcon }[];
  showColorPicker?: boolean;
  label: string;
}

const colorLabels: Record<AvatarColor, string> = {
  emerald: 'editPersonalInfo.colors.emerald',
  blue: 'editPersonalInfo.colors.blue',
  purple: 'editPersonalInfo.colors.purple',
  pink: 'editPersonalInfo.colors.pink',
  orange: 'editPersonalInfo.colors.orange',
  teal: 'editPersonalInfo.colors.teal',
  yellow: 'editPersonalInfo.colors.yellow',
  indigo: 'editPersonalInfo.colors.indigo',
};

const colorOptions: AvatarColor[] = [
  'emerald',
  'blue',
  'purple',
  'pink',
  'orange',
  'teal',
  'yellow',
  'indigo',
];

export function AvatarSelector({
  selectedAvatar,
  selectedColor,
  onAvatarSelect,
  onColorSelect,
  avatarOptions,
  showColorPicker = true,
  label,
}: AvatarSelectorProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const plated = isPlated(theme.skin);
  const tone = getAvatarStickerTone(selectedColor);

  return (
    <View className="flex-col gap-2">
      <Text className="ml-1 text-sm font-medium text-text-secondary">{label}</Text>

      <SkinBox className="flex-row items-center gap-4 rounded-card border border-ink/10 bg-bg-card p-4">
        <View className="flex-shrink-0">
          {plated ? (
            <Sticker size={80} tone={tone} tilt={-4}>
              {(ink) => createElement(getAvatarIcon(selectedAvatar), { size: 40, color: ink })}
            </Sticker>
          ) : (
            <View
              className="h-20 w-20 items-center justify-center rounded-full border-4"
              style={{
                borderColor: getAvatarColor(theme, selectedColor),
                backgroundColor: getAvatarBackgroundColor(theme, selectedColor),
              }}
            >
              {createElement(getAvatarIcon(selectedAvatar), {
                size: 40,
                color: getAvatarColor(theme, selectedColor),
              })}
            </View>
          )}
        </View>

        <View className="h-12 w-px flex-shrink-0 bg-ink/10" />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: theme.spacing.gap.md }}
          className="flex-1"
        >
          {avatarOptions.map(({ icon, component: IconComponent }) => (
            <Pressable
              key={icon}
              className={`h-14 w-14 flex-shrink-0 items-center justify-center rounded-full border-2 ${
                selectedAvatar === icon ? 'border-transparent' : 'border-transparent bg-bg-card'
              }`}
              accessibilityRole="button"
              accessibilityState={{ selected: selectedAvatar === icon }}
              onPress={() => onAvatarSelect(icon)}
            >
              {plated && selectedAvatar === icon ? (
                <Sticker size={44} tone={tone}>
                  {(ink) => <IconComponent size={28} color={ink} />}
                </Sticker>
              ) : (
                <IconComponent
                  size={28}
                  color={
                    selectedAvatar === icon
                      ? getAvatarColor(theme, selectedColor)
                      : theme.colors.text.tertiary
                  }
                />
              )}
            </Pressable>
          ))}
        </ScrollView>
      </SkinBox>

      {showColorPicker ? (
        <View className="flex-col gap-2">
          <Text className="ml-1 text-sm font-medium text-text-secondary">
            {t('editPersonalInfo.chooseColor')}
          </Text>
          <SkinBox
            className="rounded-card border border-ink/10 bg-bg-card"
            style={{
              paddingHorizontal: theme.spacing.padding['3half'],
            }}
          >
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{
                gap: theme.spacing.gap.md,
                paddingVertical: theme.spacing.padding.base,
              }}
            >
              {colorOptions.map((color) => (
                <Pressable
                  key={color}
                  accessibilityRole="radio"
                  accessibilityLabel={t(colorLabels[color])}
                  accessibilityState={{ checked: selectedColor === color }}
                  aria-checked={selectedColor === color}
                  className={`h-12 w-12 items-center justify-center rounded-full border-2 ${
                    selectedColor === color ? 'border-ink/50' : 'border-transparent'
                  }`}
                  style={[
                    { backgroundColor: getAvatarColor(theme, color) },
                    plated && {
                      borderRadius: theme.borderRadius.inner,
                      borderColor:
                        selectedColor === color
                          ? theme.colors.text.primary
                          : theme.skin.outlineColor,
                    },
                  ]}
                  onPress={() => onColorSelect?.(color)}
                >
                  {selectedColor === color && plated ? (
                    <Check size={theme.iconSize.md} color={theme.skin.outlineColor} />
                  ) : null}
                  {selectedColor === color && !plated ? (
                    <View className="h-2 w-2 rounded-full bg-white" />
                  ) : null}
                </Pressable>
              ))}
            </ScrollView>
          </SkinBox>
        </View>
      ) : null}
    </View>
  );
}
