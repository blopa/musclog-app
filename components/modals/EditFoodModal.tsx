import { FormFooter } from 'platework/src/components/FormFooter';
import {
  getDecimalSeparator,
  parseStrictLocalizedNumber,
} from 'platework/src/utils/localizedDecimalInput';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { FoodIdentityFields, FoodNameField } from '@/components/nutrition/FoodIdentityFields';
import { FoodNutritionFields } from '@/components/nutrition/FoodNutritionFields';
import { NamesYouUse } from '@/components/nutrition/NamesYouUse';
import type Food from '@/database/models/Food';
import { FoodService } from '@/database/services/FoodService';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFoodImageField } from '@/hooks/useFoodImageField';
import { useFormBaseline } from '@/hooks/useFormBaseline';
import { useFormFields } from '@/hooks/useFormFields';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { useOpenSession } from '@/hooks/useOpenSession';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import { deleteFoodImage } from '@/utils/file';
import {
  foodEditFields,
  type FoodEditSource,
  type FoodEditUpdates,
  foodEditUpdates,
} from '@/utils/foodEditForm';
import { handleError } from '@/utils/handleError';
import { isPlausibleMealPlanNutrition, mealPlanNutritionSchema } from '@/utils/mealPlanContract';

import { DiscardChangesModal } from './DiscardChangesModal';
import { FullScreenModal } from './FullScreenModal';
import { useBarcodeCameraModal } from './useBarcodeCameraModal';

type CatalogueEditFoodProps = {
  mode?: 'catalogue';
  visible: boolean;
  food: Food;
  onClose: () => void;
  onSave?: (data: { foodId: string }) => void;
};

type DraftEditFoodProps = {
  mode: 'draft';
  visible: boolean;
  food: FoodEditSource;
  fields?: 'nutrition' | 'full';
  maxNameLength?: number;
  servingBasis?: 'per_100g' | 'per_serving';
  onClose: () => void;
  onSaveDraft: (updates: FoodEditUpdates) => void;
  renderNutritionNotice?: (
    food: FoodEditSource,
    acceptCalories: (calories: number) => void
  ) => React.ReactNode;
};

type EditFoodModalProps = CatalogueEditFoodProps | DraftEditFoodProps;

export default function EditFoodModal(props: EditFoodModalProps) {
  const session = useOpenSession(props.visible);

  return props.mode === 'draft' ? (
    <DraftFoodForm key={session} {...props} />
  ) : (
    <EditFoodForm key={session} {...props} />
  );
}

function useEditorFields(food: FoodEditSource) {
  const { i18n } = useTranslation();
  const { includeFiberInCarbs } = useSettings();
  const { energyUnit, toDisplay } = useEnergyUnit();
  const options = {
    decimalSeparator: getDecimalSeparator(i18n.resolvedLanguage ?? i18n.language),
    energyUnit,
    includeFiberInCarbs,
  };
  const [initial] = useState(() => foodEditFields(food, options));
  const [form, setField] = useFormFields(() => initial);
  const isDirty = useFormBaseline(form, { resetKeys: [] });
  return { options, initial, form, setField, isDirty, toDisplay };
}

function EditFoodForm({ visible, food, onClose, onSave }: CatalogueEditFoodProps) {
  const { t } = useTranslation();
  const nested = useCloseAfterNestedModals(onClose);
  const [isSaving, setIsSaving] = useSubModalState(visible, false);
  const { options: editOptions, initial, form, setField, isDirty } = useEditorFields(food);
  const originalImage = food.imageUrl ?? '';
  const image = useFoodImageField({
    imageUrl: form.imageUrl,
    setImageUrl: (uri) => setField('imageUrl', uri),
    originalImage,
  });

  const discardGuard = useDiscardGuard({
    visible,
    isDirty,
    onDiscard: () => {
      if (image.sessionImage) {
        void deleteFoodImage(image.sessionImage);
      }

      nested.closeAfterNested();
    },
  });

  const { openScanner, scanner } = useBarcodeCameraModal(visible, (code) =>
    setField('barcode', code)
  );

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const updates = foodEditUpdates(food, initial, form, editOptions);
      if (Object.keys(updates).length > 0) {
        await FoodService.updateFood(food.id, updates);
      }

      if ('imageUrl' in updates && originalImage) {
        await deleteFoodImage(originalImage);
      }

      onSave?.({ foodId: food.id });
      nested.closeAfterNested();
    } catch (err) {
      handleError(err, 'EditFoodModal.handleSave', {
        snackbarMessage: t('food.newCustomFood.errorSaving'),
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <FullScreenModal
      visible={visible}
      onClose={discardGuard.requestClose}
      title={t('food.editFood.title')}
      footer={
        <FormFooter
          label={t('common.saveChanges')}
          disabled={!form.foodName.trim() || isSaving}
          loading={isSaving}
          onPress={handleSave}
        />
      }
    >
      <View className="gap-6 px-4 pt-6">
        <FoodIdentityFields
          form={form}
          setField={setField}
          onScanPress={openScanner}
          onPickImage={image.pick}
          onRemoveImage={image.remove}
        />
        <NamesYouUse target={{ foodId: food.id }} visible={visible} />
        <View>
          <Text className="mb-2 ml-1 text-sm font-medium text-text-secondary">
            {t('food.foodDetails.serving')}
          </Text>
          <Text className="ml-1 text-base text-text-primary">
            {food.resolvedNutritionBasis === 'per_serving'
              ? t('food.editFood.servingPerServing')
              : t('food.editFood.servingPer100g')}
          </Text>
          <Text className="ml-1 mt-1 text-sm text-text-tertiary">
            {t('food.editFood.servingLocked')}
          </Text>
        </View>
        <FoodNutritionFields form={form} setField={setField} />
      </View>
      <NestedModalScope closer={nested}>
        <DiscardChangesModal {...discardGuard.confirmationProps} />
      </NestedModalScope>
      {scanner}
    </FullScreenModal>
  );
}

/** Same identity/nutrition form, returning draft updates without writing to the catalogue. */
function DraftFoodForm({
  visible,
  food,
  fields = 'nutrition',
  maxNameLength,
  servingBasis = 'per_100g',
  onClose,
  onSaveDraft,
  renderNutritionNotice,
}: DraftEditFoodProps) {
  const { t } = useTranslation();
  const isFull = fields === 'full';
  const nested = useCloseAfterNestedModals(onClose);
  const { options, initial, form, setField, isDirty, toDisplay } = useEditorFields(food);
  const originalImage = food.imageUrl ?? '';
  const image = useFoodImageField({
    imageUrl: form.imageUrl,
    setImageUrl: (uri) => setField('imageUrl', uri),
    originalImage,
  });
  const discardGuard = useDiscardGuard({
    visible,
    isDirty,
    onDiscard: () => {
      if (isFull && image.sessionImage) {
        void deleteFoodImage(image.sessionImage);
      }

      nested.closeAfterNested();
    },
  });
  const { openScanner, scanner } = useBarcodeCameraModal(visible, (code) =>
    setField('barcode', code)
  );
  const updates = foodEditUpdates(food, initial, form, options);
  const next: FoodEditSource = {
    ...food,
    name: updates.name ?? food.name,
    brand: 'brand' in updates ? (updates.brand ?? undefined) : food.brand,
    description: 'description' in updates ? (updates.description ?? undefined) : food.description,
    barcode: 'barcode' in updates ? (updates.barcode ?? undefined) : food.barcode,
    imageUrl: 'imageUrl' in updates ? (updates.imageUrl ?? undefined) : food.imageUrl,
    isFavorite: updates.isFavorite ?? food.isFavorite,
    calories: updates.calories ?? food.calories,
    protein: updates.protein ?? food.protein,
    carbs: updates.carbs ?? food.carbs,
    fat: updates.fat ?? food.fat,
    fiber: updates.fiber ?? food.fiber,
    micros: updates.micros ?? food.micros,
  };
  const nutrition = mealPlanNutritionSchema.safeParse({
    calories: next.calories,
    protein: next.protein,
    carbs: next.carbs,
    fat: next.fat,
    fiber: next.fiber,
  });
  const nonNegative = (text: string) => {
    const value = parseStrictLocalizedNumber(text, options.decimalSeparator);
    return value !== null && Number.isFinite(value) && value >= 0;
  };

  const valid =
    form.foodName.trim().length > 0 &&
    (['calories', 'protein', 'carbs', 'fat', 'fiber'] as const).every(
      (key) => form[key] === initial[key] || nonNegative(form[key])
    ) &&
    Object.values(form.micronutrients).every(
      (value) => value.trim() === '' || nonNegative(value)
    ) &&
    (isFull ||
      servingBasis === 'per_serving' ||
      (nutrition.success && isPlausibleMealPlanNutrition(nutrition.data)));
  const save = () => {
    if (!valid) {
      return;
    }

    onSaveDraft(updates);
    nested.closeAfterNested();
  };

  return (
    <FullScreenModal
      visible={visible}
      title={t('food.foodDetails.editFoodInfo')}
      onClose={discardGuard.requestClose}
      footer={<FormFooter label={t('common.save')} disabled={!valid} onPress={save} />}
    >
      <View className="gap-6 px-4 pt-6">
        {isFull ? (
          <FoodIdentityFields
            form={form}
            setField={setField}
            onScanPress={openScanner}
            onPickImage={image.pick}
            onRemoveImage={image.remove}
          />
        ) : (
          <FoodNameField
            form={form}
            setField={setField}
            maxLength={
              maxNameLength !== undefined ? Math.max(maxNameLength, food.name.length) : undefined
            }
          />
        )}
        <View>
          <Text className="mb-2 ml-1 text-sm font-medium text-text-secondary">
            {t('food.foodDetails.serving')}
          </Text>
          <Text className="ml-1 text-base text-text-primary">
            {servingBasis === 'per_serving'
              ? t('food.editFood.servingPerServing')
              : t('food.editFood.servingPer100g')}
          </Text>
        </View>
        <FoodNutritionFields form={form} setField={setField} />
        {(isFull ? valid : nutrition.success)
          ? renderNutritionNotice?.(next, (calories) =>
              setField(
                'calories',
                String(Math.round(toDisplay(calories) * 100) / 100).replace(
                  '.',
                  options.decimalSeparator
                )
              )
            )
          : null}
        {!valid ? (
          <Text className="text-sm text-status-error">
            {t('food.estimateReview.invalidNutrition')}
          </Text>
        ) : null}
      </View>
      <NestedModalScope closer={nested}>
        <DiscardChangesModal {...discardGuard.confirmationProps} />
      </NestedModalScope>
      {isFull ? scanner : null}
    </FullScreenModal>
  );
}
