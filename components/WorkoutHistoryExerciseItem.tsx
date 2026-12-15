import { Check } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Image, Text, View } from 'react-native';

import { PlatedBandCard } from '@/components/skin/PlatedBandCard';
import { SkinBox } from '@/components/skin/SkinBox';
import { Sticker } from '@/components/skin/Sticker';
import Exercise from '@/database/models/Exercise';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useIsCramped } from '@/hooks/useIsCramped';
import { useTheme } from '@/hooks/useTheme';
import { isPlated, LIST_CARD_TONES, type PlatedSkin, tiltFor } from '@/utils/skin';

import { PARTIALS_COLUMN_FLEX, SetData, SetRow, WEIGHT_COLUMN_FLEX } from './WorkoutHistorySetRow';

export type ExerciseData = Pick<Exercise, 'id' | 'name'> & {
  time: string;
  exerciseNumber: number;
  image?: any;
  sets: SetData[];
  setProgress?: number[];
  weightUnitKey?: 'workoutSession.kg' | 'workoutSession.lb';
};

type ExerciseItemProps = {
  exercise: ExerciseData;
  isLast: boolean;
  weightUnitKey?: 'workoutSession.kg' | 'workoutSession.lb';
  isPreview?: boolean;
};

export function ExerciseItem(props: ExerciseItemProps) {
  const { skin } = useTheme();

  return isPlated(skin) ? (
    <PlatedExerciseItem {...props} skin={skin} />
  ) : (
    <FlatExerciseItem {...props} />
  );
}

const STICKER_SIZE = 32;

function PlatedExerciseItem({
  exercise,
  weightUnitKey = 'workoutSession.kg',
  isPreview = false,
  skin,
}: ExerciseItemProps & { skin: PlatedSkin }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const displayFont = useDisplayFont();
  const isCramped = useIsCramped();
  const index = exercise.exerciseNumber - 1;
  const tone = LIST_CARD_TONES[index % LIST_CARD_TONES.length];
  const number = t('workoutHistory.exercise', { number: exercise.exerciseNumber });
  const subtitle = exercise.time
    ? t('common.joinDot', { first: exercise.time, second: number })
    : number;
  const columnClass = 'text-center text-xs font-semibold text-text-primary';

  return (
    <View className="mb-3">
      <PlatedBandCard
        tone={tone}
        plateTone={tone}
        title={exercise.name ?? ''}
        subtitle={subtitle}
        leading={
          isCramped ? null : (
            <Sticker size={STICKER_SIZE} tone="paper" tilt={tiltFor(index)}>
              {(ink) => (
                <Text className="text-base font-semibold" style={[{ color: ink }, displayFont]}>
                  {exercise.exerciseNumber}
                </Text>
              )}
            </Sticker>
          )
        }
      >
        <View
          className="flex-row px-2"
          style={{
            borderBottomColor: skin.tones.dark.outline,
            borderBottomWidth: skin.outline.regular,
          }}
        >
          <View className="w-8 items-center py-2">
            <Text className={columnClass}>#</Text>
          </View>
          <View className="min-w-0 items-center px-0.5 py-2" style={{ flex: WEIGHT_COLUMN_FLEX }}>
            <Text className={columnClass}>{t('workoutSession.weight')}</Text>
          </View>
          <View className="min-w-0 flex-1 items-center px-0.5 py-2">
            <Text className={columnClass}>{t('workoutSession.reps')}</Text>
          </View>
          {!isPreview ? (
            <View
              className="min-w-0 items-center px-0.5 py-2"
              style={{ flex: PARTIALS_COLUMN_FLEX }}
            >
              <Text className={columnClass}>{t('workoutSession.partials')}</Text>
            </View>
          ) : null}
        </View>

        <View className="gap-1 p-2">
          {exercise.sets.map((set, setIndex) => (
            <SetRow
              key={set.setNumber}
              set={set}
              isLast={setIndex === exercise.sets.length - 1}
              isPreview={isPreview}
              weightUnitSuffix={t(weightUnitKey)}
            />
          ))}
        </View>

        {exercise.setProgress && exercise.setProgress.length > 0 ? (
          <View className="flex-row gap-2 px-3 pb-3">
            {exercise.setProgress.map((progress, setIndex) => {
              const isSkipped = exercise.sets[setIndex]?.isSkipped ?? false;

              return (
                <View key={setIndex} className="flex-1 gap-1">
                  <View
                    className="h-3 overflow-hidden"
                    style={{
                      borderColor: skin.tones.dark.outline,
                      borderRadius: theme.borderRadius.tag,
                      borderWidth: skin.outline.regular,
                    }}
                  >
                    <View
                      className="h-full"
                      style={{ width: `${progress}%`, backgroundColor: skin.tones[tone].fill }}
                    />
                  </View>
                  <Text
                    className="text-xs font-semibold text-text-secondary"
                    style={{ textDecorationLine: isSkipped ? 'line-through' : 'none' }}
                  >
                    {t('workoutHistory.set', { number: setIndex + 1 })}
                  </Text>
                </View>
              );
            })}
          </View>
        ) : null}
      </PlatedBandCard>
    </View>
  );
}

function FlatExerciseItem({
  exercise,
  isLast,
  weightUnitKey = 'workoutSession.kg',
  isPreview = false,
}: ExerciseItemProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const isCramped = useIsCramped();
  const hasCurrentSet = exercise.sets.some((set) => set.isCurrent && !set.isSkipped);

  return (
    <View className="relative mb-6">
      {!isLast ? (
        <View
          className="absolute top-12 w-0.5"
          style={{
            bottom: -theme.spacing.padding.xl,
            left: theme.spacing.gap.lg,
            backgroundColor: theme.colors.border.light,
          }}
        />
      ) : null}

      <View className="relative z-10 mb-3 flex-row items-center gap-3">
        <View
          className="h-10 w-10 shrink-0 items-center justify-center rounded-full border-2"
          style={{
            borderColor: hasCurrentSet ? theme.colors.accent.primary : theme.colors.border.light,
            backgroundColor: theme.colors.background.primary,
          }}
        >
          <Check
            size={theme.iconSize.lg}
            color={hasCurrentSet ? theme.colors.accent.primary : theme.colors.text.tertiary}
          />
        </View>

        <View className="flex-1">
          <View className="mb-1 flex-row items-center gap-2">
            <Text className="text-sm font-semibold text-text-secondary">{exercise.time}</Text>
            <View
              className="h-1 w-1 rounded-full"
              style={{ backgroundColor: theme.colors.text.secondary }}
            />
            <Text className="text-sm font-medium text-text-secondary">
              {t('workoutHistory.exercise', { number: exercise.exerciseNumber })}
            </Text>
          </View>
          <Text className="text-lg font-semibold text-text-primary">{exercise.name}</Text>
        </View>

        {exercise.image ? (
          <View className="h-8 w-8 overflow-hidden rounded-control border border-border-light">
            <Image source={exercise.image} className="h-full w-full" resizeMode="cover" />
          </View>
        ) : null}
      </View>

      <View className={isCramped ? '' : 'ml-5 pl-8'}>
        <SkinBox
          className="overflow-hidden rounded-control border"
          style={{
            backgroundColor: theme.colors.background.card,
            borderColor: theme.colors.border.accent,
          }}
        >
          <View
            className="flex-row border-b px-2"
            style={{
              borderBottomColor: theme.colors.border.light,
              backgroundColor: theme.colors.background.ink3,
            }}
          >
            <View className="w-6 items-center py-2">
              <Text className="text-xs font-semibold text-text-secondary">#</Text>
            </View>
            <View className="min-w-0 items-center px-0.5 py-2" style={{ flex: WEIGHT_COLUMN_FLEX }}>
              <Text className="text-center text-xs font-semibold text-text-secondary">
                {t('workoutSession.weight')}
              </Text>
            </View>
            <View className="min-w-0 flex-1 items-center px-0.5 py-2">
              <Text className="text-center text-xs font-semibold text-text-secondary">
                {t('workoutSession.reps')}
              </Text>
            </View>
            {!isPreview ? (
              <View
                className="min-w-0 items-center px-0.5 py-2"
                style={{ flex: PARTIALS_COLUMN_FLEX }}
              >
                <Text className="text-center text-xs font-semibold text-text-secondary">
                  {t('workoutSession.partials')}
                </Text>
              </View>
            ) : null}
          </View>

          <View className="gap-1 p-2">
            {exercise.sets.map((set, index) => (
              <SetRow
                key={set.setNumber}
                set={set}
                isLast={index === exercise.sets.length - 1}
                isPreview={isPreview}
                weightUnitSuffix={t(weightUnitKey)}
              />
            ))}
          </View>

          {exercise.setProgress && exercise.setProgress.length > 0 ? (
            <View
              className="flex-row items-end gap-1 border-t px-4 pb-3 pt-1"
              style={{
                borderTopColor: theme.colors.border.light,
                height: theme.size['12'],
              }}
            >
              {exercise.setProgress.map((progress, index) => {
                const isSkipped = exercise.sets[index]?.isSkipped ?? false;
                const isCurrent = (exercise.sets[index]?.isCurrent ?? false) && !isSkipped;
                let labelColor = theme.colors.text.tertiary;
                if (isSkipped) {
                  labelColor = theme.colors.text.tertiary;
                } else if (isCurrent) {
                  labelColor = theme.colors.accent.primary;
                }

                return (
                  <View key={index} className="flex-1 gap-1">
                    <View
                      className="h-1 overflow-hidden rounded-full"
                      style={{ backgroundColor: theme.colors.background.cardElevated }}
                    >
                      <View
                        className="h-full rounded-full"
                        style={{
                          width: `${progress}%`,
                          backgroundColor: isCurrent
                            ? theme.colors.accent.primary
                            : theme.colors.status.info,
                        }}
                      />
                    </View>
                    <Text
                      className="text-xs"
                      style={{
                        color: labelColor,
                        fontWeight: isCurrent ? 'bold' : 'normal',
                        textDecorationLine: isSkipped
                          ? ('line-through' as const)
                          : ('none' as const),
                      }}
                    >
                      {t('workoutHistory.set', { number: index + 1 })}
                    </Text>
                  </View>
                );
              })}
            </View>
          ) : null}
        </SkinBox>
      </View>
    </View>
  );
}
