import { LinearGradient } from 'expo-linear-gradient';
import { AlertCircle, AlertTriangle, Edit3 } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { SkinBox, SkinPressable, useSkinInk } from '@/components/skin/SkinBox';
import { useSurfaceColor } from '@/context/SurfaceColorContext';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { addOpacityToHex } from '@/theme';

import { AdditionalNutritionCard } from './AdditionalNutritionCard';
import { FoodInfoCard } from './FoodInfoCard';
import { InfoCard } from './InfoCard';
import { IngredientListModal, MealIngredient } from './IngredientListModal';
import {
  hasNutritionQualityData,
  type NutritionQualityInput,
  resolveNutritionLabels,
} from './nutritionQuality';
import { NutritionQualityData } from './NutritionQualityData';

export type { MealIngredient };

const ACCORDION_COLLAPSED_HEIGHT = 110;

const FADE_STOP_DP = { clear: 0, half: 10, most: 30, nearly: 52, opaque: 72 } as const;
const fadeLocation = (dp: number) => dp / ACCORDION_COLLAPSED_HEIGHT;

type FoodData = {
  name: string;
  category: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  source?: 'openfood' | 'usda' | 'local' | 'ai' | 'musclog' | 'cnf';
};

type NutritionalData = {
  fiber: number;
  sugar?: number;
  saturatedFat: number;
  sodium: number;
  alcohol?: number;
  potassium?: number;
  magnesium?: number;
  zinc?: number;
};

export type FoodDetailsNutritionSectionMode =
  'meal' | 'foodLog' | 'food' | 'externalProduct' | null;

type FoodNutritionSectionProps = {
  food: FoodData;
  canEdit: boolean;
  showIncompleteWarning?: boolean;
  mode: FoodDetailsNutritionSectionMode;
  onEditPress?: () => void;
  nutritionalData: NutritionalData;
  servingSize: number;
  servingBasis?: 'per_100g' | 'per_serving';
  isLoadingDetails: boolean;
  protein?: number;
  onTryAnotherSource?: () => void;
  isRefetchingSource?: boolean;
  alternateSourceNotFound?: boolean;
  caloriesTooLowWarning?: {
    inferredCalories: number;
    onAccept: () => void;
  };
  intuitiveMode?: boolean;
  showName?: boolean;
  useQualityAccordion?: boolean;
  ingredients?: MealIngredient[];
  nutritionQuality?: NutritionQualityInput;
};

export function FoodNutritionSectionCard({
  food,
  canEdit,
  mode,
  onEditPress,
  nutritionalData,
  servingSize,
  servingBasis = 'per_100g',
  isLoadingDetails,
  protein,
  showIncompleteWarning = false,
  onTryAnotherSource,
  isRefetchingSource = false,
  alternateSourceNotFound = false,
  caloriesTooLowWarning,
  intuitiveMode = false,
  showName = true,
  ingredients,
  nutritionQuality,
  useQualityAccordion = true,
}: FoodNutritionSectionProps) {
  const theme = useTheme();
  const warningInk = useSkinInk('warning');
  const surfaceColor = useSurfaceColor();
  const { t } = useTranslation();
  const { formatRoundedDecimal } = useFormatAppNumber();
  const { toDisplay, unitLabel } = useEnergyUnit();
  const [ingredientsModalVisible, setIngredientsModalVisible] = useState(false);
  const [nutritionExpanded, setNutritionExpanded] = useState(false);

  const scaleFactor = servingBasis === 'per_serving' ? servingSize : servingSize / 100;
  const resolvedLabels = resolveNutritionLabels({
    labels: nutritionQuality?.labels,
    protein: protein ?? food.protein,
    carbs: food.carbs,
    fiber: (nutritionalData.fiber ?? 0) * scaleFactor,
    calories: food.calories,
  });

  const highProtein = resolvedLabels?.highProtein === true;
  const highFiber = resolvedLabels?.highFiber === true;

  const additionalRows = [
    { key: 'fiber', label: t('food.macros.fiber'), value: nutritionalData.fiber },
    { key: 'sugar', label: t('food.foodDetails.sugars'), value: nutritionalData.sugar },
    {
      key: 'saturatedFat',
      label: t('food.foodDetails.saturatedFat'),
      value: nutritionalData.saturatedFat,
    },
    { key: 'sodium', label: t('food.foodDetails.salt'), value: nutritionalData.sodium },
    { key: 'alcohol', label: t('food.macros.alcohol'), value: nutritionalData.alcohol },
    {
      key: 'potassium',
      label: t('food.foodDetails.potassium'),
      value: nutritionalData.potassium,
      unit: 'mg',
    },
    {
      key: 'magnesium',
      label: t('food.foodDetails.magnesium'),
      value: nutritionalData.magnesium,
      unit: 'mg',
    },
    {
      key: 'zinc',
      label: t('food.foodDetails.zinc'),
      value: nutritionalData.zinc,
      unit: 'mg',
      decimals: 2,
    },
  ].flatMap(({ key, label, value = 0, unit = 'g', decimals = 1 }) => {
    if (!(value > 0)) {
      return [];
    }

    const scaled = value * scaleFactor * (unit === 'mg' ? 1000 : 1);

    return [
      {
        key,
        label,
        value: `${intuitiveMode ? '0' : formatRoundedDecimal(scaled, decimals)}${unit}`,
      },
    ];
  });

  const showEditButton = canEdit && mode !== 'meal' && onEditPress != null;
  const showAdditionalNutrition = mode !== 'meal' && additionalRows.length > 0;
  const hasQualityData =
    (nutritionQuality != null &&
      hasNutritionQualityData({
        ...nutritionQuality,
        labels: resolvedLabels,
      })) ||
    highProtein ||
    highFiber;
  const hasExpandableNutritionContent = showAdditionalNutrition || hasQualityData;

  const effectivelyUseAccordion =
    useQualityAccordion && (hasQualityData || additionalRows.length > 2);

  const showLoadingOnly = isLoadingDetails && (mode === 'externalProduct' || mode === null);

  const renderSourceStatus = () => {
    if (!(onTryAnotherSource || isRefetchingSource || alternateSourceNotFound)) {
      return null;
    }

    if (isRefetchingSource) {
      return (
        <View className="mt-3 items-center justify-center py-14">
          <View style={{ transform: [{ scale: 2.25 }] }}>
            <ActivityIndicator size="large" color={theme.colors.accent.primary} />
          </View>
        </View>
      );
    }

    if (alternateSourceNotFound) {
      return (
        <View className="mt-3">
          <InfoCard
            variant="warning"
            icon={AlertCircle}
            label={t('food.foodDetails.zeroMacrosNotFoundTitle')}
            message={t('food.foodDetails.zeroMacrosNotFoundBody')}
            expandable={false}
            size="sm"
          />
        </View>
      );
    }

    return (
      <View className="mt-3 gap-2">
        <InfoCard
          variant="warning"
          icon={AlertCircle}
          label={t('food.foodDetails.zeroMacrosBannerTitle')}
          message={t('food.foodDetails.zeroMacrosWarningBody')}
          expandable={false}
          size="sm"
        />
        <Pressable
          accessibilityRole="button"
          onPress={onTryAnotherSource}
          hitSlop={8}
          className="self-start"
        >
          <Text className="text-xs font-semibold" style={{ color: theme.colors.status.warning }}>
            {t('food.foodDetails.tryAnotherSource')}
          </Text>
        </Pressable>
      </View>
    );
  };

  return (
    <View className="mt-6">
      <View className="relative">
        <FoodInfoCard
          food={food}
          intuitiveMode={intuitiveMode}
          showName={showName}
          reserveActionSpace={showEditButton}
          onInfoPress={
            ingredients && ingredients.length > 0
              ? () => setIngredientsModalVisible(true)
              : undefined
          }
        />
        {showEditButton ? (
          <SkinPressable
            accessibilityRole="button"
            accessibilityLabel={t('common.edit')}
            onPress={onEditPress}
            className="absolute bottom-3 right-3 z-10 h-9 w-9 items-center justify-center rounded-full bg-bg-tint"
            style={{
              elevation: 2,
              shadowColor: theme.colors.text.onAccent,
              shadowOffset: { width: 0, height: 1 },
              shadowOpacity: 0.2,
              shadowRadius: 2,
            }}
          >
            <Edit3 size={theme.iconSize.sm} color={theme.colors.text.secondary} />
          </SkinPressable>
        ) : null}
      </View>

      {ingredients && ingredients.length > 0 ? (
        <IngredientListModal
          visible={ingredientsModalVisible}
          onClose={() => setIngredientsModalVisible(false)}
          ingredients={ingredients}
          intuitiveMode={intuitiveMode}
        />
      ) : null}

      {showIncompleteWarning ? (
        <SkinBox
          tone="warning"
          className="mt-3 flex-row items-center gap-2 rounded-control border px-3 py-2"
          style={{
            borderColor: theme.colors.status.warning50,
            backgroundColor: theme.colors.status.warning10,
          }}
        >
          <AlertTriangle
            size={theme.iconSize.sm}
            color={warningInk ?? theme.colors.status.warning}
          />
          <Text className="flex-1 text-xs text-text-secondary">
            {t('food.foodDetails.incompleteNutritionWarning')}
          </Text>
        </SkinBox>
      ) : null}

      {renderSourceStatus()}

      {caloriesTooLowWarning ? (
        <View className="mt-3 gap-2">
          <InfoCard
            variant="warning"
            icon={AlertCircle}
            label={t('food.foodDetails.caloriesTooLowTitle')}
            message={t('food.foodDetails.caloriesTooLowBody', {
              inferred: `${formatRoundedDecimal(toDisplay(caloriesTooLowWarning.inferredCalories), 1)} ${unitLabel}`,
            })}
            expandable={false}
            size="sm"
          />
          <Pressable
            accessibilityRole="button"
            onPress={caloriesTooLowWarning.onAccept}
            hitSlop={8}
            className="self-start"
          >
            <Text className="text-xs font-semibold" style={{ color: theme.colors.status.warning }}>
              {t('food.foodDetails.caloriesTooLowAction', {
                inferred: `${formatRoundedDecimal(toDisplay(caloriesTooLowWarning.inferredCalories), 1)} ${unitLabel}`,
              })}
            </Text>
          </Pressable>
        </View>
      ) : null}

      <View style={{ overflow: 'hidden' }}>
        <View
          style={
            effectivelyUseAccordion && !nutritionExpanded
              ? { maxHeight: ACCORDION_COLLAPSED_HEIGHT, overflow: 'hidden' }
              : undefined
          }
        >
          {nutritionQuality || highProtein || highFiber ? (
            <NutritionQualityData
              nutriScore={nutritionQuality?.nutriScore}
              ecoScore={nutritionQuality?.ecoScore}
              novaGroup={nutritionQuality?.novaGroup}
              labels={resolvedLabels}
            />
          ) : null}

          {showAdditionalNutrition ? (
            <AdditionalNutritionCard
              title={t('food.foodDetails.additionalNutrition')}
              rows={additionalRows}
              blurValues={intuitiveMode}
              loadingLabel={isLoadingDetails ? t('food.foodDetails.loadingMoreDetails') : undefined}
            />
          ) : null}

          {!showAdditionalNutrition && showLoadingOnly ? (
            <AdditionalNutritionCard loadingLabel={t('food.foodDetails.loadingDetails')} />
          ) : null}
        </View>

        {effectivelyUseAccordion && !nutritionExpanded && hasExpandableNutritionContent ? (
          <>
            {/*
              This overlay hides clipped content by painting over it, which only works while the
              content below composites in normal 2D draw order. Android renders an `elevation`
              view in a separate Z pass that can paint above a later, non-elevated sibling — so
              nothing inside the collapsed preview may use `elevation` (see NutritionQualityData,
              whose score badges deliberately use iOS shadow props without it).
            */}
            <LinearGradient
              colors={[
                addOpacityToHex(surfaceColor, 0),
                addOpacityToHex(surfaceColor, 0.5),
                addOpacityToHex(surfaceColor, 0.78),
                addOpacityToHex(surfaceColor, 0.94),
                surfaceColor,
              ]}
              locations={[
                fadeLocation(FADE_STOP_DP.clear),
                fadeLocation(FADE_STOP_DP.half),
                fadeLocation(FADE_STOP_DP.most),
                fadeLocation(FADE_STOP_DP.nearly),
                fadeLocation(FADE_STOP_DP.opaque),
              ]}
              style={{
                bottom: 0,
                height: ACCORDION_COLLAPSED_HEIGHT,
                left: 0,
                position: 'absolute',
                right: 0,
                zIndex: 10,
              }}
              pointerEvents="none"
            />
            <Pressable
              onPress={() => setNutritionExpanded(true)}
              hitSlop={12}
              className="items-center py-1"
              style={{ bottom: 0, left: 0, position: 'absolute', right: 0, zIndex: 10 }}
            >
              <Text
                className="text-xs font-semibold"
                style={{ color: theme.colors.accent.primary }}
              >
                {t('food.foodDetails.showMoreNutrition')}
              </Text>
            </Pressable>
          </>
        ) : null}
      </View>
    </View>
  );
}
