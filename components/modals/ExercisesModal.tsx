import { Activity, ChevronRight, Dumbbell, Footprints, Search } from 'lucide-react-native';
import { AccordionListHeader, AccordionListItem } from 'platework/src/components/Accordion';
import { ChevronIndicator } from 'platework/src/components/ChevronIndicator';
import { SkeletonLoader } from 'platework/src/components/SkeletonLoader';
import { SkinTag } from 'platework/src/components/SkinTag';
import { TextInput } from 'platework/src/components/TextInput';
import { PlatedOptionCard, PlatedOptionTile } from 'platework/src/skin/PlatedOptionRow';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { isPlated } from 'platework/src/theme/skin';
import { ComponentType, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Image, type ListRenderItem, Pressable, Text, View } from 'react-native';

import { CreateExerciseButton } from '@/components/workout/CreateExerciseButton';
import type Exercise from '@/database/models/Exercise';
import type { MuscleGroup } from '@/database/models/Exercise';
import { useExercises } from '@/hooks/useExercises';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { FALLBACK_EXERCISE_IMAGE } from '@/utils/exerciseImage';

import CreateExerciseModal from './CreateExerciseModal';
import { buildExerciseGroupRows, type ExerciseGroupRow } from './exerciseGroupRows';
import { FullScreenModal } from './FullScreenModal';
import { renderKeyboardAwareListScroll } from './keyboardAwareListScroll';
import ViewExerciseModal from './ViewExerciseModal';

export type ExerciseData = {
  id: string;
  name: string;
  type: string;
  muscleGroup: MuscleGroup;
  imageUrl?: string;
  loadMultiplier?: number;
};

const mapEquipmentTypeToType = (equipmentType: string): string => {
  switch (equipmentType) {
    case 'Bodyweight':
      return 'bodyweight';
    case 'Machine':
      return 'machine';
    default:
      return 'equipment';
  }
};

function toExerciseData(exercise: Exercise): ExerciseData {
  return {
    id: exercise.id,
    name: exercise.name ?? '',
    type: mapEquipmentTypeToType(exercise.equipmentType ?? ''),
    muscleGroup: exercise.muscleGroup ?? '',
    imageUrl: exercise.imageUrl || undefined,
    loadMultiplier: exercise.loadMultiplier,
  };
}

function ExerciseListItem({
  index,
  name,
  type,
  imageUrl,
  onPress,
  getTypeTagLabel,
}: {
  index: number;
  name: string;
  type: string;
  imageUrl?: string;
  onPress: () => void;
  getTypeTagLabel: (type: string) => { label: string; variant: 'primary' | 'secondary' };
}) {
  const theme = useTheme();
  const tag = getTypeTagLabel(type);

  if (isPlated(theme.skin)) {
    return (
      <View className="px-3 pt-3">
        <PlatedOptionCard index={index} selected={false} onPress={onPress}>
          {() => (
            <>
              <PlatedOptionTile
                index={index}
                imageUrl={imageUrl}
                fallbackSource={FALLBACK_EXERCISE_IMAGE}
              />
              <View className="min-w-0 flex-1 gap-1.5">
                <Text className="text-base font-semibold text-text-primary">{name}</Text>
                <SkinTag
                  label={tag.label}
                  tone={tag.variant === 'primary' ? 'primary' : 'neutral'}
                  className="self-start rounded-tag px-2 py-0.5"
                />
              </View>
              <ChevronIndicator
                icon={ChevronRight}
                size={theme.iconSize.md}
                color={theme.colors.text.tertiary}
              />
            </>
          )}
        </PlatedOptionCard>
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="flex-row items-center gap-4 px-4 py-3 active:bg-bg-tint"
    >
      <View
        className="h-14 w-14 overflow-hidden rounded-control bg-bg-card"
        style={{ backgroundColor: theme.colors.background.exerciseCardBackground }}
      >
        <Image
          source={imageUrl?.trim() ? { uri: imageUrl } : FALLBACK_EXERCISE_IMAGE}
          style={{ width: '100%', height: '100%' }}
          resizeMode="cover"
        />
      </View>
      <View className="flex-1">
        <Text className="text-base font-medium text-text-primary">{name}</Text>
        <View className="mt-1 flex-row items-center gap-2">
          <View
            className={`rounded-tag px-2 py-0.5 ${
              tag.variant === 'primary'
                ? 'border border-accent-primary/30 bg-tint-primary-strong'
                : 'border border-border-dark bg-bg-card'
            }`}
          >
            <Text
              className="font-bold"
              style={{
                fontSize: theme.typography.fontSize.xs,
                color:
                  tag.variant === 'primary'
                    ? theme.colors.accent.primary
                    : theme.colors.status.brandPale,
              }}
            >
              {tag.label}
            </Text>
          </View>
        </View>
      </View>
      <ChevronIndicator
        icon={ChevronRight}
        size={theme.iconSize.md}
        color={theme.colors.text.tertiary}
      />
    </Pressable>
  );
}

const NO_ROWS: ExerciseGroupRow<ExerciseData>[] = [];

const rowKey = (row: ExerciseGroupRow<ExerciseData>) => row.key;

type ExercisesModalProps = {
  visible: boolean;
  onClose: () => void;
  onSelectExercise?: (exercise: ExerciseData) => void;
};

export default function ExercisesModal({
  visible,
  onClose,
  onSelectExercise,
}: ExercisesModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  const [searchQuery, setSearchQuery] = useState('');
  const [viewExerciseId, setViewExerciseId] = useState<string | null>(null);
  const [openAccordions, setOpenAccordions] = useState<Record<string, boolean>>({
    chest: true,
  });

  const MUSCLE_GROUP_CONFIG: Record<
    string,
    { name: string; icon: ComponentType<{ size: number; color: string }> }
  > = {
    chest: { name: t('exercises.muscleGroups.chest'), icon: Activity },
    back: { name: t('exercises.muscleGroups.back'), icon: Dumbbell },
    legs: { name: t('exercises.muscleGroups.legs'), icon: Footprints },
    shoulders: { name: t('exercises.muscleGroups.shoulders'), icon: Activity },
    arms: { name: t('exercises.muscleGroups.arms'), icon: Dumbbell },
    core: { name: t('exercises.muscleGroups.core'), icon: Activity },
    abdomen: { name: t('exercises.muscleGroups.abdomen'), icon: Activity },
    glutes: { name: t('exercises.muscleGroups.glutes'), icon: Footprints },
    full_body: { name: t('exercises.muscleGroups.fullBody'), icon: Activity },
  };

  const searchTerm = searchQuery.trim();
  const {
    exercises: exerciseRecords,
    isLoading,
    refresh,
  } = useExercises({
    mode: searchTerm ? 'search' : 'list',
    searchTerm,
    getAll: true,
    visible,
  });

  const [newExerciseName, setNewExerciseName] = useSubModalState<string | null>(visible, null);

  const exercises = useMemo<ExerciseData[]>(
    () => exerciseRecords.map(toExerciseData),
    [exerciseRecords]
  );

  const getExerciseTypeTag = (type: string) => {
    switch (type) {
      case 'bodyweight':
        return { label: t('exercises.typeTags.bodyweight'), variant: 'primary' as const };
      case 'machine':
      case 'equipment':
        return { label: t('exercises.typeTags.equipment'), variant: 'secondary' as const };
      default:
        return { label: t('exercises.typeTags.equipment'), variant: 'secondary' as const };
    }
  };

  const rows = useMemo(
    () => buildExerciseGroupRows(exercises, openAccordions),
    [exercises, openAccordions]
  );

  const toggleAccordion = (group: string) => {
    setOpenAccordions((prev) => ({
      ...prev,
      [group]: !prev[group],
    }));
  };

  const handleExercisePress = (exercise: ExerciseData) => {
    if (onSelectExercise) {
      onSelectExercise(exercise);
      return;
    }

    setViewExerciseId(exercise.id);
  };

  const handleViewExerciseClose = () => {
    setViewExerciseId(null);
  };

  const handleExerciseDeletedOrUpdated = () => {
    void refresh();
  };

  const renderRow: ListRenderItem<ExerciseGroupRow<ExerciseData>> = ({ item }) => {
    if (item.kind === 'header') {
      const config = MUSCLE_GROUP_CONFIG[item.group] || {
        name: item.group.charAt(0).toUpperCase() + item.group.slice(1),
        icon: Dumbbell,
      };

      return (
        <AccordionListHeader
          title={config.name}
          count={item.count}
          icon={config.icon}
          isOpen={item.isOpen}
          onToggle={() => toggleAccordion(item.group)}
        />
      );
    }

    return (
      <AccordionListItem isFirst={item.index === 0} isLast={item.isLast}>
        <ExerciseListItem
          index={item.index}
          name={item.exercise.name}
          type={item.exercise.type}
          imageUrl={item.exercise.imageUrl ?? ''}
          onPress={() => handleExercisePress(item.exercise)}
          getTypeTagLabel={getExerciseTypeTag}
        />
      </AccordionListItem>
    );
  };

  const listHeader = (
    <View className="py-3">
      <View className="py-3">
        <TextInput
          label=""
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder={t('exercises.searchPlaceholder')}
          icon={<Search size={theme.iconSize.md} color={theme.colors.status.brandPale} />}
        />
      </View>
    </View>
  );

  const renderEmpty = () => {
    if (isLoading) {
      return (
        <View>
          {[1, 2, 3, 4].map((i) => (
            <SkinBox
              key={i}
              className="mb-4 overflow-hidden rounded-control border border-border-dark bg-bg-card"
            >
              <View className="flex-row items-center justify-between px-4 py-4">
                <View className="flex-row items-center gap-3">
                  <SkeletonLoader
                    width={theme.size.lg}
                    height={theme.size.lg}
                    borderRadius={theme.borderRadius.full}
                  />
                  <SkeletonLoader width={theme.size['120']} height={theme.size['5']} />
                </View>
                <SkeletonLoader
                  width={theme.size.lg}
                  height={theme.size.lg}
                  borderRadius={theme.borderRadius.full}
                />
              </View>
            </SkinBox>
          ))}
        </View>
      );
    }

    if (!searchTerm) {
      return undefined;
    }

    return (
      <View className="items-center justify-center py-12">
        <Text
          className="text-center"
          style={{
            fontSize: theme.typography.fontSize.base,
            color: theme.colors.text.secondary,
          }}
        >
          {t('workouts.addExercise.noExercisesFound', { query: searchTerm })}
        </Text>
      </View>
    );
  };

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('exercises.title')}
      scrollable={false}
    >
      <FlatList
        className="flex-1"
        data={isLoading ? NO_ROWS : rows}
        keyExtractor={rowKey}
        renderItem={renderRow}
        renderScrollComponent={renderKeyboardAwareListScroll}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={renderEmpty()}
        ListFooterComponent={
          <View className="pb-32">
            {isLoading ? null : (
              <CreateExerciseButton
                query={searchQuery}
                exercises={exerciseRecords}
                onPress={setNewExerciseName}
              />
            )}
          </View>
        }
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: theme.spacing.padding.base }}
      />

      <ViewExerciseModal
        visible={viewExerciseId !== null}
        onClose={handleViewExerciseClose}
        exerciseId={viewExerciseId}
        onExerciseDeleted={handleExerciseDeletedOrUpdated}
        onExerciseUpdated={handleExerciseDeletedOrUpdated}
        onExerciseDuplicated={handleExerciseDeletedOrUpdated}
      />

      {newExerciseName === null ? null : (
        <CreateExerciseModal
          visible
          initialName={newExerciseName}
          onClose={() => setNewExerciseName(null)}
          onCreated={(exercise) => {
            void refresh();
            handleExercisePress(toExerciseData(exercise));
          }}
        />
      )}
    </FullScreenModal>
  );
}
