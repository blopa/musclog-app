import { Droplet, Flame, Wheat, Zap } from 'lucide-react-native';
import { GenericCard } from 'platework/src/components/GenericCard';
import { MenuButton } from 'platework/src/components/MenuButton';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Text, View } from 'react-native';

import { MealMacroIcon } from '@/components/nutrition/MealMacroIcon';
import { ZoomableThumbnail } from '@/components/ZoomableThumbnail';
import { ENERGY_TONE, MACRO_TONES } from '@/constants/macroTones';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useImageFailed } from '@/hooks/useImageFailed';
import { useTheme } from '@/hooks/useTheme';

import { CardSelectionCheck } from './CardSelectionCheck';
import { MacroItem, MacroRow } from './MacroItem';

type MealGroupCardProps = {
  id?: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  imageUrl?: string;
  onPress?: () => void;
  onMorePress?: () => void;
  onLongPress?: () => void;
  selectionMode?: boolean;
  selected?: boolean;
  variant?: 'default' | 'compact';
  timeLabel?: string;
};

export const MealGroupCard = memo(function MealGroupCard({
  id,
  name,
  calories,
  protein,
  carbs,
  fat,
  imageUrl,
  onPress,
  onMorePress,
  onLongPress,
  selectionMode = false,
  selected = false,
  variant = 'default',
  timeLabel,
}: MealGroupCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { toDisplay, unitLabel } = useEnergyUnit();
  const isCompact = variant === 'compact';

  const { failed: imageFailed, onError: handleImageError } = useImageFailed(imageUrl);
  const tileSize = isCompact ? theme.size[10] : theme.size[16];

  let trailingControl = null;
  if (selectionMode) {
    trailingControl = <CardSelectionCheck selected={selected} />;
  } else if (onMorePress) {
    trailingControl = (
      <MenuButton
        accessibilityLabel={t('common.a11y.moreOptions')}
        size="md"
        onPress={onMorePress}
        className="flex-shrink-0"
      />
    );
  }

  const accessibilityActions = [
    ...(onLongPress ? [{ name: 'longpress', label: t('common.a11y.select') }] : []),
    ...(onMorePress ? [{ name: 'more', label: t('common.a11y.moreOptions') }] : []),
  ];

  return (
    <GenericCard
      variant="flat"
      isPressable={!!onPress}
      onPress={onPress}
      onLongPress={onLongPress}
      selected={selected}
      accessibilityActions={accessibilityActions}
      onAccessibilityAction={({ nativeEvent }) => {
        if (nativeEvent.actionName === 'longpress') {
          onLongPress?.();
        } else if (nativeEvent.actionName === 'more') {
          onMorePress?.();
        }
      }}
    >
      <View className={`flex-row items-center ${isCompact ? 'gap-3 px-4 py-2' : 'gap-4 p-4'}`}>
        <View
          className="flex-shrink-0 items-center justify-center overflow-hidden rounded-control"
          style={{ width: tileSize, height: tileSize }}
        >
          {imageUrl && !imageFailed ? (
            <ZoomableThumbnail uri={imageUrl}>
              <Image
                source={{ uri: imageUrl }}
                style={{ width: tileSize, height: tileSize }}
                resizeMode="cover"
                onError={handleImageError}
              />
            </ZoomableThumbnail>
          ) : (
            <MealMacroIcon macros={{ protein, carbs, fat }} size={tileSize} id={id} />
          )}
        </View>

        <View className="min-w-0 flex-1">
          <View className="mb-1 flex-row items-center gap-2">
            <Text
              className={`flex-1 font-semibold text-text-primary ${isCompact ? 'text-base' : 'text-lg'}`}
              numberOfLines={isCompact ? 1 : 2}
            >
              {name}
            </Text>
            <View
              className="rounded-tag px-2 py-0.5"
              style={{ backgroundColor: theme.colors.tint.indigo10 }}
            >
              <Text className="text-xs font-semibold" style={{ color: theme.colors.status.indigo }}>
                {t('food.mealGroup.badge')}
              </Text>
            </View>
          </View>

          <MacroRow className="mb-0.5">
            {timeLabel ? (
              <Text className="text-xs font-semibold tabular-nums text-text-primary">
                {timeLabel}
              </Text>
            ) : null}
            <MacroItem
              icon={Flame}
              tone={ENERGY_TONE}
              value={toDisplay(calories)}
              label={unitLabel}
              valueMode="integer"
            />
          </MacroRow>

          {isCompact ? null : (
            <MacroRow>
              <MacroItem
                icon={Zap}
                tone={MACRO_TONES.protein}
                value={protein}
                label={t('food.macros.protein')}
                unit="g"
              />
              <MacroItem
                icon={Wheat}
                tone={MACRO_TONES.carbs}
                value={carbs}
                label={t('food.macros.carbs')}
                unit="g"
              />
              <MacroItem
                icon={Droplet}
                tone={MACRO_TONES.fat}
                value={fat}
                label={t('food.macros.fat')}
                unit="g"
              />
            </MacroRow>
          )}
        </View>

        {trailingControl}
      </View>
    </GenericCard>
  );
});
