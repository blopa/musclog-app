import { format } from 'date-fns';
import { Target } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';

import { CurrentGoalsCard } from '@/components/cards/CurrentGoalsCard';
import { GoalHistoryCard } from '@/components/cards/GoalHistoryCard';
import { EmptyStateCard } from '@/components/theme/EmptyStateCard';
import NutritionGoal from '@/database/models/NutritionGoal';
import { UserMetricService } from '@/database/services/UserMetricService';
import { useDateFnsLocale } from '@/hooks/useDateFnsLocale';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useNutritionGoalHistory } from '@/hooks/useNutritionGoalHistory';
import { useTheme } from '@/hooks/useTheme';
import { convertEatingPhaseToUI, type EatingPhaseUI } from '@/types/EatingPhaseUI';
import { formatDateRangeLabel } from '@/utils/formatDateLabels';
import { goalBodyIndexes, normalizeNutritionGoalTargetWeight } from '@/utils/nutritionGoalHelpers';

interface GoalHistoryItem {
  id: string;
  dateRange: string;
  phase: EatingPhaseUI;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  weight: number | null;
  bodyFat?: number | null;
  isDynamic?: boolean;
}

interface CurrentGoal {
  phase: EatingPhaseUI;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  targetWeight?: number;
  bodyFat?: number | null;
  ffmi?: number | null;
  bmi?: number | null;
  goalDate?: string;
  isDynamic?: boolean;
}

interface NutritionGoalsTabContentProps {
  visible: boolean;
  onEditGoal: (goal: NutritionGoal) => void;
  onCreateGoal: () => void;
  onDeleteGoal: (goal: NutritionGoal) => void;
  onRegenerateCheckins: (goal: NutritionGoal) => void;
  isRegenerating: boolean;
  refreshRef?: React.MutableRefObject<(() => Promise<void>) | undefined>;
}

const loadHeightCm = () => UserMetricService.getLatestHeightCm();

export function NutritionGoalsTabContent({
  visible,
  onEditGoal,
  onCreateGoal,
  onDeleteGoal,
  onRegenerateCheckins,
  isRegenerating,
  refreshRef,
}: NutritionGoalsTabContentProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const { t } = useTranslation();
  const dateFnsLocale = useDateFnsLocale();

  const { goals, current, resolvedMacros, isLoading, isLoadingMore, hasMore, loadMore, refresh } =
    useNutritionGoalHistory({ visible });

  useEffect(() => {
    if (refreshRef) {
      refreshRef.current = refresh;
    }
  }, [refresh, refreshRef]);

  const { value: heightCm } = useKeyedAsync(
    visible ? (current ?? null) : null,
    loadHeightCm,
    null,
    {
      scope: 'NutritionGoalsTabContent.height',
    }
  );

  const currentGoal = useMemo<CurrentGoal | null>(() => {
    if (!current) {
      return null;
    }

    return {
      phase: convertEatingPhaseToUI(current.eatingPhase),
      calories: resolvedMacros?.totalCalories ?? current.totalCalories,
      protein: resolvedMacros?.protein ?? current.protein,
      carbs: resolvedMacros?.carbs ?? current.carbs,
      fat: resolvedMacros?.fats ?? current.fats,
      targetWeight: normalizeNutritionGoalTargetWeight(current.targetWeight) ?? undefined,
      bodyFat: current.targetBodyFat,
      ...goalBodyIndexes(current, heightCm),
      goalDate: current.targetDate
        ? format(new Date(current.targetDate), 'PP', { locale: dateFnsLocale })
        : undefined,
      isDynamic: current.isDynamic,
    };
  }, [current, resolvedMacros, dateFnsLocale, heightCm]);

  const historyWithRaw = useMemo(
    () =>
      goals
        .filter((goal) => goal.effectiveUntil !== null)
        .map((goal) => {
          const startDate = new Date(goal.createdAt);
          const endDate = goal.effectiveUntil ? new Date(goal.effectiveUntil) : new Date();
          const dateRange = formatDateRangeLabel(startDate, endDate, dateFnsLocale);

          const display: GoalHistoryItem = {
            id: goal.id,
            dateRange,
            phase: convertEatingPhaseToUI(goal.eatingPhase),
            calories: goal.totalCalories,
            protein: goal.protein,
            carbs: goal.carbs,
            fat: goal.fats,
            weight: normalizeNutritionGoalTargetWeight(goal.targetWeight),
            bodyFat: goal.targetBodyFat,
            isDynamic: goal.isDynamic,
          };

          return { display, raw: goal };
        }),
    [goals, dateFnsLocale]
  );

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center py-20">
        <ActivityIndicator size="large" color={theme.colors.accent.primary} />
      </View>
    );
  }

  return (
    <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
      <View className="flex-1 px-4 pb-32 pt-6">
        {currentGoal ? (
          <View className="mb-8">
            <View className="mb-3">
              <Text
                className="font-bold text-text-secondary"
                style={[{ fontSize: theme.typography.fontSize.xs }, displayFont]}
              >
                {t('goalsManagement.currentGoals')}
              </Text>
            </View>

            <CurrentGoalsCard
              goal={currentGoal}
              onEdit={current ? () => onEditGoal(current) : undefined}
              onRegenerateCheckins={current ? () => onRegenerateCheckins(current) : undefined}
              onDelete={current ? () => onDeleteGoal(current) : undefined}
              isRegenerating={isRegenerating}
            />
          </View>
        ) : null}

        {historyWithRaw.length > 0 ? (
          <View className="mb-6">
            <Text
              className="mb-6 font-bold text-text-secondary"
              style={[{ fontSize: theme.typography.fontSize.xs }, displayFont]}
            >
              {t('goalsManagement.history')}
            </Text>

            <View>
              {historyWithRaw.map(({ display, raw }, index) => {
                const isLast = index === historyWithRaw.length - 1;
                return (
                  <GoalHistoryCard
                    key={display.id}
                    goal={display}
                    index={index}
                    isLast={isLast}
                    onEdit={() => onEditGoal(raw)}
                    onRegenerateCheckins={() => onRegenerateCheckins(raw)}
                    onDelete={() => onDeleteGoal(raw)}
                    isRegenerating={isRegenerating}
                  />
                );
              })}
            </View>

            {hasMore ? (
              <View className="items-center pt-6">
                <Button
                  label={isLoadingMore ? t('common.loading') : t('common.loadMore')}
                  variant="outline"
                  size="sm"
                  width="auto"
                  loading={isLoadingMore}
                  onPress={loadMore}
                />
              </View>
            ) : null}
          </View>
        ) : null}

        {historyWithRaw.length === 0 && hasMore ? (
          <View className="items-center pb-6">
            <Button
              label={isLoadingMore ? t('common.loading') : t('common.loadMore')}
              variant="outline"
              size="sm"
              width="auto"
              loading={isLoadingMore}
              onPress={loadMore}
            />
          </View>
        ) : null}

        {!currentGoal && historyWithRaw.length === 0 ? (
          <View className="py-16">
            <EmptyStateCard
              icon={Target}
              title={t('goalsManagement.emptyStateMessage')}
              description={t('goalsManagement.emptyStateDescription')}
              buttonLabel={t('goalsManagement.newGoal')}
              onButtonPress={onCreateGoal}
            />
          </View>
        ) : null}
      </View>
    </ScrollView>
  );
}
