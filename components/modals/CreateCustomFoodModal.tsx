import {
  AlignLeft,
  Apple,
  BarChart,
  Battery,
  Beaker,
  Camera,
  Carrot,
  ChevronDown,
  Cookie,
  Droplet,
  Dumbbell,
  FlaskConical,
  Heart,
  IceCream,
  Leaf,
  Pencil,
  Pill,
  Scale,
  Shield,
  Stethoscope,
  Sun,
  TestTube,
  Thermometer,
  Trash2,
  Waves,
  Wine,
  X,
  Zap,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Pressable, Text, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { BarcodeInput } from '@/components/BarcodeInput';
import { DraftRestoredNotice } from '@/components/DraftRestoredNotice';
import { FilterTabs } from '@/components/FilterTabs';
import { MacroInput } from '@/components/MacroInput';
import { parseMicronutrientFormStringsToPartial } from '@/components/MicronutrientsExpandableSection';
import { NamesYouUseRow } from '@/components/nutrition/NamesYouUseRow';
import { NamesYouUseSheet } from '@/components/nutrition/NamesYouUseSheet';
import { SkinPressable } from '@/components/skin/SkinBox';
import { FormFooter } from '@/components/theme/FormFooter';
import { ListAddButton } from '@/components/theme/ListAddButton';
import { SkeletonLoader } from '@/components/theme/SkeletonLoader';
import { TextInput } from '@/components/theme/TextInput';
import { ToggleInput } from '@/components/theme/ToggleInput';
import { findLiveIds } from '@/database/findLiveIds';
import type { MealType } from '@/database/models';
import Food from '@/database/models/Food';
import FoodPortion from '@/database/models/FoodPortion';
import { FoodService } from '@/database/services/FoodService';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFoodAliases } from '@/hooks/useFoodAliases';
import { useFoodPortions } from '@/hooks/useFoodPortions';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useFormBaseline } from '@/hooks/useFormBaseline';
import { useFormDraft } from '@/hooks/useFormDraft';
import { useFormFields } from '@/hooks/useFormFields';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { useOpenSession } from '@/hooks/useOpenSession';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { manualEntryCarbsConvention, totalCarbsFromSource } from '@/utils/carbsConvention';
import { fromStoredImage, toStoredImage } from '@/utils/drafts/draftImages';
import { type FoodDraft, foodDraftSchema } from '@/utils/drafts/schemas';
import { displayToEnergyKcal, energyToDisplay } from '@/utils/energyUnit';
import { deleteFoodImage, saveFoodImage } from '@/utils/file';
import { foodEditFields, type FoodEditSource, foodEditUpdates } from '@/utils/foodEditForm';
import { getFoodPortionIconComponent } from '@/utils/foodPortionIcons';
import { pickAndCropImageFromGallery } from '@/utils/galleryImagePicker';
import { handleError } from '@/utils/handleError';
import {
  getDecimalSeparator,
  parseLocalizedDecimalString,
  sanitizeLocalizedDecimalInput,
} from '@/utils/localizedDecimalInput';
import { getMassUnitLabel, gramsToDisplay } from '@/utils/unitConversion';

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
  logDate?: Date;
  food?: Food;
};

export default function CreateCustomFoodModal(props: NewCustomFoodModalProps) {
  const session = useOpenSession(props.visible);

  return <CreateCustomFoodForm key={session} {...props} />;
}

const BLANK_MICRONUTRIENTS = {
  sugar: '',
  alcohol: '',
  monoFat: '',
  polyFat: '',
  monounsaturatedFat: '',
  saturatedFat: '',
  transFat: '',
  unsaturatedFat: '',
  zinc: '',
  vitaminK: '',
  vitaminC: '',
  vitaminB12: '',
  vitaminA: '',
  vitaminE: '',
  thiamin: '',
  selenium: '',
  vitaminB6: '',
  pantothenicAcid: '',
  niacin: '',
  calcium: '',
  iodine: '',
  molybdenum: '',
  vitaminD: '',
  manganese: '',
  magnesium: '',
  folicAcid: '',
  copper: '',
  iron: '',
  chromium: '',
  caffeine: '',
  cholesterol: '',
  phosphorus: '',
  chloride: '',
  folate: '',
  biotin: '',
  sodium: '',
  riboflavin: '',
  potassium: '',
};

type FoodFields = Omit<FoodDraft, 'image' | 'energyUnit' | 'micronutrients'> & {
  imageUrl: string;
  micronutrients: typeof BLANK_MICRONUTRIENTS;
};

type NumericField = 'calories' | 'protein' | 'carbs' | 'fat' | 'fiber';

const BLANK_FOOD: FoodFields = {
  foodName: '',
  brand: '',
  description: '',
  barcode: '',
  imageUrl: '',
  isFavorite: false,
  calories: '',
  protein: '',
  carbs: '',
  fat: '',
  fiber: '',
  micronutrients: BLANK_MICRONUTRIENTS,
  selectedPortionIds: [],
  nutritionBasis: 'per_100g',
  servingName: '',
};

function foodEditSource(food: Food): FoodEditSource {
  return {
    name: food.name,
    brand: food.brand,
    description: food.description,
    barcode: food.barcode,
    imageUrl: food.imageUrl,
    isFavorite: Boolean(food.isFavorite),
    calories: food.calories,
    protein: food.protein,
    carbs: food.carbs,
    fat: food.fat,
    fiber: food.fiber,
    micros: food.micros ?? {},
  };
}

function CreateCustomFoodForm({
  visible,
  onClose,
  onSave,
  trackFoodAfterSave = false,
  isAiEnabled = true,
  initialMealType,
  initialName,
  logDate,
  food,
}: NewCustomFoodModalProps) {
  const nested = useCloseAfterNestedModals(onClose);
  const theme = useTheme();
  const { units, includeFiberInCarbs } = useSettings();
  const [isSaving, setIsSaving] = useState(false);
  const [createdFood, setCreatedFood] = useState<Food | null>(null);
  const [isFoodDetailsVisible, setIsFoodDetailsVisible] = useSubModalVisibility(visible);
  const [microOpen, setMicroOpen] = useState(false);
  const [showPortionPicker, setShowPortionPicker] = useSubModalVisibility(visible);
  const { t, i18n } = useTranslation();
  const decimalSeparator = useMemo(
    () => getDecimalSeparator(i18n.resolvedLanguage ?? i18n.language),
    [i18n.resolvedLanguage, i18n.language]
  );
  const { energyUnit, unitLabel, fromDisplay } = useEnergyUnit();
  const isEdit = food !== undefined;
  const editOptions = { decimalSeparator, energyUnit, includeFiberInCarbs };
  const [initialEdit] = useState(() =>
    food ? foodEditFields(foodEditSource(food), editOptions) : null
  );
  const [form, setField, setForm] = useFormFields<FoodFields>(() =>
    food && initialEdit
      ? { ...BLANK_FOOD, ...initialEdit, nutritionBasis: food.resolvedNutritionBasis }
      : { ...BLANK_FOOD, foodName: initialName ?? '' }
  );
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
  const draftEnabled = !initialName && !isEdit;
  const originalImage = food?.imageUrl ?? '';
  const sessionImage = imageUrl && imageUrl !== originalImage ? imageUrl : undefined;
  const discardEdit = () => {
    if (isEdit && sessionImage) {
      void deleteFoodImage(sessionImage);
    }

    nested.closeAfterNested();
  };

  const discardGuard = useDiscardGuard({
    visible,
    isDirty: isDirty && !draftEnabled,
    onDiscard: discardEdit,
  });
  const aliasTarget = useMemo(() => (food ? { foodId: food.id } : null), [food]);
  const aliases = useFoodAliases(aliasTarget, visible);
  const [namesVisible, setNamesVisible] = useSubModalVisibility(visible);

  const { openScanner, scanner } = useBarcodeCameraModal(visible, (code) =>
    setField('barcode', code)
  );

  const {
    portions,
    isLoading: isLoadingPortions,
    refresh: refreshPortions,
  } = useFoodPortions({
    mode: 'all',
    visible: visible,
    includeAllPortionSources: true,
  });
  const { formatInteger } = useFormatAppNumber();

  const selectedPortionsOrdered = useMemo(() => {
    return selectedPortionIds
      .map((id) => portions.find((p) => p.id === id))
      .filter((p): p is FoodPortion => p != null);
  }, [selectedPortionIds, portions]);

  const restoreDraft = async ({ image, energyUnit: savedUnit, ...saved }: FoodDraft) => {
    const portionIds = await findLiveIds('food_portions', saved.selectedPortionIds);
    const savedCalories = parseLocalizedDecimalString(saved.calories, decimalSeparator);

    setForm({
      ...saved,
      imageUrl: fromStoredImage(image) ?? '',
      calories:
        savedUnit === energyUnit || !saved.calories
          ? saved.calories
          : String(
              Math.round(energyToDisplay(displayToEnergyKcal(savedCalories, savedUnit), energyUnit))
            ),
      micronutrients: { ...BLANK_MICRONUTRIENTS, ...saved.micronutrients },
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

  const handleSaveEdit = async (existing: Food, initial: NonNullable<typeof initialEdit>) => {
    setIsSaving(true);
    try {
      const updates = foodEditUpdates(foodEditSource(existing), initial, form, editOptions);
      if (Object.keys(updates).length > 0) {
        await FoodService.updateFood(existing.id, updates);
      }

      if ('imageUrl' in updates && originalImage) {
        await deleteFoodImage(originalImage);
      }

      onSave?.({ foodId: existing.id });
      nested.closeAfterNested();
    } catch (err) {
      handleError(err, 'CreateCustomFoodModal.handleSaveEdit', {
        snackbarMessage: t('food.newCustomFood.errorSaving'),
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSave = async () => {
    if (food && initialEdit) {
      await handleSaveEdit(food, initialEdit);

      return;
    }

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

    if (trackFoodAfterSave) {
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

  const handleNumericChange = (value: string, field: NumericField) => {
    setField(field, sanitizeLocalizedDecimalInput(value, decimalSeparator, 2));
  };

  const handleMicronutrientChange = (key: keyof typeof micronutrients, value: string) => {
    setField('micronutrients', (previous) => ({
      ...previous,
      [key]: sanitizeLocalizedDecimalInput(value, decimalSeparator, 2),
    }));
  };

  const handlePickImage = async () => {
    try {
      const croppedPath = await pickAndCropImageFromGallery();
      if (!croppedPath) {
        return;
      }

      const permanentUri = await saveFoodImage(croppedPath, sessionImage);
      setField('imageUrl', permanentUri);
    } catch (error) {
      handleError(error, 'CreateCustomFoodModal.handlePickImage', {
        snackbarMessage: t('food.newCustomFood.errorSaving'),
      });
    }
  };

  const handleRemoveImage = async () => {
    if (sessionImage) {
      await deleteFoodImage(sessionImage);
    }

    setField('imageUrl', '');
  };

  const micronutrientsData = [
    {
      key: 'sugar' as const,
      label: t('food.newCustomFood.sugar'),
      value: micronutrients.sugar,
      icon: IceCream,
      iconColor: theme.colors.status.pink,
      variant: 'accent' as const,
    },
    {
      key: 'alcohol' as const,
      label: t('food.newCustomFood.alcohol'),
      value: micronutrients.alcohol,
      icon: Wine,
      iconColor: theme.colors.status.indigo,
      variant: 'info' as const,
    },
    {
      key: 'monoFat' as const,
      label: t('food.newCustomFood.monounsatFat'),
      value: micronutrients.monoFat,
      icon: Droplet,
      iconColor: theme.colors.status.brandPale,
      variant: 'success' as const,
    },
    {
      key: 'polyFat' as const,
      label: t('food.newCustomFood.polyunsatFat'),
      value: micronutrients.polyFat,
      icon: Waves,
      iconColor: theme.colors.status.purple,
      variant: 'warning' as const,
    },
    {
      key: 'monounsaturatedFat' as const,
      label: t('food.newCustomFood.monounsatFat'),
      value: micronutrients.monounsaturatedFat,
      icon: Droplet,
      iconColor: theme.colors.accent.primary,
      variant: 'success' as const,
    },
    {
      key: 'saturatedFat' as const,
      label: 'Saturated Fat',
      value: micronutrients.saturatedFat,
      icon: Heart,
      iconColor: theme.colors.status.errorLight,
      variant: 'error' as const,
    },
    {
      key: 'transFat' as const,
      label: 'Trans Fat',
      value: micronutrients.transFat,
      icon: Zap,
      iconColor: theme.colors.status.amber,
      variant: 'warning' as const,
    },
    {
      key: 'unsaturatedFat' as const,
      label: 'Unsaturated Fat',
      value: micronutrients.unsaturatedFat,
      icon: Waves,
      iconColor: theme.colors.status.brandPale,
      variant: 'success' as const,
    },
    {
      key: 'zinc' as const,
      label: 'Zinc',
      value: micronutrients.zinc,
      icon: Shield,
      iconColor: theme.colors.status.brandPale,
      variant: 'default' as const,
    },
    {
      key: 'vitaminK' as const,
      label: 'Vitamin K',
      value: micronutrients.vitaminK,
      icon: Pill,
      iconColor: theme.colors.status.purpleLight,
      variant: 'accent' as const,
    },
    {
      key: 'vitaminC' as const,
      label: 'Vitamin C',
      value: micronutrients.vitaminC,
      icon: Sun,
      iconColor: theme.colors.status.amber,
      variant: 'warning' as const,
    },
    {
      key: 'vitaminB12' as const,
      label: 'Vitamin B12',
      value: micronutrients.vitaminB12,
      icon: Thermometer,
      iconColor: theme.colors.status.pink,
      variant: 'accent' as const,
    },
    {
      key: 'vitaminA' as const,
      label: 'Vitamin A',
      value: micronutrients.vitaminA,
      icon: Carrot,
      iconColor: theme.colors.status.amber,
      variant: 'warning' as const,
    },
    {
      key: 'vitaminE' as const,
      label: 'Vitamin E',
      value: micronutrients.vitaminE,
      icon: Leaf,
      iconColor: theme.colors.status.amber,
      variant: 'warning' as const,
    },
    {
      key: 'thiamin' as const,
      label: 'Thiamin',
      value: micronutrients.thiamin,
      icon: Pill,
      iconColor: theme.colors.status.indigo,
      variant: 'info' as const,
    },
    {
      key: 'selenium' as const,
      label: 'Selenium',
      value: micronutrients.selenium,
      icon: Beaker,
      iconColor: theme.colors.status.brandPale,
      variant: 'default' as const,
    },
    {
      key: 'vitaminB6' as const,
      label: 'Vitamin B6',
      value: micronutrients.vitaminB6,
      icon: Thermometer,
      iconColor: theme.colors.status.purpleLight,
      variant: 'accent' as const,
    },
    {
      key: 'pantothenicAcid' as const,
      label: 'Pantothenic Acid',
      value: micronutrients.pantothenicAcid,
      icon: Apple,
      iconColor: theme.colors.status.brandPale,
      variant: 'success' as const,
    },
    {
      key: 'niacin' as const,
      label: 'Niacin',
      value: micronutrients.niacin,
      icon: Pill,
      iconColor: theme.colors.status.indigo,
      variant: 'info' as const,
    },
    {
      key: 'calcium' as const,
      label: 'Calcium',
      value: micronutrients.calcium,
      icon: Battery,
      iconColor: theme.colors.status.brandPale,
      variant: 'default' as const,
    },
    {
      key: 'iodine' as const,
      label: 'Iodine',
      value: micronutrients.iodine,
      icon: TestTube,
      iconColor: theme.colors.status.purpleLight,
      variant: 'accent' as const,
    },
    {
      key: 'molybdenum' as const,
      label: 'Molybdenum',
      value: micronutrients.molybdenum,
      icon: Beaker,
      iconColor: theme.colors.status.brandPale,
      variant: 'default' as const,
    },
    {
      key: 'vitaminD' as const,
      label: 'Vitamin D',
      value: micronutrients.vitaminD,
      icon: Sun,
      iconColor: theme.colors.status.amber,
      variant: 'warning' as const,
    },
    {
      key: 'manganese' as const,
      label: 'Manganese',
      value: micronutrients.manganese,
      icon: Beaker,
      iconColor: theme.colors.status.brandPale,
      variant: 'default' as const,
    },
    {
      key: 'magnesium' as const,
      label: 'Magnesium',
      value: micronutrients.magnesium,
      icon: Battery,
      iconColor: theme.colors.status.brandPale,
      variant: 'default' as const,
    },
    {
      key: 'folicAcid' as const,
      label: 'Folic Acid',
      value: micronutrients.folicAcid,
      icon: Pill,
      iconColor: theme.colors.status.pink,
      variant: 'accent' as const,
    },
    {
      key: 'copper' as const,
      label: 'Copper',
      value: micronutrients.copper,
      icon: Battery,
      iconColor: theme.colors.status.amber,
      variant: 'warning' as const,
    },
    {
      key: 'iron' as const,
      label: 'Iron',
      value: micronutrients.iron,
      icon: Battery,
      iconColor: theme.colors.status.errorLight,
      variant: 'error' as const,
    },
    {
      key: 'chromium' as const,
      label: 'Chromium',
      value: micronutrients.chromium,
      icon: Beaker,
      iconColor: theme.colors.status.brandPale,
      variant: 'default' as const,
    },
    {
      key: 'caffeine' as const,
      label: 'Caffeine',
      value: micronutrients.caffeine,
      icon: Zap,
      iconColor: theme.colors.status.amber,
      variant: 'warning' as const,
    },
    {
      key: 'cholesterol' as const,
      label: 'Cholesterol',
      value: micronutrients.cholesterol,
      icon: Heart,
      iconColor: theme.colors.status.errorLight,
      variant: 'error' as const,
    },
    {
      key: 'phosphorus' as const,
      label: 'Phosphorus',
      value: micronutrients.phosphorus,
      icon: Battery,
      iconColor: theme.colors.status.brandPale,
      variant: 'default' as const,
    },
    {
      key: 'chloride' as const,
      label: 'Chloride',
      value: micronutrients.chloride,
      icon: TestTube,
      iconColor: theme.colors.status.brandPale,
      variant: 'default' as const,
    },
    {
      key: 'folate' as const,
      label: 'Folate',
      value: micronutrients.folate,
      icon: Pill,
      iconColor: theme.colors.accent.primary,
      variant: 'success' as const,
    },
    {
      key: 'biotin' as const,
      label: 'Biotin',
      value: micronutrients.biotin,
      icon: Stethoscope,
      iconColor: theme.colors.status.purpleLight,
      variant: 'accent' as const,
    },
    {
      key: 'sodium' as const,
      label: 'Sodium',
      value: micronutrients.sodium,
      icon: Battery,
      iconColor: theme.colors.status.brandPale,
      variant: 'default' as const,
    },
    {
      key: 'riboflavin' as const,
      label: 'Riboflavin',
      value: micronutrients.riboflavin,
      icon: Pill,
      iconColor: theme.colors.status.indigo,
      variant: 'info' as const,
    },
    {
      key: 'potassium' as const,
      label: 'Potassium',
      value: micronutrients.potassium,
      icon: Battery,
      iconColor: theme.colors.status.brandPale,
      variant: 'default' as const,
    },
  ];

  return (
    <>
      <FullScreenModal
        visible={visible}
        onClose={discardGuard.requestClose}
        scrollable={false}
        title={isEdit ? t('food.editFood.title') : t('food.newCustomFood.title')}
        footer={
          <FormFooter
            label={isEdit ? t('common.saveChanges') : t('food.newCustomFood.save')}
            disabled={isSaveDisabled || isSaving}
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
            {draft.restored ? <DraftRestoredNotice onStartOver={handleStartOver} /> : null}
            <TextInput
              label={t('food.newCustomFood.foodName')}
              value={foodName}
              onChangeText={(value) => setField('foodName', value)}
              placeholder={t('food.newCustomFood.foodNamePlaceholder')}
              icon={<Pencil size={theme.iconSize.md} color={theme.colors.text.tertiary} />}
              required
            />

            <BarcodeInput
              label={t('food.newCustomFood.barcode')}
              value={barcode}
              onChangeText={(value) => setField('barcode', value)}
              placeholder={t('food.newCustomFood.barcodePlaceholder')}
              onScanPress={openScanner}
            />

            <TextInput
              label={t('food.newCustomFood.brand')}
              value={brand}
              onChangeText={(value) => setField('brand', value)}
              placeholder={t('food.newCustomFood.brandPlaceholder')}
              icon={<Cookie size={theme.iconSize.md} color={theme.colors.text.tertiary} />}
            />

            <TextInput
              label={t('food.newCustomFood.description')}
              value={description}
              onChangeText={(value) => setField('description', value)}
              placeholder={t('food.newCustomFood.descriptionPlaceholder')}
              icon={<AlignLeft size={theme.iconSize.md} color={theme.colors.text.tertiary} />}
              multiline
            />

            <View>
              <Text className="mb-2 ml-1 text-sm font-medium text-text-secondary">
                {t('common.photo')}
              </Text>
              {imageUrl ? (
                <View className="relative h-48 w-full overflow-hidden rounded-card">
                  <Image source={{ uri: imageUrl }} className="h-full w-full" resizeMode="cover" />
                  <View className="absolute bottom-2 right-2 flex-row gap-2">
                    <SkinPressable
                      accessibilityRole="button"
                      accessibilityLabel={t('food.newCustomFood.addPhoto')}
                      onPress={handlePickImage}
                      style={{
                        width: 40,
                        height: 40,
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: theme.borderRadius.lg,
                        backgroundColor: theme.colors.background.tint,
                        borderWidth: theme.borderWidth.thin,
                        borderColor: theme.colors.border.default,
                      }}
                    >
                      <Camera size={theme.iconSize.sm} color={theme.colors.accent.primary} />
                    </SkinPressable>
                    <SkinPressable
                      accessibilityRole="button"
                      accessibilityLabel={t('common.delete')}
                      onPress={handleRemoveImage}
                      style={{
                        width: 40,
                        height: 40,
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: theme.borderRadius.lg,
                        backgroundColor: theme.colors.background.tint,
                        borderWidth: theme.borderWidth.thin,
                        borderColor: theme.colors.border.default,
                      }}
                    >
                      <Trash2 size={theme.iconSize.sm} color={theme.colors.status.error} />
                    </SkinPressable>
                  </View>
                </View>
              ) : (
                <SkinPressable
                  accessibilityRole="button"
                  accessibilityLabel={t('food.newCustomFood.addPhoto')}
                  onPress={handlePickImage}
                  className="h-32 w-full flex-col items-center justify-center rounded-card border-2 border-dashed border-ink/10 bg-ink/5"
                >
                  <Camera size={theme.iconSize.xl} color={theme.colors.text.tertiary} />
                  <Text className="mt-2 text-sm text-text-tertiary">
                    {t('food.newCustomFood.addPhoto')}
                  </Text>
                </SkinPressable>
              )}
            </View>

            <ToggleInput
              items={[
                {
                  key: 'favorite',
                  label: t('food.newCustomFood.addToFavorites'),
                  icon: (
                    <Heart
                      size={theme.iconSize.md}
                      color={
                        isFavorite ? theme.colors.status.errorLight : theme.colors.text.tertiary
                      }
                      fill={isFavorite ? theme.colors.status.errorLight : 'transparent'}
                    />
                  ),
                  value: isFavorite,
                  onValueChange: (value) => setField('isFavorite', value),
                },
              ]}
            />

            {isEdit ? (
              <NamesYouUseRow
                count={aliases.list?.entries.length ?? null}
                onEdit={() => setNamesVisible(true)}
              />
            ) : null}

            {isEdit ? (
              <View>
                <Text className="mb-2 ml-1 text-sm font-medium text-text-secondary">
                  {t('food.foodDetails.serving')}
                </Text>
                <Text className="ml-1 text-base text-text-primary">
                  {nutritionBasis === 'per_serving'
                    ? t('food.editFood.servingPerServing')
                    : t('food.editFood.servingPer100g')}
                </Text>
                <Text className="ml-1 mt-1 text-sm text-text-tertiary">
                  {t('food.editFood.servingLocked')}
                </Text>
              </View>
            ) : (
              <>
                <View>
                  <Text className="mb-2 ml-1 text-sm font-medium text-text-secondary">
                    {t('food.foodDetails.serving')}
                  </Text>
                  <FilterTabs
                    tabs={[
                      { id: 'per_100g', label: t('food.portions.100g') },
                      {
                        id: 'per_serving',
                        label: t('food.foodDetails.perServing'),
                      },
                    ]}
                    activeTab={nutritionBasis}
                    onTabChange={(id) =>
                      setField('nutritionBasis', id as FoodFields['nutritionBasis'])
                    }
                    showContainer={false}
                  />
                </View>

                {nutritionBasis === 'per_serving' ? (
                  <TextInput
                    label={t('food.foodDetails.servingName')}
                    value={servingName}
                    onChangeText={(value) => setField('servingName', value)}
                    placeholder={t('food.foodDetails.servingNamePlaceholder')}
                  />
                ) : null}

                <View>
                  <Text className="mb-2 ml-1 text-sm font-medium text-text-secondary">
                    {t('food.newCustomFood.portionSizes')}
                  </Text>
                  {isLoadingPortions ? (
                    <SkeletonLoader width="100%" height={56} borderRadius={theme.borderRadius.lg} />
                  ) : (
                    <View
                      style={{
                        gap: theme.spacing.gap.base,
                      }}
                    >
                      {selectedPortionsOrdered.length === 0 ? (
                        <Text className="mb-1 ml-1 text-sm text-text-tertiary">
                          {t('food.newCustomFood.selectPortionSizes')}
                        </Text>
                      ) : null}
                      {selectedPortionsOrdered.map((portion) => {
                        const IconComponent = getFoodPortionIconComponent(portion.icon) ?? Scale;
                        const displayWeight =
                          portion.gramWeight != null
                            ? gramsToDisplay(portion.gramWeight, units)
                            : null;
                        const gramsLabel =
                          displayWeight != null ? formatInteger(Math.round(displayWeight)) : null;
                        const massUnit = getMassUnitLabel(units);
                        return (
                          <View
                            key={portion.id}
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              borderRadius: theme.borderRadius.lg,
                              borderWidth: 1,
                              borderColor: theme.colors.background.ink20,
                              backgroundColor: theme.colors.background.primary,
                              paddingHorizontal: theme.spacing.padding.md,
                              paddingVertical: theme.spacing.padding.sm,
                              gap: theme.spacing.gap.sm,
                            }}
                          >
                            <View
                              style={{
                                width: 44,
                                height: 44,
                                flexShrink: 0,
                                borderRadius: theme.borderRadius.md,
                                backgroundColor: theme.colors.accent.primary10,
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <IconComponent
                                size={theme.iconSize.md}
                                color={theme.colors.accent.primary}
                              />
                            </View>
                            <Text
                              className="min-w-0 flex-1 text-base font-medium text-text-primary"
                              numberOfLines={2}
                            >
                              {portion.name}
                            </Text>
                            <View
                              style={{
                                flexShrink: 0,
                                borderRadius: theme.borderRadius.full,
                                backgroundColor: theme.colors.accent.primary,
                                paddingHorizontal: theme.spacing.padding.sm,
                                paddingVertical: theme.spacing.padding.xs,
                              }}
                            >
                              <Text
                                style={{
                                  fontSize: theme.typography.fontSize.sm,
                                  fontWeight: theme.typography.fontWeight.semibold,
                                  color: theme.colors.text.primary,
                                }}
                              >
                                {displayWeight != null
                                  ? `(${gramsLabel}${massUnit})`
                                  : t('food.foodDetails.namedServing')}
                              </Text>
                            </View>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={t('food.newCustomFood.removePortion')}
                              hitSlop={12}
                              style={{ flexShrink: 0 }}
                              onPress={() => handleRemovePortion(portion.id)}
                            >
                              <X size={theme.iconSize.md} color={theme.colors.text.tertiary} />
                            </Pressable>
                          </View>
                        );
                      })}
                      <ListAddButton
                        disabled={isLoadingPortions}
                        onPress={() => setShowPortionPicker(true)}
                        label={
                          selectedPortionIds.length === 0
                            ? t('food.newCustomFood.addPortionSizes')
                            : t('food.newCustomFood.addAnotherPortion')
                        }
                      />
                    </View>
                  )}
                </View>
              </>
            )}

            <View className="flex-row items-center gap-2">
              <BarChart size={theme.iconSize.lg} color={theme.colors.accent.primary} />
              <Text className="text-xl font-bold text-text-primary">
                {t('food.newCustomFood.macronutrients')}
              </Text>
            </View>

            <Text className="text-sm text-text-secondary">
              {includeFiberInCarbs
                ? t('food.newCustomFood.carbsHintTotal')
                : t('food.newCustomFood.carbsHintNet')}
            </Text>

            <MacroInput
              label={t('food.newCustomFood.calories')}
              value={calories}
              onChange={(value) => handleNumericChange(value, 'calories')}
              allowDecimals
              topRightElement={
                <View
                  className="rounded-full px-2"
                  style={{
                    paddingVertical: theme.spacing.padding.xsHalf,
                    backgroundColor: theme.colors.accent.primary10,
                  }}
                >
                  <Text className="text-xs font-medium text-accent-primary">{unitLabel}</Text>
                </View>
              }
              variant="default"
              size="full"
            />

            <View className="flex-row flex-wrap gap-4">
              <MacroInput
                label={t('food.newCustomFood.protein')}
                value={protein}
                onChange={(value) => handleNumericChange(value, 'protein')}
                allowDecimals
                topRightElement={
                  <Dumbbell size={theme.iconSize.sm} color={theme.colors.status.brandBright} />
                }
                variant="success"
                size="half"
              />
              <MacroInput
                label={
                  includeFiberInCarbs
                    ? t('food.newCustomFood.carbsTotal')
                    : t('food.newCustomFood.carbsNet')
                }
                value={carbs}
                onChange={(value) => handleNumericChange(value, 'carbs')}
                allowDecimals
                topRightElement={
                  <Cookie size={theme.iconSize.sm} color={theme.colors.status.amber} />
                }
                variant="warning"
                size="half"
              />
              <MacroInput
                label={t('food.newCustomFood.fat')}
                value={fat}
                onChange={(value) => handleNumericChange(value, 'fat')}
                allowDecimals
                topRightElement={
                  <Droplet size={theme.iconSize.sm} color={theme.colors.status.errorLight} />
                }
                variant="error"
                size="half"
              />
              <MacroInput
                label={t('food.newCustomFood.fiber')}
                value={fiber}
                onChange={(value) => handleNumericChange(value, 'fiber')}
                allowDecimals
                topRightElement={
                  <Leaf size={theme.iconSize.sm} color={theme.colors.status.purpleLight} />
                }
                variant="accent"
                size="half"
              />
            </View>

            <View>
              <Pressable
                className="flex-row items-center justify-between py-4"
                onPress={() => setMicroOpen(!microOpen)}
              >
                <View className="flex-row items-center gap-2">
                  <FlaskConical size={theme.iconSize.lg} color={theme.colors.accent.primary} />
                  <Text className="text-xl font-bold text-text-primary">
                    {t('food.newCustomFood.micronutrients')}
                  </Text>
                </View>
                <ChevronDown
                  size={theme.iconSize.lg}
                  color={theme.colors.text.tertiary}
                  style={{
                    transform: [{ rotate: microOpen ? '180deg' : '0deg' }],
                  }}
                />
              </Pressable>

              {microOpen ? (
                <View className="flex-row flex-wrap gap-4">
                  {micronutrientsData.map((nutrient) => (
                    <MacroInput
                      key={nutrient.key}
                      label={nutrient.label}
                      value={nutrient.value}
                      onChange={(value: string) => handleMicronutrientChange(nutrient.key, value)}
                      allowDecimals
                      topRightElement={
                        <nutrient.icon size={theme.iconSize.sm} color={nutrient.iconColor} />
                      }
                      variant={nutrient.variant}
                      size="half"
                    />
                  ))}
                </View>
              ) : null}
            </View>
          </View>
        </KeyboardAwareScrollView>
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
              isAiEnabled={isAiEnabled}
              initialMealType={initialMealType}
              initialDate={logDate}
            />
          ) : null}
          {aliasTarget ? (
            <NamesYouUseSheet
              visible={namesVisible}
              onClose={() => setNamesVisible(false)}
              target={aliasTarget}
              aliases={aliases}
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
