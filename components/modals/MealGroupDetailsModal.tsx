import { ChevronRight, Plus, Scale } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { ChevronIndicator } from 'platework/src/components/ChevronIndicator';
import { GenericCard } from 'platework/src/components/GenericCard';
import { IconButton } from 'platework/src/components/IconButton';
import { useIsCramped } from 'platework/src/hooks/useIsCramped';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { FoodInfoCard } from '@/components/cards/FoodInfoCard';
import { earliestTimedLog } from '@/components/nutrition/foodDiaryLayout';
import { FoodLogSummaryCard } from '@/components/nutrition/FoodLogSummaryCard';
import { type ResolvedLogEntry, sumNutrients } from '@/components/nutrition/foodTypes';
import { MealMacroIcon } from '@/components/nutrition/MealMacroIcon';
import { scaleMealNutritionLogsToTotalGrams } from '@/database/services/NutritionService';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFoodDay } from '@/hooks/useFoodDay';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useIntakeMask } from '@/hooks/useIntakeMask';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { mealPrep } from '@/services/mealPrep';
import { confirmHaptic } from '@/utils/feedbackHaptics';
import { formatDisplayGrams } from '@/utils/formatDisplayWeight';
import { handleError } from '@/utils/handleError';
import { mealPrepOperationId } from '@/utils/mealPrepGroupId';
import { portionIncreaseSubject } from '@/utils/portionIncrease';
import { getMassUnitLabel } from '@/utils/unitConversion';

import { AdjustBatchPortionSheet } from './AdjustBatchPortionSheet';
import { ConfirmationModal } from './ConfirmationModal';
import { FoodMealDetailsModal } from './FoodMealDetailsModal';
import { FullScreenModal } from './FullScreenModal';
import { IncreasePortionSheet } from './IncreasePortionSheet';
import { ScaleMealPortionModal } from './ScaleMealPortionModal';

type MealGroupDetailsModalProps = {
  visible: boolean;
  onClose: () => void;
  onSaved: () => void;
  mealName: string;
  entries: ResolvedLogEntry[];
};

export function MealGroupDetailsModal({
  visible,
  onClose,
  onSaved,
  mealName,
  entries,
}: MealGroupDetailsModalProps) {
  const nested = useCloseAfterNestedModals(onClose);
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const { units } = useSettings();
  const { dayStartMinutes } = useFoodDay();
  const intake = useIntakeMask();
  const isCramped = useIsCramped();
  const [isUpdating, setIsUpdating] = useState(false);
  const [viewingEntry, setViewingEntry] = useSubModalState<ResolvedLogEntry | null>(visible, null);
  const [increasingEntry, setIncreasingEntry] = useSubModalState<ResolvedLogEntry | null>(
    visible,
    null
  );
  const [isScaling, setIsScaling] = useSubModalVisibility(visible);
  const [servingsToEdit, setServingsToEdit] = useSubModalState<number | null>(visible, null);
  const [confirmDetach, setConfirmDetach] = useSubModalVisibility(visible);
  const { formatRoundedDecimal } = useFormatAppNumber();
  const { formatEnergy, unitLabel } = useEnergyUnit();
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const massUnit = getMassUnitLabel(units);
  const totalGrams = entries.reduce((sum, entry) => sum + entry.gramWeight, 0);
  const batchOperationId = mealPrepOperationId(entries[0]?.log.groupId);
  const totals = sumNutrients(entries);
  const summaryLog =
    entries.length > 0
      ? earliestTimedLog(
          entries.map((entry) => entry.log),
          dayStartMinutes
        )
      : null;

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

  const openBatchAdjustment = async () => {
    if (!batchOperationId || isUpdating) {
      return;
    }

    setIsUpdating(true);
    try {
      const portion = await mealPrep.getLoggedPortion(batchOperationId);
      if (!portion) {
        throw new Error('Batch portion is no longer linked');
      }

      setServingsToEdit(portion.servings);
    } catch (error) {
      handleError(error, 'MealPrep.loadDiaryPortion', {
        snackbarMessage: t('food.mealGroup.batchAdjustError'),
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const detachBatchPortion = async () => {
    if (!batchOperationId || isUpdating) {
      return;
    }

    setIsUpdating(true);
    try {
      await mealPrep.detachLoggedPortion(batchOperationId);
      handleSaved();
    } catch (error) {
      handleError(error, 'MealPrep.detachDiaryPortion', {
        snackbarMessage: t('food.mealGroup.batchDetachError'),
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleIncreased = () => {
    setIncreasingEntry(null);
    onSaved();
  };

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('food.mealGroup.detailsTitle')}
      footer={
        batchOperationId ? (
          <View className="gap-2 pb-6">
            <Button
              label={t('food.mealGroup.batchAdjust')}
              icon={Scale}
              variant="accent"
              size="sm"
              width="full"
              disabled={isUpdating}
              onPress={openBatchAdjustment}
            />
            <Button
              label={t('food.mealGroup.batchDetach')}
              variant="outline"
              size="sm"
              width="full"
              disabled={isUpdating}
              onPress={() => setConfirmDetach(true)}
            />
          </View>
        ) : totalGrams > 0 ? (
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
        {summaryLog ? (
          <FoodLogSummaryCard name={mealName} grams={totalGrams} log={summaryLog} />
        ) : null}

        <View className="mt-6">
          <FoodInfoCard
            food={{
              name: mealName,
              category: t('food.mealGroup.totalNutrients'),
              ...totals,
            }}
            showName={false}
            showChart={false}
          />
        </View>

        <Text className="mb-3 mt-6 text-xs font-medium text-text-secondary">
          {t('food.mealGroup.ingredients')}
        </Text>

        <View className="gap-3">
          {entries.map((entry) => {
            const formattedGrams = formatDisplayGrams(locale, units, entry.gramWeight);

            const canIncrease =
              !batchOperationId && portionIncreaseSubject(entry.log, entry.gramWeight) !== null;

            return (
              <GenericCard key={entry.log.id} variant="flat">
                <View className="flex-row items-center">
                  <Pressable
                    accessibilityRole={batchOperationId ? undefined : 'button'}
                    disabled={Boolean(batchOperationId)}
                    onPress={() => setViewingEntry(entry)}
                    className={`min-w-0 flex-1 flex-row items-center gap-3 py-4 pl-4 active:opacity-85 ${canIncrease ? 'pr-3' : 'pr-4'}`}
                  >
                    {isCramped ? null : (
                      <MealMacroIcon
                        macros={entry.nutrients}
                        size={theme.size['10']}
                        id={entry.log.foodId}
                      />
                    )}

                    <View className="min-w-0 flex-1">
                      <Text className="text-sm font-semibold text-text-primary" numberOfLines={1}>
                        {entry.displayName}
                      </Text>
                      <Text className="text-xs text-text-secondary">
                        {formattedGrams} {massUnit}
                      </Text>
                    </View>

                    <View className="items-end">
                      <Text className="text-sm font-semibold text-text-primary" style={intake.blur}>
                        {intake.mask(formatEnergy(entry.nutrients.calories))} {unitLabel}
                      </Text>
                      <Text className="text-xs text-text-secondary" style={intake.blur}>
                        {t('food.macroValueFormat', {
                          value: intake.mask(formatRoundedDecimal(entry.nutrients.protein, 1)),
                          unit: t('common.units.g'),
                          label: t('food.macros.proteinShort'),
                        })}
                      </Text>
                    </View>

                    {canIncrease || batchOperationId ? null : (
                      <ChevronIndicator
                        icon={ChevronRight}
                        size={theme.iconSize.md}
                        color={theme.colors.text.tertiary}
                      />
                    )}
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
        {batchOperationId && servingsToEdit !== null ? (
          <AdjustBatchPortionSheet
            initialServings={servingsToEdit}
            onClose={() => setServingsToEdit(null)}
            onSave={async (value) => {
              await mealPrep.scaleLoggedPortion(
                batchOperationId,
                value / servingsToEdit,
                servingsToEdit
              );
              handleSaved();
            }}
          />
        ) : null}
        {batchOperationId ? (
          <ConfirmationModal
            visible={confirmDetach}
            onClose={() => setConfirmDetach(false)}
            onConfirm={detachBatchPortion}
            title={t('food.mealGroup.batchDetach')}
            message={t('food.mealGroup.batchDetachHelp')}
            confirmLabel={t('food.mealGroup.batchDetach')}
            isLoading={isUpdating}
          />
        ) : null}
        {isScaling ? (
          <ScaleMealPortionModal
            visible
            onClose={() => setIsScaling(false)}
            onConfirm={handleScale}
            initialTotalGrams={totalGrams}
            mealNutrients={totals}
          />
        ) : null}

        {increasingEntry ? (
          <IncreasePortionSheet
            visible
            entry={increasingEntry}
            onClose={() => setIncreasingEntry(null)}
            onIncreased={handleIncreased}
          />
        ) : null}

        {viewingEntry ? (
          <FoodMealDetailsModal
            visible
            entry={viewingEntry}
            onClose={() => setViewingEntry(null)}
            onSaved={handleSaved}
          />
        ) : null}
      </NestedModalScope>
    </FullScreenModal>
  );
}
