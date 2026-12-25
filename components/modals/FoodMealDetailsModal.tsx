import { Pencil } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { FoodNutritionSectionCard } from '@/components/cards/FoodNutritionSectionCard';
import { FoodLogSummaryCard } from '@/components/nutrition/FoodLogSummaryCard';
import { getMealTypeLabel } from '@/components/nutrition/mealTypeOptions';
import { Button } from '@/components/theme/Button';
import type { MealType } from '@/database/models';
import Food, { type MicrosData } from '@/database/models/Food';
import NutritionLog from '@/database/models/NutritionLog';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import i18n from '@/lang/lang';
import { formatDisplayGrams } from '@/utils/formatDisplayWeight';
import { handleError } from '@/utils/handleError';
import { getMassUnitLabel } from '@/utils/unitConversion';

import { FoodMealTrackingDetailsModal } from './FoodMealTrackingDetailsModal';
import { FullScreenModal } from './FullScreenModal';

type LogEntry = {
  log: NutritionLog;
  food: Food | null;
  nutrients: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
    alcohol: number;
  };
  gramWeight: number;
  displayName: string;
  mealType: MealType;
};

type FoodMealDetailsModalProps = {
  visible: boolean;
  onClose: () => void;
  onSaved: () => void;
  entry: LogEntry | null;
};

export function FoodMealDetailsModal({
  visible,
  onClose,
  onSaved,
  entry,
}: FoodMealDetailsModalProps) {
  const nested = useCloseAfterNestedModals(onClose);
  const theme = useTheme();
  const { t } = useTranslation();
  const { units, intuitiveEatingMode, isAiConfigured } = useSettings();
  const [isEditing, setIsEditing] = useSubModalVisibility(visible);
  const [resolvedMicros, setResolvedMicros] = useState<{
    logId: string;
    micros: MicrosData;
  } | null>(null);

  useEffect(() => {
    if (!entry) {
      return;
    }

    let cancelled = false;
    const { log } = entry;
    log
      .getConsumedMicros()
      .then((micros) => {
        if (!cancelled) {
          setResolvedMicros({ logId: log.id, micros });
        }
      })
      .catch((error) => handleError(error, 'FoodMealDetailsModal.getConsumedMicros'));

    return () => {
      cancelled = true;
    };
  }, [entry]);

  if (!entry) {
    return null;
  }

  const { log, food, nutrients, gramWeight, displayName, mealType } = entry;
  const micros = resolvedMicros?.logId === log.id ? resolvedMicros.micros : {};

  const foodData = {
    name: displayName,
    category: food?.brand ?? getMealTypeLabel(mealType, t),
    calories: nutrients.calories,
    protein: nutrients.protein,
    carbs: nutrients.carbs,
    fat: nutrients.fat,
    source: food?.source as 'openfood' | 'usda' | 'local' | 'ai' | 'musclog' | 'cnf' | undefined,
  };

  const nutritionalData = {
    fiber: nutrients.fiber,
    sugar: micros.sugar ?? 0,
    saturatedFat: micros.saturatedFat ?? 0,
    sodium: micros.sodium ?? 0,
    alcohol: nutrients.alcohol,
    potassium: micros.potassium ?? 0,
    magnesium: micros.magnesium ?? 0,
    zinc: micros.zinc ?? 0,
  };

  const massUnit = getMassUnitLabel(units);
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const formattedGrams = formatDisplayGrams(locale, units, gramWeight);

  const nutriScore = log.loggedNutriscore || food?.nutriscore;
  const ecoScore = log.loggedEcoscore || food?.ecoscore;
  const novaGroup = log.loggedNovaGroup ?? food?.novaGroup;

  const handleSaved = () => {
    onSaved();
    nested.closeAfterNested();
  };

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('food.logDetails.title')}
      footer={
        <View className="pb-6">
          <Button
            label={t('food.actions.edit')}
            icon={Pencil}
            variant="accent"
            size="sm"
            width="full"
            onPress={() => setIsEditing(true)}
          />
        </View>
      }
    >
      <View style={{ padding: theme.spacing.padding.base }}>
        <FoodLogSummaryCard
          name={displayName}
          mealType={mealType}
          amount={formattedGrams}
          unit={massUnit}
          log={log}
        />

        <FoodNutritionSectionCard
          food={foodData}
          canEdit={false}
          mode="foodLog"
          nutritionalData={nutritionalData}
          servingSize={1}
          servingBasis="per_serving"
          isLoadingDetails={false}
          intuitiveMode={intuitiveEatingMode}
          showName={false}
          nutritionQuality={{
            nutriScore,
            ecoScore,
            novaGroup,
            labels: food?.labels,
          }}
          protein={nutrients.protein}
          useQualityAccordion={false}
        />
      </View>

      <NestedModalScope closer={nested}>
        {isEditing ? (
          <FoodMealTrackingDetailsModal
            visible
            food={food}
            foodLog={log}
            onClose={() => setIsEditing(false)}
            onFoodTracked={handleSaved}
            isAiEnabled={isAiConfigured}
          />
        ) : null}
      </NestedModalScope>
    </FullScreenModal>
  );
}
