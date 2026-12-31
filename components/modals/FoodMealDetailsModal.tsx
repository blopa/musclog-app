import { Pencil } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { FoodNutritionSectionCard } from '@/components/cards/FoodNutritionSectionCard';
import { BarcodeImage } from '@/components/nutrition/BarcodeImage';
import { FoodLogSummaryCard } from '@/components/nutrition/FoodLogSummaryCard';
import type { ResolvedLogEntry } from '@/components/nutrition/foodTypes';
import { getMealTypeLabel } from '@/components/nutrition/mealTypeOptions';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { barcodeSymbol } from '@/utils/barcodeSymbol';
import type { MicrosData } from '@/utils/microsData';

import { FoodMealTrackingDetailsModal } from './FoodMealTrackingDetailsModal';
import { FullScreenModal } from './FullScreenModal';

const EMPTY_MICROS: MicrosData = {};
const FOOD_SOURCES = ['openfood', 'usda', 'local', 'ai', 'musclog', 'cnf'] as const;
type FoodSource = (typeof FOOD_SOURCES)[number];

function narrowFoodSource(source: string | undefined): FoodSource | undefined {
  return FOOD_SOURCES.find((candidate) => candidate === source);
}

type FoodMealDetailsModalProps = {
  visible: boolean;
  onClose: () => void;
  onSaved: () => void;
  entry: ResolvedLogEntry | null;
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
  const { isAiConfigured } = useSettings();
  const [isEditing, setIsEditing] = useSubModalVisibility(visible);
  const { value: micros } = useKeyedAsync<string, MicrosData>(
    entry?.log.id ?? null,
    () => (entry ? entry.log.getConsumedMicros() : Promise.resolve(EMPTY_MICROS)),
    EMPTY_MICROS,
    { scope: 'FoodMealDetailsModal.getConsumedMicros' }
  );

  if (!entry) {
    return null;
  }

  const { log, food, nutrients, gramWeight, displayName } = entry;

  const foodData = {
    name: displayName,
    category: food?.brand ?? getMealTypeLabel(log.type, t),
    calories: nutrients.calories,
    protein: nutrients.protein,
    carbs: nutrients.carbs,
    fat: nutrients.fat,
    source: narrowFoodSource(food?.source),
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

  const nutriScore = log.loggedNutriscore || food?.nutriscore;
  const ecoScore = log.loggedEcoscore || food?.ecoscore;
  const novaGroup = log.loggedNovaGroup ?? food?.novaGroup;
  const barcode = barcodeSymbol(food?.barcode);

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
        <FoodLogSummaryCard name={displayName} grams={gramWeight} log={log} />

        <FoodNutritionSectionCard
          food={foodData}
          canEdit={false}
          mode="foodLog"
          nutritionalData={nutritionalData}
          servingSize={1}
          servingBasis="per_serving"
          isLoadingDetails={false}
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

        {barcode ? (
          <View className="mt-4 gap-3">
            <Text className="text-sm font-semibold text-text-secondary">
              {t('food.foodDetails.barcode')}
            </Text>
            <BarcodeImage symbol={barcode} />
          </View>
        ) : null}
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
