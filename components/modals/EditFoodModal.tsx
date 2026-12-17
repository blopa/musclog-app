import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { FoodIdentityFields } from '@/components/nutrition/FoodIdentityFields';
import { FoodNutritionFields } from '@/components/nutrition/FoodNutritionFields';
import { NamesYouUse } from '@/components/nutrition/NamesYouUse';
import { FormFooter } from '@/components/theme/FormFooter';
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
import { foodEditFields, foodEditUpdates } from '@/utils/foodEditForm';
import { handleError } from '@/utils/handleError';
import { getDecimalSeparator } from '@/utils/localizedDecimalInput';

import { DiscardChangesModal } from './DiscardChangesModal';
import { FullScreenModal } from './FullScreenModal';
import { useBarcodeCameraModal } from './useBarcodeCameraModal';

type EditFoodModalProps = {
  visible: boolean;
  food: Food;
  onClose: () => void;
  onSave?: (data: { foodId: string }) => void;
};

export default function EditFoodModal(props: EditFoodModalProps) {
  const session = useOpenSession(props.visible);

  return <EditFoodForm key={session} {...props} />;
}

function EditFoodForm({ visible, food, onClose, onSave }: EditFoodModalProps) {
  const { t, i18n } = useTranslation();
  const nested = useCloseAfterNestedModals(onClose);
  const { includeFiberInCarbs } = useSettings();
  const { energyUnit } = useEnergyUnit();
  const [isSaving, setIsSaving] = useSubModalState(visible, false);
  const editOptions = {
    decimalSeparator: getDecimalSeparator(i18n.resolvedLanguage ?? i18n.language),
    energyUnit,
    includeFiberInCarbs,
  };
  const [initial] = useState(() => foodEditFields(food, editOptions));
  const [form, setField] = useFormFields(() => initial);
  const isDirty = useFormBaseline(form, { resetKeys: [] });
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
      scrollable={false}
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
      <KeyboardAwareScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        bottomOffset={16}
      >
        <View className="gap-6 px-4 pb-40 pt-6">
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
      </KeyboardAwareScrollView>
      <NestedModalScope closer={nested}>
        <DiscardChangesModal {...discardGuard.confirmationProps} />
      </NestedModalScope>
      {scanner}
    </FullScreenModal>
  );
}
