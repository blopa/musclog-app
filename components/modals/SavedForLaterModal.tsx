import { useRouter } from 'expo-router';
import { Trash2, Utensils } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Text, View } from 'react-native';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { GenericCard } from '@/components/cards/GenericCard';
import { LoadableContent } from '@/components/LoadableContent';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { FullScreenModal } from '@/components/modals/FullScreenModal';
import { TrackSavedForLaterFoodMealModal } from '@/components/modals/TrackSavedForLaterFoodMealModal';
import { EmptyStateCard } from '@/components/theme/EmptyStateCard';
import { MenuButton } from '@/components/theme/MenuButton';
import { SkeletonLoader } from '@/components/theme/SkeletonLoader';
import { MealType, SavedForLaterGroup } from '@/database/models';
import { SavedForLaterService } from '@/database/services/SavedForLaterService';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { blurFilter } from '@/utils/blurFilter';
import { formatLocalCalendarDayIso, localCalendarDayDateFromDayKeyMs } from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';

const FOOD_DIARY_ROUTE = '/app/nutrition/food';

type SavedForLaterModalProps = {
  visible: boolean;
  onClose: () => void;
  onTracked?: () => void;
  initialMealType?: string;
  initialDate?: Date;
};

type GroupWithNutrients = {
  group: SavedForLaterGroup;
  note: string;
  nutrients: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
};

export function SavedForLaterModal({
  visible,
  onClose,
  onTracked,
  initialMealType,
  initialDate,
}: SavedForLaterModalProps) {
  const nested = useCloseAfterNestedModals(onClose);
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const { intuitiveEatingMode } = useSettings();
  const handleGoToDiary = useCallback(() => {
    onClose();
    router.navigate(FOOD_DIARY_ROUTE);
  }, [onClose, router]);
  const [groups, setGroups] = useState<GroupWithNutrients[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedGroup, setSelectedGroup] = useState<GroupWithNutrients | null>(null);
  const [isMenuVisible, setIsMenuVisible] = useSubModalVisibility(visible);
  const [isDeleteConfirmationVisible, setIsDeleteConfirmationVisible] =
    useSubModalVisibility(visible);
  const [isTrackModalVisible, setIsTrackModalVisible] = useSubModalVisibility(visible);
  const [isActionLoading, setIsActionLoading] = useState(false);

  const fetchGroups = async () => {
    setIsLoading(true);
    try {
      const groupsWithItems = await SavedForLaterService.getAllGroupsWithItems();
      const resolvedGroups = await Promise.all(
        groupsWithItems.map(async ({ group, items }) => {
          const [itemNutrients, note] = await Promise.all([
            Promise.all(items.map((item) => item.getNutrients())),
            group.getNote(),
          ]);
          const nutrients = { calories: 0, protein: 0, carbs: 0, fat: 0 };
          for (const itemNutrient of itemNutrients) {
            nutrients.calories += itemNutrient.calories;
            nutrients.protein += itemNutrient.protein;
            nutrients.carbs += itemNutrient.carbs;
            nutrients.fat += itemNutrient.fat;
          }

          return { group, note, nutrients };
        })
      );
      setGroups(resolvedGroups);
    } catch (error) {
      handleError(error, 'SavedForLaterModal.fetchGroups');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (visible) {
      // eslint-disable-next-line react-hooks/set-state-in-effect, @typescript-eslint/no-floating-promises -- opening the sheet starts a fetch that sets the loading flag; the rule cannot see through fetchGroups
      fetchGroups();
    }
  }, [visible]);

  const handleTrackPress = () => {
    setIsMenuVisible(false);
    setIsTrackModalVisible(true);
  };

  const handleDeletePress = () => {
    setIsMenuVisible(false);
    setIsDeleteConfirmationVisible(true);
  };

  const handleConfirmDelete = async () => {
    if (!selectedGroup) {
      return;
    }

    setIsActionLoading(true);
    try {
      await SavedForLaterService.deleteGroup(selectedGroup.group.id);
      await fetchGroups();
      setIsDeleteConfirmationVisible(false);
      setSelectedGroup(null);
    } catch (error) {
      handleError(error, 'SavedForLaterModal.handleConfirmDelete');
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleConfirmTrack = async (targetDate: Date, targetMealType: MealType) => {
    if (!selectedGroup) {
      return;
    }

    setIsActionLoading(true);
    try {
      await SavedForLaterService.trackGroup(selectedGroup.group.id, targetDate, targetMealType);
      onTracked?.();
      nested.closeAfterNested();
    } catch (error) {
      handleError(error, 'SavedForLaterModal.handleConfirmTrack');
    } finally {
      setIsActionLoading(false);
      setIsTrackModalVisible(false);
      setSelectedGroup(null);
    }
  };

  const renderItem = useCallback(
    ({ item }: { item: GroupWithNutrients }) => {
      const originalDate = formatLocalCalendarDayIso(
        new Date(localCalendarDayDateFromDayKeyMs(item.group.originalDate))
      );
      const mealTypeLabel = t(`food.meals.${item.group.originalMealType as any}`);

      return (
        <View className="mb-4">
          <GenericCard variant="flat">
            <View className="flex-row items-center justify-between p-4">
              <View className="flex-1 pr-4">
                <Text className="text-lg font-semibold text-text-primary" numberOfLines={1}>
                  {item.group.name}
                </Text>
                <Text className="text-xs text-text-secondary">
                  {t('common.joinBullet', { first: originalDate, second: mealTypeLabel })}
                </Text>
                {item.note ? (
                  <Text className="mt-2 text-sm text-text-secondary" numberOfLines={3}>
                    {item.note}
                  </Text>
                ) : null}
                <View className="mt-2 flex-row flex-wrap gap-x-3 gap-y-1">
                  <Text
                    className="text-sm font-semibold text-accent-primary"
                    style={intuitiveEatingMode ? blurFilter(4) : undefined}
                  >
                    {t('common.amount_kcal', {
                      amount: formatEnergyWithUnit(
                        intuitiveEatingMode ? 0 : item.nutrients.calories
                      ),
                    })}
                  </Text>
                  <Text
                    className="text-xs text-text-secondary"
                    style={intuitiveEatingMode ? blurFilter(4) : undefined}
                  >
                    {intuitiveEatingMode ? 0 : Math.round(item.nutrients.protein)}g P
                  </Text>
                  <Text
                    className="text-xs text-text-secondary"
                    style={intuitiveEatingMode ? blurFilter(4) : undefined}
                  >
                    {intuitiveEatingMode ? 0 : Math.round(item.nutrients.carbs)}g C
                  </Text>
                  <Text
                    className="text-xs text-text-secondary"
                    style={intuitiveEatingMode ? blurFilter(4) : undefined}
                  >
                    {intuitiveEatingMode ? 0 : Math.round(item.nutrients.fat)}g F
                  </Text>
                </View>
              </View>
              <MenuButton
                accessibilityLabel={t('common.a11y.moreOptions')}
                onPress={() => {
                  setSelectedGroup(item);
                  setIsMenuVisible(true);
                }}
              />
            </View>
          </GenericCard>
        </View>
      );
    },
    [formatEnergyWithUnit, intuitiveEatingMode, t, setIsMenuVisible]
  );

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('food.mealGroup.savedForLaterModal.title')}
      subtitle={t('food.mealGroup.savedForLaterModal.subtitle')}
    >
      <View className="flex-1 px-4 pt-4">
        <LoadableContent
          isLoading={isLoading}
          loading={
            <View className="gap-4">
              {[1, 2, 3].map((i) => (
                <SkeletonLoader
                  key={i}
                  width="100%"
                  height={100}
                  borderRadius={theme.borderRadius.lg}
                />
              ))}
            </View>
          }
          content={groups.length > 0 ? groups : null}
          empty={
            <EmptyStateCard
              icon={Utensils}
              title={t('food.mealGroup.savedForLaterModal.noSavedMeals')}
              description={t('food.mealGroup.savedForLaterModal.noSavedMealsDesc')}
              buttonLabel={t('food.mealGroup.savedForLaterModal.goToDiary')}
              onButtonPress={handleGoToDiary}
              buttonVariant="secondary"
            />
          }
        >
          {(list) => (
            <FlatList
              data={list}
              renderItem={renderItem}
              keyExtractor={(item) => item.group.id}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 100 }}
            />
          )}
        </LoadableContent>
      </View>

      <NestedModalScope closer={nested}>
        <BottomPopUpMenu
          visible={isMenuVisible}
          onClose={() => setIsMenuVisible(false)}
          title={selectedGroup?.group.name || ''}
          items={[
            {
              icon: Utensils,
              iconColor: theme.colors.accent.primary,
              title: t('food.mealGroup.savedForLaterModal.trackThisMeal'),
              description: t('food.mealGroup.savedForLaterModal.trackThisMealDesc'),
              onPress: handleTrackPress,
            },
            {
              icon: Trash2,
              iconColor: theme.colors.status.error,
              title: t('food.mealGroup.savedForLaterModal.deleteMeal'),
              description: t('food.mealGroup.savedForLaterModal.deleteMealDesc'),
              onPress: handleDeletePress,
              titleColor: theme.colors.status.error,
            },
          ]}
        />

        <ConfirmationModal
          visible={isDeleteConfirmationVisible}
          onClose={() => setIsDeleteConfirmationVisible(false)}
          onConfirm={handleConfirmDelete}
          title={t('food.mealGroup.savedForLaterModal.deleteMeal')}
          message={t('food.mealGroup.deleteGroupWarning')}
          confirmLabel={t('common.delete')}
          variant="destructive"
          isLoading={isActionLoading}
        />

        {isTrackModalVisible && selectedGroup ? (
          <TrackSavedForLaterFoodMealModal
            visible={isTrackModalVisible}
            onClose={() => setIsTrackModalVisible(false)}
            onConfirm={handleConfirmTrack}
            mode="copy"
            title={t('food.mealGroup.savedForLaterModal.trackThisMeal')}
            note={selectedGroup.note}
            sourceMealType={
              (initialMealType as MealType) ?? (selectedGroup.group.originalMealType as MealType)
            }
            sourceDate={initialDate || new Date()}
            isLoading={isActionLoading}
            mealName={selectedGroup.group.name}
            calories={selectedGroup.nutrients.calories}
            protein={selectedGroup.nutrients.protein}
            carbs={selectedGroup.nutrients.carbs}
            fat={selectedGroup.nutrients.fat}
          />
        ) : null}
      </NestedModalScope>
    </FullScreenModal>
  );
}
