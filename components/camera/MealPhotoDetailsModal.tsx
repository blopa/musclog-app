import { Button } from 'platework/src/components/Button';
import { Chip } from 'platework/src/components/Chip';
import { ChipScroller } from 'platework/src/components/ChipScroller';
import { TextButton } from 'platework/src/components/TextButton';
import { TextInput } from 'platework/src/components/TextInput';
import { SkinBox } from 'platework/src/skin/SkinBox';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { MealContextFields } from '@/components/camera/MealContextFields';
import { MealPhotoStrip } from '@/components/camera/MealPhotoStrip';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { FullScreenModal } from '@/components/modals/FullScreenModal';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import {
  ADDED_FAT_LEVELS,
  type AddedFat,
  hasDraftInput,
  MEAL_ORIGINS,
  type MealOrigin,
  type MealPhotoDraft,
  type MealPhotoDraftAction,
} from '@/utils/mealPhotoDraft';

const ORIGIN_KEYS: Record<MealOrigin, string> = {
  home: 'food.mealPhotos.origin.home',
  restaurant: 'food.mealPhotos.origin.restaurant',
  takeaway: 'food.mealPhotos.origin.takeaway',
  packaged: 'food.mealPhotos.origin.packaged',
};

const ADDED_FAT_KEYS: Record<AddedFat, string> = {
  none: 'food.mealPhotos.addedFat.none',
  some: 'food.mealPhotos.addedFat.some',
  lots: 'food.mealPhotos.addedFat.lots',
};

type MealPhotoDetailsModalProps = {
  visible: boolean;
  draft: MealPhotoDraft;
  dispatch: (action: MealPhotoDraftAction) => void;
  photoLimit: number;
  onAddPhoto: () => void;
  onEstimate: () => void;
  onDiscard: () => void;
  errorMessage?: string | null;
  notice?: ReactNode;
};

function FieldLabel({ children }: { children: string }) {
  return <Text className="text-sm font-semibold text-text-secondary">{children}</Text>;
}

export function MealPhotoDetailsModal({
  visible,
  draft,
  dispatch,
  photoLimit,
  onAddPhoto,
  onEstimate,
  onDiscard,
  errorMessage,
  notice,
}: MealPhotoDetailsModalProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [confirmDiscard, setConfirmDiscard] = useSubModalVisibility(visible);

  const requestClose = () => {
    if (hasDraftInput(draft)) {
      setConfirmDiscard(true);

      return;
    }

    onDiscard();
  };

  return (
    <FullScreenModal
      visible={visible}
      onClose={requestClose}
      title={t('food.mealPhotos.title')}
      footer={
        <View style={{ gap: theme.spacing.gap.sm }}>
          <Button
            label={t('food.mealPhotos.estimate')}
            variant="accent"
            width="full"
            disabled={draft.photos.length === 0}
            onPress={onEstimate}
          />
          <TextButton
            label={t('common.cancel')}
            tone="muted"
            align="center"
            onPress={requestClose}
          />
        </View>
      }
    >
      <View style={{ gap: theme.spacing.gap.lg, paddingTop: theme.spacing.padding.base }}>
        {notice ? <View className="px-4">{notice}</View> : null}
        {errorMessage ? (
          <SkinBox
            tone="error"
            accessibilityRole="alert"
            className="mx-4 rounded-card border border-status-error bg-bg-card p-3"
          >
            <Text className="text-sm font-medium text-status-error">{errorMessage}</Text>
          </SkinBox>
        ) : null}

        <MealPhotoStrip
          photos={draft.photos}
          limit={photoLimit}
          onAdd={onAddPhoto}
          onRemove={(index) => dispatch({ type: 'removePhoto', index })}
          inset={theme.spacing.padding.base}
        />

        <Text className="px-4 text-sm text-text-secondary">
          {t('food.mealPhotos.optionalHint')}
        </Text>

        <View className="px-4" style={{ gap: theme.spacing.gap.lg }}>
          <TextInput
            label={t('food.mealPhotos.nameLabel')}
            placeholder={t('food.mealPhotos.namePlaceholder')}
            value={draft.name}
            maxLength={80}
            onChangeText={(value) => dispatch({ type: 'setName', value })}
          />
          <MealContextFields
            description={draft.description}
            onDescriptionChange={(value) => dispatch({ type: 'setDescription', value })}
            descriptionLabel={t('food.mealPhotos.descriptionLabel')}
            descriptionPlaceholder={t('food.mealPhotos.descriptionPlaceholder')}
            maxLength={400}
            numberOfLines={3}
            tags={draft.tags}
            onToggleTag={(value) => dispatch({ type: 'toggleTag', value })}
            tagsLabel={t('food.mealPhotos.tagsLabel')}
            middleSlot={
              <>
                <View style={{ gap: theme.spacing.gap.sm }}>
                  <FieldLabel>{t('food.mealPhotos.originLabel')}</FieldLabel>
                  <ChipScroller accessibilityRole="radiogroup">
                    {MEAL_ORIGINS.map((origin) => (
                      <Chip
                        key={origin}
                        role="radio"
                        label={t(ORIGIN_KEYS[origin])}
                        selected={draft.origin === origin}
                        onPress={() => dispatch({ type: 'toggleOrigin', value: origin })}
                      />
                    ))}
                  </ChipScroller>
                </View>

                <View style={{ gap: theme.spacing.gap.sm }}>
                  <FieldLabel>{t('food.mealPhotos.addedFatLabel')}</FieldLabel>
                  <ChipScroller accessibilityRole="radiogroup">
                    {ADDED_FAT_LEVELS.map((level) => (
                      <Chip
                        key={level}
                        role="radio"
                        label={t(ADDED_FAT_KEYS[level])}
                        selected={draft.addedFat === level}
                        onPress={() => dispatch({ type: 'toggleAddedFat', value: level })}
                      />
                    ))}
                  </ChipScroller>
                </View>
              </>
            }
          />
        </View>
      </View>

      <ConfirmationModal
        visible={confirmDiscard}
        onClose={() => setConfirmDiscard(false)}
        onConfirm={() => {
          setConfirmDiscard(false);
          onDiscard();
        }}
        title={t('food.mealPhotos.discardTitle')}
        message={t('food.mealPhotos.discardMessage')}
        confirmLabel={t('food.mealPhotos.discard')}
        cancelLabel={t('food.mealPhotos.keepEditing')}
        variant="destructive"
      />
    </FullScreenModal>
  );
}
