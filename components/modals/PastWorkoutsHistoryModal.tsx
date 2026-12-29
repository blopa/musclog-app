import { Search, SlidersHorizontal, Trophy } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { GenericCard } from 'platework/src/components/GenericCard';
import { SkeletonLoader } from 'platework/src/components/SkeletonLoader';
import { TextInput } from 'platework/src/components/TextInput';
import { PlatedSectionHeading } from 'platework/src/skin/PlatedSectionHeading';
import { SkinBox, SkinPressable } from 'platework/src/skin/SkinBox';
import { isPlated } from 'platework/src/theme/skin';
import { memo, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, SectionList, Text, View } from 'react-native';

import { LoadableContent } from '@/components/LoadableContent';
import {
  PlatedHistoryCard,
  PlatedHistoryCardSkeleton,
} from '@/components/workout/PlatedHistoryCard';
import { type MuscleGroup } from '@/database/models';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { useWorkoutHistory } from '@/hooks/useWorkoutHistory';
import { inBackground } from '@/utils/inBackground';
import { type WorkoutHistoryItem } from '@/utils/workoutHistory';

import CreateWorkoutModal from './CreateWorkoutModal';
import { FullScreenModal } from './FullScreenModal';
import PastWorkoutDetailModal from './PastWorkoutDetailModal';
import { PastWorkoutsHistoryFilterMenu } from './PastWorkoutsHistoryFilterMenu';

type FilterMuscleGroup = MuscleGroup | 'full-body' | 'legs' | 'arms' | 'core';

type WorkoutHistoryModalProps = {
  visible: boolean;
  onClose: () => void;
  templateId?: string;
  title?: string;
};

type SearchAndFilterHeaderProps = {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onFilterPress: () => void;
};

function SearchAndFilterHeader({
  searchQuery,
  onSearchChange,
  onFilterPress,
}: SearchAndFilterHeaderProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <View
      className="px-4 pb-4 pt-4"
      style={{
        backgroundColor: theme.colors.background.primary,
      }}
    >
      <View className="flex-row items-end gap-2">
        <View className="relative flex-1">
          <TextInput
            placeholder={t('pastWorkoutHistory.searchPlaceholder')}
            label=""
            value={searchQuery}
            onChangeText={onSearchChange}
            icon={<Search size={theme.iconSize.lg} color={theme.colors.text.tertiary} />}
          />
        </View>
        <SkinPressable
          accessibilityRole="button"
          accessibilityLabel={t('common.a11y.filter')}
          className="h-12 w-12 items-center justify-center border"
          style={{
            backgroundColor: theme.colors.background.card,
            borderColor: theme.colors.background.ink5,
            borderRadius: theme.borderRadius.md,
          }}
          onPress={onFilterPress}
        >
          <SlidersHorizontal size={theme.iconSize.sm} color={theme.colors.text.primary} />
        </SkinPressable>
      </View>
    </View>
  );
}

const SKELETON_CARDS = [0, 1, 2, 3, 4];

function WorkoutHistorySkeleton() {
  const theme = useTheme();

  if (isPlated(theme.skin)) {
    return (
      <View className="flex-1 gap-3 p-4">
        {SKELETON_CARDS.map((index) => (
          <PlatedHistoryCardSkeleton key={index} index={index} />
        ))}
      </View>
    );
  }

  return (
    <View className="flex-1 gap-6 p-4">
      <View>
        <SkeletonLoader
          width={theme.size['24']}
          height={theme.size['3']}
          borderRadius={theme.borderRadius.sm}
          className="mb-3 px-1"
        />
        <View className="flex-col gap-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <SkinBox
              key={i}
              className="rounded-card border p-4"
              style={{
                backgroundColor: theme.colors.background.card,
                borderColor: theme.colors.background.ink5,
              }}
            >
              <View className="flex-col gap-4">
                <View className="flex-row items-start justify-between">
                  <View className="flex-1 flex-row items-center gap-3">
                    <SkeletonLoader
                      width={theme.size['12']}
                      height={theme.size['12']}
                      borderRadius={theme.borderRadius.md}
                    />
                    <View className="flex-1 gap-2">
                      <SkeletonLoader width="70%" height={theme.size['4']} />
                      <SkeletonLoader width="50%" height={theme.size['3']} />
                    </View>
                  </View>
                  {i % 3 === 0 ? (
                    <SkeletonLoader
                      width={theme.size['12']}
                      height={theme.size['5']}
                      borderRadius={theme.borderRadius.md}
                    />
                  ) : null}
                </View>
                <View className="flex-row gap-2">
                  {[1, 2, 3].map((statIndex) => (
                    <View
                      key={statIndex}
                      className="flex-1 gap-2 rounded-control p-2"
                      style={{ backgroundColor: theme.colors.background.tint }}
                    >
                      <SkeletonLoader
                        width="60%"
                        height={theme.size['3']}
                        borderRadius={theme.borderRadius.sm}
                      />
                      <SkeletonLoader
                        width="80%"
                        height={theme.size['4']}
                        borderRadius={theme.borderRadius.sm}
                      />
                    </View>
                  ))}
                </View>
              </View>
            </SkinBox>
          ))}
        </View>
      </View>
    </View>
  );
}

type EmptyStateProps = {
  hasSearchQuery: boolean;
  isRangeLimited: boolean;
  createLabel?: string;
  onCreate?: () => void;
  onShowAll?: () => void;
};

function EmptyState({
  hasSearchQuery,
  isRangeLimited,
  createLabel,
  onCreate,
  onShowAll,
}: EmptyStateProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  let message: string;
  if (hasSearchQuery) {
    message = t('pastWorkoutHistory.noWorkoutsFound');
  } else if (isRangeLimited) {
    message = t('pastWorkoutHistory.noWorkoutsInRange');
  } else {
    message = t('pastWorkoutHistory.noWorkoutHistory');
  }

  return (
    <View className="flex-1 items-center justify-center gap-4 px-4 py-20">
      <Text
        style={{
          fontSize: theme.typography.fontSize.base,
          color: theme.colors.text.secondary,
          textAlign: 'center',
        }}
      >
        {message}
      </Text>
      {hasSearchQuery && createLabel && onCreate ? (
        <Button label={createLabel} variant="secondary" width="auto" onPress={onCreate} />
      ) : null}
      {!hasSearchQuery && isRangeLimited && onShowAll ? (
        <Button
          label={t('common.showAllTime')}
          variant="secondary"
          width="auto"
          onPress={onShowAll}
        />
      ) : null}
    </View>
  );
}

function ItemSeparator() {
  return <View className="h-3" />;
}

type WorkoutCardProps = {
  workout: WorkoutHistoryItem;
  opacity: number;
};

type WorkoutCardPropsWithHandler = WorkoutCardProps & {
  index: number;
  onPress: () => void;
};

function WorkoutCard({ workout, opacity, index, onPress }: WorkoutCardPropsWithHandler) {
  const theme = useTheme();
  const { t } = useTranslation();
  const Icon = workout.icon;

  if (isPlated(theme.skin)) {
    return <PlatedHistoryCard workout={workout} index={index} onPress={onPress} />;
  }

  return (
    <View
      style={{
        opacity,
      }}
    >
      <GenericCard variant="flat" isPressable={true} onPress={onPress}>
        <View className="flex-col gap-4 p-4">
          <View className="flex-row items-start justify-between gap-2">
            <View className="min-w-0 flex-1 flex-row items-center gap-3">
              <View
                className="h-12 w-12 shrink-0 items-center justify-center rounded-control"
                style={{
                  backgroundColor: workout.iconBgOpacity,
                }}
              >
                <Icon size={theme.iconSize.xl} color={workout.iconBgColor} />
              </View>
              <View className="min-w-0 flex-1">
                <Text
                  className="font-bold"
                  style={{
                    fontSize: theme.typography.fontSize.base,
                    color: theme.colors.text.primary,
                  }}
                >
                  {workout.name}
                </Text>
                <Text
                  className="text-xs"
                  style={{
                    color: theme.colors.text.secondary,
                  }}
                >
                  {workout.date}
                </Text>
              </View>
            </View>
            {workout.prCount ? (
              <View
                className="shrink-0 flex-row items-center gap-1 rounded-tag px-2 py-0.5"
                style={{
                  backgroundColor: theme.colors.tint.brandBright10,
                }}
              >
                <Trophy size={theme.iconSize.xs} color={theme.colors.status.brandBright} />
                <Text
                  style={{
                    fontSize: theme.typography.fontSize.xxs,
                    fontWeight: theme.typography.fontWeight.bold,
                    color: theme.colors.status.brandBright,
                  }}
                >
                  {workout.prCount === 1
                    ? t('pastWorkoutHistory.prBadge.singular', {
                        count: workout.prCount,
                      })
                    : t('pastWorkoutHistory.prBadge.plural', {
                        count: workout.prCount,
                      })}
                </Text>
              </View>
            ) : null}
          </View>

          <View className="flex-row flex-wrap gap-2">
            {workout.stats.map((stat, statIndex) => (
              <SkinBox
                nested
                key={statIndex}
                className="grow rounded-control p-2"
                style={{
                  backgroundColor: theme.colors.background.tint,
                }}
              >
                <Text
                  className="text-center"
                  style={{
                    fontSize: theme.typography.fontSize.xs,
                    color: theme.colors.text.secondary,
                  }}
                >
                  {stat.label}
                </Text>
                <Text
                  className="text-center font-bold"
                  style={{
                    fontSize: theme.typography.fontSize.sm,
                    color: theme.colors.text.primary,
                  }}
                >
                  {stat.value}
                </Text>
              </SkinBox>
            ))}
          </View>
        </View>
      </GenericCard>
    </View>
  );
}

function MonthHeader({ title, isLastMonth }: { title: string; isLastMonth: boolean }) {
  const theme = useTheme();

  if (isPlated(theme.skin)) {
    return (
      <View className="px-4 pb-3 pt-6">
        <PlatedSectionHeading label={title} />
      </View>
    );
  }

  return (
    <Text
      className="px-5 pb-3 pt-6 font-bold"
      style={{
        fontSize: theme.typography.fontSize.xs,
        color: theme.colors.text.secondary,
        opacity: isLastMonth ? 0.8 : 1,
      }}
    >
      {title}
    </Text>
  );
}

function LoadingMoreFooter({ isLoadingMore }: { isLoadingMore: boolean }) {
  const theme = useTheme();

  return (
    <View className="items-center py-6">
      {isLoadingMore ? <ActivityIndicator color={theme.colors.accent.primary} /> : null}
    </View>
  );
}

const MemoWorkoutCard = memo(WorkoutCard);

function PastWorkoutsHistoryModal({
  visible,
  onClose,
  templateId,
  title,
}: WorkoutHistoryModalProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [isFilterMenuVisible, setIsFilterMenuVisible] = useSubModalVisibility(visible);
  const [selectedWorkoutId, setSelectedWorkoutId] = useSubModalState<string | null>(visible, null);
  const [createWorkoutName, setCreateWorkoutName] = useSubModalState<string | null>(visible, null);

  const {
    sections: workoutHistoryData,
    isLoading,
    isLoadingMore,
    hasMore,
    loadMore: loadMoreWorkouts,
    refresh,
    searchQuery,
    setSearchQuery,
    filters,
    handleApplyFilters,
    handleClearFilters,
  } = useWorkoutHistory({
    initialLimit: 5,
    batchSize: 5,
    groupByMonth: true,
    enableReactivity: true,
    visible,
    templateId,
  });

  const listSections = useMemo(
    () =>
      workoutHistoryData.map((section, index) => ({
        key: section.monthKey,
        title: section.month,
        isLastMonth: index === workoutHistoryData.length - 1,
        data: section.workouts,
      })),
    [workoutHistoryData]
  );

  const keyExtractor = useCallback((workout: WorkoutHistoryItem) => workout.id, []);

  const renderWorkout = useCallback(
    ({
      item,
      index,
      section,
    }: {
      item: WorkoutHistoryItem;
      index: number;
      section: { isLastMonth: boolean };
    }) => (
      <View className="px-4">
        <MemoWorkoutCard
          index={index}
          workout={item}
          opacity={section.isLastMonth ? 0.8 : 1}
          onPress={() => setSelectedWorkoutId(item.id)}
        />
      </View>
    ),
    [setSelectedWorkoutId]
  );

  const renderSectionHeader = useCallback(
    ({ section }: { section: { title: string; isLastMonth: boolean } }) => (
      <MonthHeader title={section.title} isLastMonth={section.isLastMonth} />
    ),
    []
  );

  const trimmedSearch = searchQuery.trim();
  const canCreateFromSearch = !templateId && trimmedSearch.length > 0;

  const handleEndReached = useCallback(() => {
    if (hasMore && !searchQuery && !isLoadingMore) {
      inBackground(loadMoreWorkouts(), 'PastWorkoutsHistoryModal.loadMoreWorkouts');
    }
  }, [hasMore, searchQuery, isLoadingMore, loadMoreWorkouts]);

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={title ?? t('pastWorkoutHistory.title')}
      scrollable={false}
    >
      <View className="flex-1">
        <SearchAndFilterHeader
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onFilterPress={() => setIsFilterMenuVisible(true)}
        />

        <LoadableContent
          isLoading={isLoading}
          loading={<WorkoutHistorySkeleton />}
          content={workoutHistoryData.length > 0 ? listSections : null}
          empty={
            hasMore ? (
              <View className="flex-1 items-center justify-center">
                <ActivityIndicator color={theme.colors.accent.primary} />
              </View>
            ) : (
              <EmptyState
                hasSearchQuery={!!searchQuery}
                isRangeLimited={filters.dateRange !== 'ALL'}
                createLabel={
                  canCreateFromSearch
                    ? t('pastWorkoutHistory.createNamed', { name: trimmedSearch })
                    : undefined
                }
                onCreate={
                  canCreateFromSearch ? () => setCreateWorkoutName(trimmedSearch) : undefined
                }
                onShowAll={() => handleApplyFilters({ dateRange: 'ALL' })}
              />
            )
          }
        >
          {(sections) => (
            <SectionList
              className="flex-1"
              sections={sections}
              keyExtractor={keyExtractor}
              renderItem={renderWorkout}
              renderSectionHeader={renderSectionHeader}
              ItemSeparatorComponent={ItemSeparator}
              stickySectionHeadersEnabled={false}
              showsVerticalScrollIndicator={false}
              onEndReached={handleEndReached}
              onEndReachedThreshold={0.5}
              ListFooterComponent={<LoadingMoreFooter isLoadingMore={isLoadingMore} />}
            />
          )}
        </LoadableContent>
      </View>

      <PastWorkoutsHistoryFilterMenu
        visible={isFilterMenuVisible}
        onClose={() => setIsFilterMenuVisible(false)}
        initialFilters={{
          workoutType: filters.workoutType,
          dateRange: filters.dateRange,
          muscleGroups: filters.muscleGroups as FilterMuscleGroup[],
          minDuration: filters.minDuration,
        }}
        onApplyFilters={handleApplyFilters}
        onClearFilters={handleClearFilters}
      />

      <PastWorkoutDetailModal
        visible={!!selectedWorkoutId}
        onClose={() => setSelectedWorkoutId(null)}
        workoutId={selectedWorkoutId || undefined}
        onDeleted={refresh}
        onSetsSaved={refresh}
      />

      {createWorkoutName !== null ? (
        <CreateWorkoutModal
          visible={true}
          initialTitle={createWorkoutName}
          onClose={() => setCreateWorkoutName(null)}
        />
      ) : null}
    </FullScreenModal>
  );
}

export default memo(PastWorkoutsHistoryModal);
