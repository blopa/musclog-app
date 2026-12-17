import MaterialIcons from '@react-native-vector-icons/material-icons/static';
import type { TFunction } from 'i18next';
import { Inbox, SearchX } from 'lucide-react-native';
import { type ComponentProps, type ComponentType, type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { BottomPopUpMenu, type BottomPopUpMenuItem } from '@/components/BottomPopUpMenu';
import { LoadableContent } from '@/components/LoadableContent';
import { Button } from '@/components/theme/Button';
import { EmptyStateCard } from '@/components/theme/EmptyStateCard';
import { HeaderCreateButton } from '@/components/theme/HeaderCreateButton';
import { SkeletonLoader } from '@/components/theme/SkeletonLoader';
import { TextInput } from '@/components/theme/TextInput';
import { FoodService } from '@/database/services/FoodService';
import type { ChatMessageDataDisplayItem } from '@/hooks/useChatMessageDataLogs';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import type { ExerciseDataDisplayItem } from '@/hooks/useExerciseDataLogs';
import type { FoodDataDisplayItem } from '@/hooks/useFoodDataLogs';
import { useFoodMass } from '@/hooks/useFoodMass';
import type { FoodPortionDisplayItem } from '@/hooks/useFoodPortionDataLogs';
import type { FoodLibraryDisplayItem } from '@/hooks/useFoodsDataLogs';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import type { MealDataDisplayItem } from '@/hooks/useMealDataLogs';
import type { NutritionCheckinDisplayItem } from '@/hooks/useNutritionCheckinDataLogs';
import type { NutritionGoalDisplayItem } from '@/hooks/useNutritionGoalDataLogs';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import type { UserMetricDataDisplayItem } from '@/hooks/useUserMetricDataLogs';
import type { WorkoutLogDataDisplayItem } from '@/hooks/useWorkoutLogDataLogs';
import type { WorkoutTemplateDataDisplayItem } from '@/hooks/useWorkoutTemplateDataLogs';
import { type DataLogFilterState, EMPTY_FILTERS, isFiltered } from '@/utils/dataLogFilters';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';
import { isPlated } from '@/utils/skin';

import { ConfirmationModal } from './ConfirmationModal';
import CreateCustomFoodModal from './CreateCustomFoodModal';
import CreateExerciseModal from './CreateExerciseModal';
import { CreateFoodPortionModal } from './CreateFoodPortionModal';
import { CreateMealModal } from './CreateMealModal';
import CreateWorkoutModal from './CreateWorkoutModal';
import type { DataLogActions } from './dataLogActions';
import { DataLogFilterButton, DataLogFilterChips } from './DataLogFilterChips';
import { DataLogFilterSheet } from './DataLogFilterSheet';
import { DataLogItemCard, DataLogItemCardSkeleton } from './DataLogItemCard';
import { getDataLogModalTranslations } from './dataLogModalCopy';
import { FullScreenModal } from './FullScreenModal';
import { GenericEditModal } from './GenericEditModal';
import {
  createRecord,
  getCreateFields,
  getCreateInitialValues,
  getEditFields,
} from './GenericEditModal/entityEditConfig';
import type { EditFormValues } from './GenericEditModal/types';
import { useEditRecord } from './GenericEditModal/useEditRecord';
import PastWorkoutDetailModal from './PastWorkoutDetailModal';

export type DataLogItems = {
  meal: MealDataDisplayItem;
  nutrition_log: FoodDataDisplayItem;
  food: FoodLibraryDisplayItem;
  foodPortion: FoodPortionDisplayItem;
  exercise: ExerciseDataDisplayItem;
  workoutLog: WorkoutLogDataDisplayItem;
  workoutTemplate: WorkoutTemplateDataDisplayItem;
  userMetric: UserMetricDataDisplayItem;
  nutritionGoal: NutritionGoalDisplayItem;
  nutritionCheckin: NutritionCheckinDisplayItem;
  chatMessage: ChatMessageDataDisplayItem;
};

export type DataLogModalVariant = keyof DataLogItems;

export function getEmptyStateIconName(
  variant: DataLogModalVariant
): ComponentProps<typeof MaterialIcons>['name'] {
  switch (variant) {
    case 'exercise':
    case 'workoutLog':
    case 'workoutTemplate':
      return 'fitness-center';
    case 'userMetric':
      return 'monitor-weight';
    case 'foodPortion':
      return 'scale';
    case 'nutritionGoal':
      return 'flag';
    case 'nutritionCheckin':
      return 'event-note';
    case 'chatMessage':
      return 'chat';
    case 'meal':
    case 'food':
    case 'nutrition_log':
      return 'restaurant-menu';
  }
}

function getCreateModalTitle(variant: DataLogModalVariant, t: TFunction): string | null {
  switch (variant) {
    case 'meal':
      return t('food.createMeal.title');
    case 'food':
      return t('food.createFood.title');
    case 'foodPortion':
      return t('food.createPortion.title');
    case 'exercise':
      return t('exercises.createExercise.title');
    case 'workoutTemplate':
      return t('workouts.createTemplate.title');
    case 'chatMessage':
      return t('coach.chatMessages.createMessage');
    case 'userMetric':
      return t('bodyMetrics.addEntry.title');
    case 'nutritionGoal':
      return t('goalsManagement.newGoal');
    case 'nutritionCheckin':
      return t('goalsManagement.createCheckin');
    case 'workoutLog':
    case 'nutrition_log':
      return null;
  }
}

export type DataLogModalData<Variant extends DataLogModalVariant> = {
  dayGroups: { date: string; dateTimestamp: number; items: DataLogItems[Variant][] }[];
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  loadFailed?: boolean;
  searchesLoadedRowsOnly?: boolean;
  loadMore: () => Promise<void>;
  refresh: () => Promise<void>;
};

type ItemIconProps = { size: number; color: string };

const EditIcon: ComponentType<ItemIconProps> = (props) => <MaterialIcons name="edit" {...props} />;
const DuplicateIcon: ComponentType<ItemIconProps> = (props) => (
  <MaterialIcons name="content-copy" {...props} />
);
const RegenerateIcon: ComponentType<ItemIconProps> = (props) => (
  <MaterialIcons name="refresh" {...props} />
);
const DeleteIcon: ComponentType<ItemIconProps> = (props) => (
  <MaterialIcons name="delete" {...props} />
);
const FavoriteStarIcon: ComponentType<ItemIconProps> = (props) => (
  <MaterialIcons name="star" {...props} />
);
const FavoriteStarBorderIcon: ComponentType<ItemIconProps> = (props) => (
  <MaterialIcons name="star-border" {...props} />
);

export type DataLogFiltering = {
  value: DataLogFilterState;
  onChange: (filters: DataLogFilterState) => void;
};

type DataLogModalProps<Variant extends DataLogModalVariant> = {
  visible: boolean;
  onClose: () => void;
  variant: Variant;
  actions: DataLogActions;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  filtering?: DataLogFiltering;
} & DataLogModalData<Variant>;

function NoResults({ onClearFilters }: { onClearFilters?: () => void }) {
  const theme = useTheme();
  const { t } = useTranslation();

  if (onClearFilters) {
    return (
      <EmptyStateCard
        icon={SearchX}
        title={t('common.dataLogFilters.noResults.title')}
        description={t('common.dataLogFilters.noResults.description')}
        buttonLabel={t('common.dataLogFilters.clearFilters')}
        onButtonPress={onClearFilters}
      />
    );
  }

  return (
    <View className="items-center justify-center py-12">
      <MaterialIcons name="search-off" size={48} color={theme.colors.text.tertiary} />
      <Text className="mt-3 text-center text-base font-medium text-text-secondary">
        {t('common.dataLogFilters.noResults.title')}
      </Text>
    </View>
  );
}

export function DataLogModal<Variant extends DataLogModalVariant>({
  visible,
  onClose,
  variant,
  actions,
  searchQuery,
  onSearchQueryChange,
  filtering,
  dayGroups: typedDayGroups,
  isLoading,
  isLoadingMore,
  hasMore,
  loadFailed = false,
  searchesLoadedRowsOnly = false,
  loadMore,
  refresh,
}: DataLogModalProps<Variant>) {
  const theme = useTheme();
  const plated = isPlated(theme.skin);
  const { t } = useTranslation();
  const { isAiConfigured, units } = useSettings();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const { formatMass } = useFoodMass();
  const [selectedItem, setSelectedItem] = useState<DataLogItems[Variant] | null>(null);
  const [showMenu, setShowMenu] = useSubModalVisibility(visible);
  const [deleteModalVisible, setDeleteModalVisible] = useSubModalVisibility(visible);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDuplicating, setIsDuplicating] = useState(false);
  const [editModalVisible, setEditModalVisible] = useSubModalVisibility(visible);
  const [editRecordId, setEditRecordId] = useState<string | null>(null);
  const [pastWorkoutDetailVisible, setPastWorkoutDetailVisible] = useSubModalVisibility(visible);
  const [pastWorkoutDetailId, setPastWorkoutDetailId] = useState<string | null>(null);
  const [dependencyWarning, setDependencyWarning] = useState<string | null>(null);
  const [isRegenerating, setIsRegenerating] = useState(false);

  const [createVisible, setCreateVisible] = useSubModalVisibility(visible);
  const [filterSheetVisible, setFilterSheetVisible] = useSubModalVisibility(visible);

  const translations = getDataLogModalTranslations(variant, t, {
    units,
    formatEnergyWithUnit,
    formatMass,
  });

  const {
    initialValues: editInitialValues,
    isLoading: isLoadingEdit,
    error: editError,
    save: saveEdit,
  } = useEditRecord(variant, variant === 'food' ? null : editRecordId, editModalVisible);
  const { value: foodToEdit } = useKeyedAsync(
    variant === 'food' && editModalVisible ? editRecordId : null,
    FoodService.getFoodById,
    null,
    { scope: 'DataLogModal.loadFood' }
  );

  const editFields = getEditFields(variant, units);

  const isGenericEditVisible = editModalVisible && variant !== 'food';

  const handleCloseEditModal = () => {
    setEditModalVisible(false);
    setEditRecordId(null);
  };

  const handleSaveEdit = async (values: EditFormValues) => {
    await saveEdit(values);
    await refresh();
  };

  const handleItemPress = (item: DataLogItems[Variant]) => {
    if (isDuplicating) {
      return;
    }

    setSelectedItem(item);
    setShowMenu(true);
  };

  const handleToggleFavorite = async () => {
    if (!selectedItem || !actions.toggleFavorite) {
      return;
    }

    setShowMenu(false);
    try {
      await actions.toggleFavorite(selectedItem.id);
      await refresh();
    } catch (error) {
      handleError(error, 'DataLogModal.handleToggleFavorite', {
        snackbarMessage: t('errors.somethingWentWrong'),
      });
    }
  };

  const handleEdit = () => {
    if (!selectedItem) {
      return;
    }

    setShowMenu(false);

    if (variant === 'workoutLog') {
      setPastWorkoutDetailId(selectedItem.id);
      setPastWorkoutDetailVisible(true);
      return;
    }

    setEditRecordId(selectedItem.id);
    setEditModalVisible(true);
  };

  const handleRegenerateCheckins = async () => {
    if (!selectedItem || !actions.regenerateCheckins) {
      return;
    }

    setIsRegenerating(true);
    try {
      await actions.regenerateCheckins(selectedItem.id);
    } catch (error) {
      handleError(error, 'DataLogModal.handleRegenerateCheckins', {
        snackbarMessage: t('common.error'),
      });
    } finally {
      setIsRegenerating(false);
    }
  };

  const handleDuplicate = async () => {
    if (!selectedItem || !actions.duplicate) {
      return;
    }

    setShowMenu(false);
    setIsDuplicating(true);

    try {
      await actions.duplicate(selectedItem.id);
      await refresh();
    } catch (error) {
      handleError(error, 'DataLogModal.handleDuplicate', {
        snackbarMessage: t('common.duplicateFailed'),
      });
    } finally {
      setIsDuplicating(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedItem) {
      return;
    }

    setShowMenu(false);

    let warning = null;
    try {
      warning = (await actions.deleteWarning?.(selectedItem.id, t)) ?? null;
    } catch (error) {
      handleError(error, 'DataLogModal.deleteWarning', { showSnackbar: false });
    }

    setDependencyWarning(warning);
    setDeleteModalVisible(true);
  };

  const handleConfirmDelete = async () => {
    if (!selectedItem) {
      return;
    }

    setIsDeleting(true);

    try {
      await actions.remove(selectedItem.id);
      await refresh();
      setDeleteModalVisible(false);
    } catch (error) {
      handleError(error, 'DataLogModal.handleDelete', {
        snackbarMessage: t('common.deleteFailed'),
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const getMenuItems = (): BottomPopUpMenuItem[] => {
    if (!selectedItem) {
      return [];
    }

    const menuItems: BottomPopUpMenuItem[] = [];

    const { favorite, duplicate } = translations;
    if (favorite && actions.toggleFavorite && 'isFavorite' in selectedItem) {
      menuItems.push({
        icon: selectedItem.isFavorite ? FavoriteStarIcon : FavoriteStarBorderIcon,
        iconColor: theme.colors.text.primary,
        title: selectedItem.isFavorite ? favorite.removeTitle : favorite.addTitle,
        description: selectedItem.isFavorite ? favorite.removeDesc : favorite.addDesc,
        onPress: () => inBackground(handleToggleFavorite(), 'DataLogModal.handleToggleFavorite'),
      });
    }

    menuItems.push({
      icon: EditIcon,
      iconColor: theme.colors.text.primary,
      title: translations.editTitle,
      description: translations.editDesc,
      onPress: handleEdit,
    });

    if (actions.regenerateCheckins) {
      menuItems.push({
        icon: RegenerateIcon,
        iconColor: theme.colors.text.primary,
        title: t('goalsManagement.manageGoalData.regenerateCheckins'),
        description: t('goalsManagement.manageGoalData.regenerateCheckinsDesc'),
        onPress: () =>
          inBackground(handleRegenerateCheckins(), 'DataLogModal.handleRegenerateCheckins'),
        keepOpenOnPress: true,
      });
    }

    if (duplicate && actions.duplicate) {
      menuItems.push({
        icon: DuplicateIcon,
        iconColor: theme.colors.text.primary,
        title: duplicate.title,
        description: duplicate.description,
        onPress: () => inBackground(handleDuplicate(), 'DataLogModal.handleDuplicate'),
      });
    }

    const isAppExercise = 'source' in selectedItem && selectedItem.source === 'app';
    if (!isAppExercise) {
      menuItems.push({
        icon: DeleteIcon,
        iconColor: theme.colors.status.error50,
        title: translations.deleteTitle,
        description: translations.deleteDesc,
        onPress: () => inBackground(handleDelete(), 'DataLogModal.handleDelete'),
      });
    }

    return menuItems;
  };

  const renderItem = (item: DataLogItems[Variant], index: number) => (
    <DataLogItemCard
      key={item.id}
      index={index}
      name={item.name}
      subtitle={translations.formatItemSubtitle(item)}
      icon={item.icon}
      iconColor={item.iconColor}
      iconBgColor={item.iconBgColor}
      isFavorite={Boolean(translations.favorite && 'isFavorite' in item && item.isFavorite)}
      onPress={() => handleItemPress(item)}
    />
  );

  const createTitle = getCreateModalTitle(variant, t);
  const createAction = createTitle
    ? { title: createTitle, onPress: () => setCreateVisible(true) }
    : null;
  const closeCreate = () => setCreateVisible(false);
  const refreshAfterCreate = () => {
    inBackground(refresh(), 'DataLogModal.refresh');
    closeCreate();
  };

  const renderCreateModal = () => {
    if (!createVisible || !createTitle) {
      return null;
    }

    switch (variant) {
      case 'meal':
        return <CreateMealModal visible onClose={closeCreate} onSave={refreshAfterCreate} />;
      case 'food':
        return (
          <CreateCustomFoodModal
            visible
            trackFoodAfterSave
            onClose={refreshAfterCreate}
            isAiEnabled={isAiConfigured}
          />
        );
      case 'exercise':
        return <CreateExerciseModal visible onClose={closeCreate} />;
      case 'foodPortion':
        return (
          <CreateFoodPortionModal
            visible
            onClose={closeCreate}
            onCreatePortion={refreshAfterCreate}
          />
        );
      case 'workoutTemplate':
        return <CreateWorkoutModal visible onClose={closeCreate} />;
      case 'nutrition_log':
      case 'workoutLog':
        return null;
      case 'userMetric':
      case 'nutritionGoal':
      case 'nutritionCheckin':
      case 'chatMessage':
        return (
          <GenericEditModal
            visible
            onClose={closeCreate}
            title={createTitle}
            fields={getCreateFields(variant, units)}
            initialValues={getCreateInitialValues(variant, units)}
            hint={variant === 'chatMessage' ? t('ai.disclaimer.editHint') : undefined}
            onSave={async (values) => {
              await createRecord(variant, values, { units });
              await refresh();
            }}
          />
        );
    }
  };

  const hasActiveFilters = filtering ? isFiltered(filtering.value) : false;
  const searching = searchQuery.trim().length > 0;

  const loadingLabel = isLoadingMore ? t('common.loading') : t('bodyMetrics.history.loadMore');

  let emptyState: ReactNode;
  if (hasActiveFilters || searching) {
    emptyState = (
      <NoResults
        onClearFilters={
          filtering && hasActiveFilters
            ? () => filtering.onChange(EMPTY_FILTERS[filtering.value.variant])
            : undefined
        }
      />
    );
  } else if (createAction) {
    emptyState = (
      <EmptyStateCard
        icon={Inbox}
        title={translations.noItemsText}
        description={translations.noItemsDesc}
        buttonLabel={createAction.title}
        onButtonPress={createAction.onPress}
      />
    );
  } else {
    emptyState = (
      <View
        className="items-center justify-center py-12"
        style={{ backgroundColor: theme.colors.background.card }}
      >
        <MaterialIcons
          name={getEmptyStateIconName(variant)}
          size={48}
          color={theme.colors.text.tertiary}
        />
        <Text
          className="mt-3 text-center text-base font-medium"
          style={{ color: theme.colors.text.secondary }}
        >
          {translations.noItemsText}
        </Text>
        <Text className="mt-1 text-center text-sm" style={{ color: theme.colors.text.tertiary }}>
          {translations.noItemsDesc}
        </Text>
      </View>
    );
  }

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={translations.title}
      headerRight={
        createAction ? (
          <HeaderCreateButton label={createAction.title} onPress={createAction.onPress} />
        ) : undefined
      }
      scrollable={false}
    >
      <KeyboardAwareScrollView className="flex-1" bottomOffset={16}>
        <View className="mt-6 flex flex-col gap-3 px-4">
          <View className="flex-row items-end gap-2">
            <View className="relative flex-1">
              <TextInput
                label=""
                value={searchQuery}
                onChangeText={onSearchQueryChange}
                placeholder={translations.searchPlaceholder}
                icon={<MaterialIcons name="search" size={20} color={theme.colors.text.tertiary} />}
              />
            </View>
            {filtering ? (
              <DataLogFilterButton
                filters={filtering.value}
                onPress={() => setFilterSheetVisible(true)}
              />
            ) : null}
          </View>
          {filtering ? (
            <DataLogFilterChips filters={filtering.value} onChange={filtering.onChange} />
          ) : null}
          {searching && hasMore && searchesLoadedRowsOnly ? (
            <Text className="text-xs text-text-tertiary">
              {t('common.dataLogFilters.searchLoadedOnly')}
            </Text>
          ) : null}

          <View className="mt-6 flex flex-col gap-3">
            <LoadableContent
              isLoading={isLoading}
              loading={
                <View className="flex flex-col gap-4">
                  <SkeletonLoader width={80} height={16} className="mb-2" />
                  {[1, 2, 3].map((i) => (
                    <DataLogItemCardSkeleton key={i} />
                  ))}
                </View>
              }
              content={typedDayGroups.length > 0 ? typedDayGroups : null}
              empty={loadFailed ? null : emptyState}
            >
              {(dayGroups) =>
                dayGroups.map((dayData) => (
                  <View
                    key={`${dayData.date}-${dayData.dateTimestamp}`}
                    className="flex flex-col gap-2"
                  >
                    <View>
                      <Text className="text-sm font-semibold text-text-secondary">
                        {dayData.date}
                      </Text>
                    </View>
                    <View className={`flex flex-col ${plated ? 'gap-3' : 'gap-2'}`}>
                      {dayData.items.map(renderItem)}
                    </View>
                  </View>
                ))
              }
            </LoadableContent>

            {!isLoading && loadFailed ? (
              <View className="items-center gap-3 py-4" testID="data-log-load-failed">
                <Text className="text-center text-sm text-text-secondary">
                  {t('errors.somethingWentWrong')}
                </Text>
                <Button
                  label={t('common.tryAgain')}
                  variant="outline"
                  size="sm"
                  onPress={refresh}
                />
              </View>
            ) : null}

            {!isLoading && hasMore ? (
              <View className="py-4">
                <Button
                  label={loadingLabel}
                  variant="outline"
                  size="sm"
                  width="full"
                  disabled={isLoadingMore}
                  loading={isLoadingMore}
                  onPress={loadMore}
                />
              </View>
            ) : null}
          </View>

          {!isLoading && typedDayGroups.length > 0 && !hasMore && !loadFailed ? (
            <View className="mt-12 flex flex-col items-center justify-center opacity-40">
              <MaterialIcons name="history" size={48} color={theme.colors.text.tertiary} />
              <Text className="mt-2 text-sm font-medium text-text-tertiary">
                {translations.endOfHistoryText}
              </Text>
            </View>
          ) : null}
        </View>
      </KeyboardAwareScrollView>

      {filtering ? (
        <DataLogFilterSheet
          visible={filterSheetVisible}
          onClose={() => setFilterSheetVisible(false)}
          filters={filtering.value}
          onApply={filtering.onChange}
        />
      ) : null}
      <BottomPopUpMenu
        visible={showMenu}
        onClose={() => setShowMenu(false)}
        title={translations.menuTitle}
        items={getMenuItems()}
        isLoading={isRegenerating}
        loadingTitle={t('common.processing')}
      />
      <ConfirmationModal
        visible={deleteModalVisible}
        onClose={() => {
          setDeleteModalVisible(false);
          setDependencyWarning(null);
        }}
        onConfirm={handleConfirmDelete}
        title={translations.deleteTitle}
        message={t('common.deleteConfirmMessage', { name: selectedItem?.name || '' })}
        confirmLabel={t('common.delete')}
        variant="destructive"
        isLoading={isDeleting}
        warning={dependencyWarning}
      />
      {variant === 'food' && editModalVisible && foodToEdit ? (
        <CreateCustomFoodModal
          visible
          food={foodToEdit}
          onClose={() => {
            handleCloseEditModal();
            inBackground(refresh(), 'DataLogModal.refresh');
          }}
        />
      ) : null}
      <GenericEditModal
        visible={isGenericEditVisible}
        onClose={handleCloseEditModal}
        title={translations.editTitle}
        fields={editFields}
        initialValues={editInitialValues}
        onSave={handleSaveEdit}
        isLoading={isLoadingEdit}
        loadError={editError ?? undefined}
        hint={variant === 'chatMessage' ? t('ai.disclaimer.editHint') : undefined}
      />
      {pastWorkoutDetailId ? (
        <PastWorkoutDetailModal
          visible={pastWorkoutDetailVisible}
          onClose={() => {
            setPastWorkoutDetailVisible(false);
            setPastWorkoutDetailId(null);
            inBackground(refresh(), 'DataLogModal.refresh');
          }}
          workoutId={pastWorkoutDetailId}
        />
      ) : null}
      {renderCreateModal()}
    </FullScreenModal>
  );
}
