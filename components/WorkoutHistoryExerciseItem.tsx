import { Check } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, type TextStyle, View } from 'react-native';

import { PlatedBandCard } from '@/components/skin/PlatedBandCard';
import { SkinBox } from '@/components/skin/SkinBox';
import { Sticker } from '@/components/skin/Sticker';
import Exercise from '@/database/models/Exercise';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useIsCramped } from '@/hooks/useIsCramped';
import { useTheme } from '@/hooks/useTheme';
import { isPlated, listCardTone, type PlatedSkin, tiltFor } from '@/utils/skin';

import { SetData, SetRow, SetTableHeader } from './WorkoutHistorySetRow';

export type ExerciseData = Pick<Exercise, 'id' | 'name'> & {
  time: string;
  exerciseNumber: number;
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

function SetTable({
  exercise,
  weightUnitKey = 'workoutSession.kg',
  isPreview = false,
}: Omit<ExerciseItemProps, 'isLast'>) {
  const { t } = useTranslation();

  return (
    <>
      <SetTableHeader isPreview={isPreview} />
      <View className="gap-1 p-2">
        {exercise.sets.map((set) => (
          <SetRow
            key={set.setNumber}
            set={set}
            isPreview={isPreview}
            weightUnitSuffix={t(weightUnitKey)}
          />
        ))}
      </View>
      <SetProgressBars exercise={exercise} />
    </>
  );
}

function SetProgressBars({ exercise }: { exercise: ExerciseData }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { skin } = theme;

  if (!exercise.setProgress?.length) {
    return null;
  }

  const look = isPlated(skin)
    ? {
        containerClass: 'flex-row gap-2 px-3 pb-3',
        containerStyle: undefined,
        trackClass: 'h-3 overflow-hidden',
        trackStyle: {
          borderColor: skin.tones.dark.outline,
          borderRadius: theme.borderRadius.tag,
          borderWidth: skin.outline.regular,
        },
        fillClass: 'h-full',
        fill: skin.tones[listCardTone(exercise.exerciseNumber - 1)].fill,
        currentFill: skin.tones.yellow.fill,
        labelStyle: { color: theme.colors.text.secondary, fontWeight: '600' } as TextStyle,
        currentLabelStyle: { color: theme.colors.text.primary, fontWeight: 'bold' } as TextStyle,
      }
    : {
        containerClass: 'flex-row items-end gap-1 border-t px-4 pb-3 pt-1',
        containerStyle: { borderTopColor: theme.colors.border.light, height: theme.size['12'] },
        trackClass: 'h-1 overflow-hidden rounded-full',
        trackStyle: { backgroundColor: theme.colors.background.cardElevated },
        fillClass: 'h-full rounded-full',
        fill: theme.colors.status.info,
        currentFill: theme.colors.accent.primary,
        labelStyle: { color: theme.colors.text.tertiary, fontWeight: 'normal' } as TextStyle,
        currentLabelStyle: { color: theme.colors.accent.primary, fontWeight: 'bold' } as TextStyle,
      };

  return (
    <View className={look.containerClass} style={look.containerStyle}>
      {exercise.setProgress.map((progress, index) => {
        const isSkipped = exercise.sets[index]?.isSkipped ?? false;
        const isCurrent = (exercise.sets[index]?.isCurrent ?? false) && !isSkipped;

        return (
          <View key={index} className="flex-1 gap-1">
            <View className={look.trackClass} style={look.trackStyle}>
              <View
                className={look.fillClass}
                style={{
                  width: `${progress}%`,
                  backgroundColor: isCurrent ? look.currentFill : look.fill,
                }}
              />
            </View>
            <Text
              className="text-xs"
              style={[
                isCurrent ? look.currentLabelStyle : look.labelStyle,
                { textDecorationLine: isSkipped ? 'line-through' : 'none' },
              ]}
            >
              {t('workoutHistory.set', { number: index + 1 })}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

function PlatedExerciseItem({ skin, ...props }: ExerciseItemProps & { skin: PlatedSkin }) {
  const { exercise } = props;
  const { t } = useTranslation();
  const displayFont = useDisplayFont();
  const isCramped = useIsCramped();
  const index = exercise.exerciseNumber - 1;
  const tone = listCardTone(index);
  const number = t('workoutHistory.exercise', { number: exercise.exerciseNumber });
  const subtitle = exercise.time
    ? t('common.joinDot', { first: exercise.time, second: number })
    : number;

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
        <SetTable {...props} />
      </PlatedBandCard>
    </View>
  );
}

function FlatExerciseItem({ isLast, ...props }: ExerciseItemProps) {
  const { exercise } = props;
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
      </View>

      <View className={isCramped ? '' : 'ml-5 pl-8'}>
        <SkinBox
          className="overflow-hidden rounded-control border"
          style={{
            backgroundColor: theme.colors.background.card,
            borderColor: theme.colors.border.accent,
          }}
        >
          <SetTable {...props} />
        </SkinBox>
      </View>
    </View>
  );
}
