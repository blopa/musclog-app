import { Activity, ChevronRight, Dumbbell, Footprints, Search } from 'lucide-react-native';
import { ComponentType, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Pressable, Text, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { PlatedOptionCard, PlatedOptionTile } from '@/components/skin/PlatedOptionRow';
import { SkinBox } from '@/components/skin/SkinBox';
import { Accordion } from '@/components/theme/Accordion';
import { Button } from '@/components/theme/Button';
import { SkeletonLoader } from '@/components/theme/SkeletonLoader';
import { SkinTag } from '@/components/theme/SkinTag';
import { TextInput } from '@/components/theme/TextInput';
import { CreateExerciseButton } from '@/components/workout/CreateExerciseButton';
import type Exercise from '@/database/models/Exercise';
import type { MuscleGroup } from '@/database/models/Exercise';
import { useExercises } from '@/hooks/useExercises';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { FALLBACK_EXERCISE_IMAGE } from '@/utils/exerciseImage';
import { isPlated } from '@/utils/skin';

import CreateExerciseModal from './CreateExerciseModal';
import { FullScreenModal } from './FullScreenModal';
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
                imageUrl={imageUrl?.trim() || undefined}
                art={
                  imageUrl?.trim() ? undefined : (
                    <Image
                      source={FALLBACK_EXERCISE_IMAGE}
                      style={{ width: '100%', height: '100%' }}
                      resizeMode="cover"
                    />
                  )
                }
              />
              <View className="min-w-0 flex-1 gap-1.5">
                <Text className="text-base font-semibold text-text-primary">{name}</Text>
                <SkinTag
                  label={tag.label}
                  tone={tag.variant === 'primary' ? 'primary' : 'neutral'}
                  className="self-start rounded-tag px-2 py-0.5"
                />
              </View>
              <ChevronRight size={theme.iconSize.md} color={theme.colors.text.tertiary} />
            </>
          )}
        </PlatedOptionCard>
      </View>
    );
  }

  return (
    <Pressable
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
                ? 'border border-accent-primary/30 bg-accent-primary/20'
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
      <ChevronRight size={theme.iconSize.md} color={theme.colors.text.tertiary} />
    </Pressable>
  );
}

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

  const {
    exercises: exerciseRecords,
    isLoading,
    isLoadingMore,
    hasMore,
    loadMore,
    refresh,
  } = useExercises({
    mode: 'list',
    searchTerm: searchQuery,
    initialLimit: 40,
    batchSize: 40,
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

  const exercisesByGroup = useMemo(() => {
    const grouped: Record<string, ExerciseData[]> = {};
    exercises.forEach((exercise) => {
      const group = exercise.muscleGroup;
      if (!grouped[group]) {
        grouped[group] = [];
      }

      grouped[group].push(exercise);
    });

    return grouped;
  }, [exercises]);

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

  const getExerciseImageUrl = (exercise: ExerciseData) => exercise.imageUrl ?? '';

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('exercises.title')}
      scrollable={false}
    >
      <KeyboardAwareScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        bottomOffset={16}
      >
        <View className="px-4 pb-32">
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

          {isLoading ? (
            <>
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
            </>
          ) : (
            Object.keys(exercisesByGroup)
              .sort()
              .map((group) => {
                const config = MUSCLE_GROUP_CONFIG[group] || {
                  name: group.charAt(0).toUpperCase() + group.slice(1),
                  icon: Dumbbell,
                };
                const groupExercises = exercisesByGroup[group];

                return (
                  <Accordion
                    key={group}
                    title={config.name}
                    count={groupExercises.length}
                    icon={config.icon}
                    isOpen={openAccordions[group] || false}
                    onToggle={() => toggleAccordion(group)}
                  >
                    {groupExercises.length === 0 ? (
                      <View className="border-t border-border-dark px-4 py-2">
                        <Text className="text-sm" style={{ color: theme.colors.status.brandPale }}>
                          {t('exercises.emptyGroupMessage', {
                            muscleGroup: config.name.toLowerCase(),
                          })}
                        </Text>
                      </View>
                    ) : (
                      groupExercises.map((exercise, index) => (
                        <ExerciseListItem
                          key={exercise.id}
                          index={index}
                          name={exercise.name}
                          type={exercise.type}
                          imageUrl={getExerciseImageUrl(exercise)}
                          onPress={() => handleExercisePress(exercise)}
                          getTypeTagLabel={getExerciseTypeTag}
                        />
                      ))
                    )}
                  </Accordion>
                );
              })
          )}

          {!isLoading && exercises.length === 0 && searchQuery.trim() ? (
            <View className="items-center justify-center py-12">
              <Text
                className="text-center"
                style={{
                  fontSize: theme.typography.fontSize.base,
                  color: theme.colors.text.secondary,
                }}
              >
                {t('workouts.addExercise.noExercisesFound', { query: searchQuery.trim() })}
              </Text>
            </View>
          ) : null}

          {hasMore && !isLoading ? (
            <View className="py-4">
              <Button
                label={isLoadingMore ? t('common.loading') : t('common.loadMore')}
                variant="outline"
                size="md"
                width="full"
                onPress={loadMore}
                disabled={isLoadingMore}
                loading={isLoadingMore}
              />
            </View>
          ) : null}
          {isLoading ? null : (
            <CreateExerciseButton
              query={searchQuery}
              exercises={exerciseRecords}
              onPress={setNewExerciseName}
            />
          )}
        </View>
      </KeyboardAwareScrollView>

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
