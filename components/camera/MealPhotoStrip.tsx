import { Plus, X } from 'lucide-react-native';
import { IconButton } from 'platework/src/components/IconButton';
import { SkinPressable } from 'platework/src/skin/SkinBox';
import { useTranslation } from 'react-i18next';
import { Image, ScrollView, Text, View } from 'react-native';

import { ZoomableThumbnail } from '@/components/ZoomableThumbnail';
import { useTheme } from '@/hooks/useTheme';

const TILE_SIZE = 112;

type MealPhotoStripProps = {
  photos: readonly string[];
  limit: number;
  onAdd: () => void;
  onRemove: (index: number) => void;
  inset?: number;
};

export function MealPhotoStrip({ photos, limit, onAdd, onRemove, inset = 0 }: MealPhotoStripProps) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <View style={{ gap: theme.spacing.gap.sm }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: inset, gap: theme.spacing.gap.sm }}
      >
        {photos.map((uri, index) => (
          <View key={uri} style={{ width: TILE_SIZE, height: TILE_SIZE }}>
            <ZoomableThumbnail uri={uri} style={{ width: TILE_SIZE, height: TILE_SIZE }}>
              <Image
                source={{ uri }}
                resizeMode="cover"
                style={{
                  width: TILE_SIZE,
                  height: TILE_SIZE,
                  borderRadius: theme.borderRadius.card,
                }}
              />
            </ZoomableThumbnail>
            <View style={{ position: 'absolute', top: 2, right: 2 }}>
              <IconButton
                icon={X}
                size="sm"
                variant="media"
                accessibilityLabel={t('food.mealPhotos.removePhoto', { index: index + 1 })}
                onPress={() => onRemove(index)}
              />
            </View>
          </View>
        ))}
        {photos.length < limit ? (
          <SkinPressable
            accessibilityRole="button"
            accessibilityLabel={t('food.mealPhotos.addPhoto')}
            onPress={onAdd}
            className="items-center justify-center rounded-card border-2 border-dashed border-border-default bg-bg-card active:opacity-70"
            style={{ width: TILE_SIZE, height: TILE_SIZE }}
          >
            <Plus size={theme.iconSize.xl} color={theme.colors.text.secondary} />
          </SkinPressable>
        ) : null}
      </ScrollView>
      <Text
        className="text-sm tabular-nums text-text-secondary"
        style={{ paddingHorizontal: inset }}
      >
        {t('food.mealPhotos.photoCount', { count: photos.length, max: limit })}
      </Text>
    </View>
  );
}
