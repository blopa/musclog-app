import {
  Droplet,
  EggFried,
  Flame,
  type LucideIcon,
  Pencil,
  Plus,
  Scale,
  Wheat,
  Zap,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { type ResolvedLogEntry, sumNutrients } from '@/components/nutrition/foodTypes';
import { Button } from '@/components/theme/Button';
import { IconButton } from '@/components/theme/IconButton';
import {
  NutritionService,
  scaleMealNutritionLogsToTotalGrams,
} from '@/database/services/NutritionService';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useIsCramped } from '@/hooks/useIsCramped';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import i18n from '@/lang/lang';
import { confirmHaptic } from '@/utils/feedbackHaptics';
import { formatDisplayGrams } from '@/utils/formatDisplayWeight';
import { handleError } from '@/utils/handleError';
import { portionIncreaseSubject } from '@/utils/portionIncrease';
import { getMassUnitLabel } from '@/utils/unitConversion';

import { FoodMealTrackingDetailsModal } from './FoodMealTrackingDetailsModal';
import { FullScreenModal } from './FullScreenModal';
import { IncreasePortionSheet } from './IncreasePortionSheet';
import { ScaleMealPortionModal } from './ScaleMealPortionModal';

type MealGroupDetailsModalProps = {
  visible: boolean;
  onClose: () => void;
  onSaved: () => void;
  mealName: string;
  entries: ResolvedLogEntry[];
  totalNutrients: { calories: number; protein: number; carbs: number; fat: number };
};

function MacroRow({
  icon: Icon,
  label,
  value,
  unit,
  energy = false,
}: {
  icon: LucideIcon;
  label: string;
  value: number;
  unit: string;
  energy?: boolean;
}) {
  const theme = useTheme();
  const { formatRoundedDecimal } = useFormatAppNumber();
  const { formatEnergy } = useEnergyUnit();

  return (
    <View className="flex-row items-center gap-2">
      <Icon size={14} color={theme.colors.text.secondary} />
      <Text className="flex-1 text-sm text-text-secondary">{label}</Text>
      <Text className="text-sm font-semibold text-text-primary">
        {energy ? formatEnergy(value) : formatRoundedDecimal(value, 1)} {unit}
      </Text>
    </View>
  );
}

export function MealGroupDetailsModal({
  visible,
  onClose,
  onSaved,
  mealName,
  entries,
  totalNutrients,
}: MealGroupDetailsModalProps) {
  const nested = useCloseAfterNestedModals(onClose);
  const theme = useTheme();
  const { t } = useTranslation();
  const { units, intuitiveEatingMode, isAiConfigured } = useSettings();
  const isCramped = useIsCramped();
  const [editingEntry, setEditingEntry] = useSubModalState<ResolvedLogEntry | null>(visible, null);
  const [increasingEntry, setIncreasingEntry] = useSubModalState<ResolvedLogEntry | null>(
    visible,
    null
  );
  const [isScaling, setIsScaling] = useSubModalVisibility(visible);
  const { formatRoundedDecimal } = useFormatAppNumber();
  const { formatEnergy, unitLabel } = useEnergyUnit();
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const massUnit = getMassUnitLabel(units);
  const totalGrams = entries.reduce((sum, entry) => sum + entry.gramWeight, 0);

  const handleSaved = () => {
    onSaved();
    nested.closeAfterNested();
  };

  const handleScale = async (newTotalGrams: number) => {
    try {
      await scaleMealNutritionLogsToTotalGrams(entries, newTotalGrams);
    } catch (error) {
      handleError(error, 'MealGroupDetailsModal.scale', {
        snackbarMessage: t('food.actions.scaleMealPortionError'),
      });
      return;
    }

    confirmHaptic();
    handleSaved();
  };

  const handleIncrease = async (added: number) => {
    if (!increasingEntry) {
      return;
    }

    try {
      await NutritionService.increaseNutritionLogAmount(increasingEntry.log.id, added);
    } catch (error) {
      handleError(error, 'MealGroupDetailsModal.increase', {
        snackbarMessage: t('food.increasePortion.error', { name: increasingEntry.displayName }),
      });
      throw error;
    }

    confirmHaptic();
    setIncreasingEntry(null);
    onSaved();
  };

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={mealName}
      footer={
        totalGrams > 0 ? (
          <View className="pb-6">
            <Button
              label={t('food.actions.scaleMealPortion')}
              icon={Scale}
              variant="accent"
              size="sm"
              width="full"
              onPress={() => setIsScaling(true)}
            />
          </View>
        ) : undefined
      }
    >
      <View style={{ padding: theme.spacing.padding.base }}>
        <GenericCard variant="raised">
          <View className="p-5">
            <Text className="mb-4 text-xs font-medium text-text-secondary">
              {t('food.mealGroup.totalNutrients')}
            </Text>
            <View className="gap-2">
              <MacroRow
                icon={Flame}
                label={t('food.calories')}
                value={totalNutrients.calories}
                unit={unitLabel}
                energy
              />
              <MacroRow
                icon={Zap}
                label={t('food.macros.protein')}
                value={totalNutrients.protein}
                unit="g"
              />
              <MacroRow
                icon={Wheat}
                label={t('food.macros.carbs')}
                value={totalNutrients.carbs}
                unit="g"
              />
              <MacroRow
                icon={Droplet}
                label={t('food.macros.fat')}
                value={totalNutrients.fat}
                unit="g"
              />
            </View>
          </View>
        </GenericCard>

        <Text className="mb-3 mt-6 text-xs font-medium text-text-secondary">
          {t('food.mealGroup.ingredients')}
        </Text>

        <View className="gap-3">
          {entries.map((entry) => {
            const formattedGrams = formatDisplayGrams(locale, units, entry.gramWeight);

            const canIncrease = portionIncreaseSubject(entry.log, entry.gramWeight) !== null;

            return (
              <GenericCard key={entry.log.id} variant="flat">
                <View className="flex-row items-center">
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setEditingEntry(entry)}
                    className={`min-w-0 flex-1 flex-row items-center gap-3 py-4 pl-4 ${canIncrease ? 'pr-2' : 'pr-4'}`}
                    style={({ pressed }) => (pressed ? { opacity: 0.85 } : null)}
                  >
                    {isCramped ? null : (
                      <View
                        className="h-9 w-9 items-center justify-center rounded-control"
                        style={{ backgroundColor: theme.colors.accent.primary10 }}
                      >
                        <EggFried size={18} color={theme.colors.accent.primary} />
                      </View>
                    )}

                    <View className="min-w-0 flex-1">
                      <Text className="text-sm font-semibold text-text-primary" numberOfLines={1}>
                        {entry.displayName}
                      </Text>
                      <Text className="text-xs text-text-secondary">
                        {intuitiveEatingMode ? `— ${massUnit}` : `${formattedGrams} ${massUnit}`}
                      </Text>
                    </View>

                    <View className="items-end">
                      <Text className="text-sm font-semibold text-text-primary">
                        {intuitiveEatingMode ? '—' : formatEnergy(entry.nutrients.calories)}{' '}
                        {unitLabel}
                      </Text>
                      <Text className="text-xs text-text-secondary">
                        {intuitiveEatingMode
                          ? '—'
                          : `${formatRoundedDecimal(entry.nutrients.protein, 1)}g ${t('food.macros.proteinShort')}`}
                      </Text>
                    </View>

                    <Pencil size={theme.iconSize.sm} color={theme.colors.text.secondary} />
                  </Pressable>
                  {canIncrease ? (
                    <View className="pr-3">
                      <IconButton
                        icon={Plus}
                        size="sm"
                        accessibilityLabel={t('food.increasePortion.rowA11y', {
                          name: entry.displayName,
                        })}
                        onPress={() => setIncreasingEntry(entry)}
                      />
                    </View>
                  ) : null}
                </View>
              </GenericCard>
            );
          })}
        </View>
      </View>

      <NestedModalScope closer={nested}>
        {isScaling ? (
          <ScaleMealPortionModal
            visible
            onClose={() => setIsScaling(false)}
            onConfirm={handleScale}
            initialTotalGrams={totalGrams}
            mealNutrients={sumNutrients(entries)}
          />
        ) : null}

        {increasingEntry ? (
          <IncreasePortionSheet
            visible
            entry={increasingEntry}
            onClose={() => setIncreasingEntry(null)}
            onConfirm={handleIncrease}
          />
        ) : null}

        {editingEntry ? (
          <FoodMealTrackingDetailsModal
            visible
            food={editingEntry.food}
            foodLog={editingEntry.log}
            onClose={() => setEditingEntry(null)}
            onFoodTracked={handleSaved}
            isAiEnabled={isAiConfigured}
          />
        ) : null}
      </NestedModalScope>
    </FullScreenModal>
  );
}
