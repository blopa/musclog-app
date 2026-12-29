import { ListAddButton } from 'platework/src/components/ListAddButton';
import { SurfaceColorProvider } from 'platework/src/context/SurfaceColorContext';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { isPlated } from 'platework/src/theme/skin';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import type { Units } from '@/constants/settings';
import type Exercise from '@/database/models/Exercise';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import type { SessionDraft } from '@/hooks/useWorkoutSessionController';
import type { GuidanceState } from '@/utils/progressionProjection';
import { getWeightUnitI18nKey } from '@/utils/units';

import {
  ExerciseActionChips,
  ExerciseThumbnail,
  type SessionExerciseAction,
  useExerciseCategory,
} from './ExerciseHeader';
import { ExerciseNotes, type SessionNote } from './ExerciseNotes';
import { GuidanceSummary } from './GuidanceSummary';
import { InlineSetRow, SetTableHeader } from './InlineSetRow';
import { canRevertStartAdjustment, type SessionBlock } from './sessionModel';
import type { SetDraftField } from './setDraft';

export function InlineExerciseCard({
  block,
  exercise,
  state,
  units,
  isCurrent,
  currentSetId,
  drafts,
  valuesFor,
  notes,
  warmup,
  busy,
  problem,
  onWhy,
  onRevert,
  onAction,
  onEdit,
  onComplete,
  onSkip,
  onDetails,
  onAddSet,
  showHint = false,
}: {
  block: SessionBlock;
  exercise: Exercise;
  state: GuidanceState;
  units: Units;
  isCurrent: boolean;
  currentSetId?: string;
  drafts: Record<string, Partial<SessionDraft>>;
  valuesFor: (setId: string) => SessionDraft;
  notes: SessionNote[];
  warmup: 'add' | 'remove' | null;
  busy: boolean;
  problem?: { setId: string; field: SetDraftField } | null;
  onWhy: () => void;
  onRevert: () => void;
  onAction: (action: SessionExerciseAction) => void;
  onEdit: (setId: string, patch: Partial<SessionDraft>) => void;
  onComplete: (setId: string) => void;
  onSkip: (setId: string) => void;
  onDetails: (setId: string) => void;
  onAddSet: () => void;
  showHint?: boolean;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const { skin } = theme;
  const plated = isPlated(skin);
  const { formatInteger } = useFormatAppNumber();
  const category = useExerciseCategory(exercise);
  const allDone = block.doneCount === block.rows.length;
  return (
    <SurfaceColorProvider color={theme.colors.background.card}>
      <SkinBox
        className={`gap-3 rounded-card border bg-bg-card p-4 ${isCurrent ? 'border-accent-primary' : 'border-border-light'}`}
        testID={`exercise-card-${block.logExerciseId}`}
      >
        <View className="flex-row items-center gap-3">
          <ExerciseThumbnail exercise={exercise} />
          <View className="min-w-0 flex-1">
            <Text
              className="text-base font-semibold text-text-primary"
              numberOfLines={2}
              style={displayFont}
            >
              {exercise.name}
            </Text>
            {category ? (
              <Text className="text-sm text-text-secondary" numberOfLines={1}>
                {category}
              </Text>
            ) : null}
          </View>
          {plated ? (
            <SkinSurface
              tone={allDone ? 'primary' : isCurrent ? 'yellow' : 'dark'}
              plate="sm"
              radius={theme.borderRadius.tag}
              faceStyle={{ paddingHorizontal: 8, paddingVertical: 4 }}
            >
              <Text
                className="text-xs font-semibold tabular-nums"
                style={[
                  displayFont,
                  { color: skin.tones[allDone ? 'primary' : isCurrent ? 'yellow' : 'dark'].ink },
                ]}
              >
                {t('trainingFlow.blockProgress', {
                  done: formatInteger(block.doneCount),
                  total: formatInteger(block.rows.length),
                })}
              </Text>
            </SkinSurface>
          ) : (
            <View
              className={`rounded-tag px-2.5 py-1 ${allDone ? 'bg-accent-primary' : 'bg-bg-tint'}`}
            >
              <Text
                className={`text-xs font-semibold tabular-nums ${allDone ? 'text-text-on-accent' : 'text-text-secondary'}`}
              >
                {t('trainingFlow.blockProgress', {
                  done: formatInteger(block.doneCount),
                  total: formatInteger(block.rows.length),
                })}
              </Text>
            </View>
          )}
        </View>

        <GuidanceSummary
          state={state}
          rule={block.rule}
          adjustment={block.focus.adjustment}
          units={units}
          onWhy={onWhy}
          canRevert={canRevertStartAdjustment(block)}
          onRevert={onRevert}
          flat
        />

        <ExerciseNotes notes={notes} onPress={() => onAction('notes')} />

        <ExerciseActionChips
          warmup={warmup}
          onAction={onAction}
          disabled={busy}
          canSwap={!allDone}
        />

        <View className="gap-1.5">
          <SetTableHeader weightUnit={t(getWeightUnitI18nKey(units))} />
          {block.rows.map((row) => (
            <InlineSetRow
              key={row.set.id}
              row={row}
              draft={drafts[row.set.id]}
              values={valuesFor(row.set.id)}
              units={units}
              isCurrent={row.set.id === currentSetId}
              busy={busy}
              invalidField={problem?.setId === row.set.id ? problem.field : null}
              onEdit={(draft) => onEdit(row.set.id, draft)}
              onComplete={() => onComplete(row.set.id)}
              onSkip={() => onSkip(row.set.id)}
              onDetails={() => onDetails(row.set.id)}
            />
          ))}
          {showHint ? (
            <Text className="px-1 pt-1 text-xs text-text-tertiary">
              {t('trainingFlow.setTapHint')}
            </Text>
          ) : null}
        </View>

        <ListAddButton label={t('trainingFlow.addSet')} disabled={busy} onPress={onAddSet} />
      </SkinBox>
    </SurfaceColorProvider>
  );
}
