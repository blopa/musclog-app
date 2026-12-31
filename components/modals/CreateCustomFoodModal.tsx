import { FormFooter } from 'platework/src/components/FormFooter';
import {
  getDecimalSeparator,
  parseLocalizedDecimalString,
} from 'platework/src/utils/localizedDecimalInput';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { LabelCapture } from '@/components/camera/useLiveLabelReader';
import { DraftOffer, DraftRestoredNotice } from '@/components/DraftRestoredNotice';
import { parseMicronutrientFormStringsToPartial } from '@/components/MicronutrientsExpandableSection';
import { FoodIdentityFields } from '@/components/nutrition/FoodIdentityFields';
import { FoodNutritionFields } from '@/components/nutrition/FoodNutritionFields';
import { FoodServingSection } from '@/components/nutrition/FoodServingSection';
import { FillWithAiButton, LabelCapturePanel } from '@/components/nutrition/LabelCapturePanel';
import { findLiveIds } from '@/database/findLiveIds';
import type { MealType } from '@/database/models';
import type Food from '@/database/models/Food';
import type FoodPortion from '@/database/models/FoodPortion';
import { FoodService } from '@/database/services/FoodService';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFoodImageField } from '@/hooks/useFoodImageField';
import { useFoodPortions } from '@/hooks/useFoodPortions';
import { useFormBaseline } from '@/hooks/useFormBaseline';
import { useFormDraft } from '@/hooks/useFormDraft';
import { useFormFields } from '@/hooks/useFormFields';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { useOpenSession } from '@/hooks/useOpenSession';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { manualEntryCarbsConvention, totalCarbsFromSource } from '@/utils/carbsConvention';
import { fromStoredImage, toStoredImage } from '@/utils/drafts/draftImages';
import { type FoodDraft, foodDraftSchema } from '@/utils/drafts/schemas';
import { displayToEnergyKcal, energyToDisplay } from '@/utils/energyUnit';
import { deleteFoodImage } from '@/utils/file';
import { BLANK_FOOD, type FoodFields, type FoodFormSetter } from '@/utils/foodFormFields';
import { handleError } from '@/utils/handleError';
import { labelFoodFields } from '@/utils/liveLabelFields';

import { DiscardChangesModal } from './DiscardChangesModal';
import { FoodMealTrackingDetailsModal } from './FoodMealTrackingDetailsModal';
import { FullScreenModal } from './FullScreenModal';
import { PortionSizesPickerModal } from './PortionSizesPickerModal';
import { useBarcodeCameraModal } from './useBarcodeCameraModal';

type NewCustomFoodModalProps = {
  visible: boolean;
  onClose: () => void;
  onSave?: (data: any) => void;
  trackFoodAfterSave?: boolean;
  isAiEnabled?: boolean;
  initialMealType?: MealType;
  initialName?: string;
  initialBarcode?: string;
  labelCapture?: LabelCapture;
  onReadLabelWithAi?: (photoUri: string) => void;
  onFoodTracked?: () => void;
  onFoodCreated?: (food: Food) => void;
  logDate?: Date;
};

export default function CreateCustomFoodModal(props: NewCustomFoodModalProps) {
  const session = useOpenSession(props.visible);

  return <CreateCustomFoodForm key={session} {...props} />;
}

function CreateCustomFoodForm({
  visible,
  onClose,
  onSave,
  trackFoodAfterSave = false,
  isAiEnabled = true,
  initialMealType,
  initialName,
  initialBarcode,
  labelCapture,
  onReadLabelWithAi,
  onFoodTracked,
  onFoodCreated,
  logDate,
}: NewCustomFoodModalProps) {
  const nested = useCloseAfterNestedModals(onClose);
  const { includeFiberInCarbs } = useSettings();
  const [isSaving, setIsSaving] = useState(false);
  const [createdFood, setCreatedFood] = useState<Food | null>(null);
  const [isFoodDetailsVisible, setIsFoodDetailsVisible] = useSubModalVisibility(visible);
  const [showPortionPicker, setShowPortionPicker] = useSubModalVisibility(visible);
  const { t, i18n } = useTranslation();
  const decimalSeparator = useMemo(
    () => getDecimalSeparator(i18n.resolvedLanguage ?? i18n.language),
    [i18n.resolvedLanguage, i18n.language]
  );
  const { energyUnit, fromDisplay, toDisplay } = useEnergyUnit();
  const [form, setField, setForm] = useFormFields<FoodFields>(() => ({
    ...BLANK_FOOD,
    ...(labelCapture
      ? labelFoodFields(labelCapture, {
          includeFiberInCarbs,
          decimalSeparator,
          energyToDisplay: toDisplay,
        })
      : null),
    foodName: initialName ?? '',
    barcode: initialBarcode ?? '',
  }));
  const {
    foodName,
    brand,
    description,
    barcode,
    imageUrl,
    isFavorite,
    calories,
    protein,
    carbs,
    fat,
    fiber,
    micronutrients,
    selectedPortionIds,
    nutritionBasis,
    servingName,
  } = form;
  const isDirty = useFormBaseline(form, { resetKeys: [] });
  const draftEnabled = !initialName && !initialBarcode && !labelCapture;
  const discardGuard = useDiscardGuard({
    visible,
    isDirty: isDirty && !draftEnabled,
    onDiscard: nested.closeAfterNested,
  });

  const { openScanner, scanner } = useBarcodeCameraModal(visible, (code) =>
    setField('barcode', code)
  );
  const setFoodField = setField as FoodFormSetter;
  const image = useFoodImageField({
    imageUrl,
    setImageUrl: (uri) => setField('imageUrl', uri),
  });

  const {
    portions,
    isLoading: isLoadingPortions,
    refresh: refreshPortions,
  } = useFoodPortions({
    mode: 'all',
    visible: visible,
    includeAllPortionSources: true,
  });

  const selectedPortionsOrdered = useMemo(() => {
    return selectedPortionIds
      .map((id) => portions.find((p) => p.id === id))
      .filter((p): p is FoodPortion => p != null);
  }, [selectedPortionIds, portions]);

  const restoreDraft = async (
    { image: storedImage, energyUnit: savedUnit, ...saved }: FoodDraft,
    canApply: () => boolean
  ) => {
    const portionIds = await findLiveIds('food_portions', saved.selectedPortionIds);
    if (!canApply()) {
      return;
    }

    const savedCalories = parseLocalizedDecimalString(saved.calories, decimalSeparator);

    setForm({
      ...saved,
      imageUrl: fromStoredImage(storedImage) ?? '',
      calories:
        savedUnit === energyUnit || !saved.calories
          ? saved.calories
          : String(
              Math.round(energyToDisplay(displayToEnergyKcal(savedCalories, savedUnit), energyUnit))
            ),
      micronutrients: { ...BLANK_FOOD.micronutrients, ...saved.micronutrients },
      selectedPortionIds: saved.selectedPortionIds.filter((id) => portionIds.has(id)),
    });
  };

  const { imageUrl: draftImageUrl, ...typedFields } = form;
  const draft = useFormDraft({
    kind: 'food',
    schema: foodDraftSchema,
    visible,
    enabled: draftEnabled,
    data: isDirty ? { ...typedFields, image: toStoredImage(draftImageUrl), energyUnit } : null,
    onRestore: restoreDraft,
  });

  const handleStartOver = async () => {
    draft.startOver();
    setForm(BLANK_FOOD);
    if (imageUrl) {
      await deleteFoodImage(imageUrl);
    }
  };

  const isSaveDisabled = !foodName.trim();

  const handleRemovePortion = (portionId: string) => {
    setField('selectedPortionIds', (previous) => previous.filter((id) => id !== portionId));
  };

  const handleSave = async () => {
    const foodData = {
      foodName,
      brand,
      barcode,
      imageUrl,
      isFavorite,
      calories:
        energyUnit === 'kcal'
          ? calories
          : String(
              Math.round(fromDisplay(parseLocalizedDecimalString(calories, decimalSeparator)))
            ),
      protein,
      carbs,
      fat,
      fiber,
      micronutrients,
    };

    if (trackFoodAfterSave || onFoodCreated) {
      setIsSaving(true);
      try {
        const micros = parseMicronutrientFormStringsToPartial(micronutrients, decimalSeparator);
        const parsedFiber = Math.max(0, parseLocalizedDecimalString(fiber, decimalSeparator));
        const nutrition = {
          calories: Math.max(
            0,
            fromDisplay(parseLocalizedDecimalString(calories, decimalSeparator))
          ),
          protein: Math.max(0, parseLocalizedDecimalString(protein, decimalSeparator)),
          carbs: totalCarbsFromSource(manualEntryCarbsConvention(includeFiberInCarbs), {
            carbs: Math.max(0, parseLocalizedDecimalString(carbs, decimalSeparator)),
            fiber: parsedFiber,
          }),
          fat: Math.max(0, parseLocalizedDecimalString(fat, decimalSeparator)),
          fiber: parsedFiber,
          micros,
        };

        let servingAmount = 100;
        let servingUnit = 'g';

        if (nutritionBasis === 'per_100g' && selectedPortionIds.length > 0) {
          const selectedPortion = portions.find((p) => selectedPortionIds.includes(p.id));
          if (selectedPortion?.gramWeight != null) {
            servingAmount = selectedPortion.gramWeight;
          }
        }

        const newFood = await FoodService.createCustomFood(
          foodName,
          nutrition,
          brand || undefined,
          servingAmount,
          servingUnit,
          description || undefined,
          {
            nutritionBasis,
            servingName:
              servingName.trim() || foodName.trim() || t('food.newCustomFood.oneServing'),
            selectedPortionIds,
            imageUrl: imageUrl || undefined,
            barcode: barcode.trim() || undefined,
            isFavorite,
            micros,
          }
        );
        draft.complete();

        if (onFoodCreated) {
          onFoodCreated(newFood);
          nested.closeAfterNested();
          return;
        }

        setCreatedFood(newFood);

        if (onSave) {
          onSave({ ...foodData, createdFood: newFood });
        }

        setIsFoodDetailsVisible(true);
      } catch (err) {
        handleError(err, 'CreateCustomFoodModal.handleSave', {
          snackbarMessage: t('food.newCustomFood.errorSaving'),
        });
      } finally {
        setIsSaving(false);
      }

      return;
    }

    if (onSave) {
      onSave({ ...foodData, nutritionBasis, servingName, selectedPortionIds });
    }

    draft.complete();
    onClose();
  };

  return (
    <>
      <FullScreenModal
        visible={visible}
        onClose={discardGuard.requestClose}
        title={t('food.newCustomFood.title')}
        fixedContent={labelCapture ? <LabelCapturePanel capture={labelCapture} /> : undefined}
        footer={
          <FormFooter
            label={t('food.newCustomFood.save')}
            disabled={isSaveDisabled || isSaving}
            loading={isSaving}
            onPress={handleSave}
          />
        }
      >
        <View className="gap-6 px-4 pt-6">
          {labelCapture?.photo && onReadLabelWithAi ? (
            <FillWithAiButton onPress={() => onReadLabelWithAi(labelCapture.photo!.uri)} />
          ) : null}
          <DraftOffer draft={draft} />
          {draft.restored ? <DraftRestoredNotice onStartOver={handleStartOver} /> : null}
          <FoodIdentityFields
            form={form}
            setField={setFoodField}
            onScanPress={openScanner}
            onPickImage={image.pick}
            onRemoveImage={image.remove}
          />
          <FoodServingSection
            form={form}
            setField={setField}
            portions={selectedPortionsOrdered}
            isLoading={isLoadingPortions}
            onRemovePortion={handleRemovePortion}
            onAddPortion={() => setShowPortionPicker(true)}
          />
          <FoodNutritionFields form={form} setField={setFoodField} />
        </View>
        <NestedModalScope closer={nested}>
          {isFoodDetailsVisible && createdFood ? (
            <FoodMealTrackingDetailsModal
              visible={isFoodDetailsVisible}
              onClose={() => {
                setIsFoodDetailsVisible(false);
                setCreatedFood(null);
                nested.closeAfterNested();
              }}
              food={createdFood}
              onFoodTracked={onFoodTracked}
              isAiEnabled={isAiEnabled}
              initialMealType={initialMealType}
              initialDate={logDate}
            />
          ) : null}
          <DiscardChangesModal {...discardGuard.confirmationProps} />
        </NestedModalScope>
        <PortionSizesPickerModal
          visible={showPortionPicker}
          onClose={() => setShowPortionPicker(false)}
          ownerType="food"
          onConfirm={async (selectedIds) => {
            setField('selectedPortionIds', selectedIds);
            await refreshPortions();
            setShowPortionPicker(false);
          }}
          selectedIds={selectedPortionIds}
        />
        {scanner}
      </FullScreenModal>
    </>
  );
}
