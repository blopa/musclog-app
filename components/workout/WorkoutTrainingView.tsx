import { CheckCircle, Flag } from 'lucide-react-native';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type LayoutChangeEvent, Text, View } from 'react-native';
import {
  KeyboardAwareScrollView,
  type KeyboardAwareScrollViewRef,
} from 'react-native-keyboard-controller';

import { SkinBox, useSkinInk } from '@/components/skin/SkinBox';
import { Button } from '@/components/theme/Button';
import { ListAddButton } from '@/components/theme/ListAddButton';
import { useSnackbar } from '@/context/SnackbarContext';
import type Exercise from '@/database/models/Exercise';
import type { EnrichedWorkoutLogSet } from '@/database/services/WorkoutService';
import { useActiveGym } from '@/hooks/useActiveGym';
import { useExerciseUserSettings } from '@/hooks/useExerciseUserSettings';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { useUser } from '@/hooks/useUser';
import type { SessionDraft } from '@/hooks/useWorkoutSessionController';
import { useWorkoutSessionController } from '@/hooks/useWorkoutSessionController';
import { useWorkTimer } from '@/hooks/useWorkTimer';
import { formatDisplayWeightKg } from '@/utils/formatDisplayWeight';
import { weightInputStep } from '@/utils/loadIncrement';
import { resolveRestSeconds } from '@/utils/restTimer';
import { getWeightUnitI18nKey } from '@/utils/units';
import { warmupOfferFor, type WarmupSetPrescription } from '@/utils/warmupSets';
import {
  isPerformedWorkoutSet,
  isRemovableExtraSet,
  isResolvedWorkoutSet,
  isSkippedWorkoutSet,
  isWorkingSet,
} from '@/utils/workoutSetCompletion';
import {
  getFirstUnloggedInEffectiveOrder,
  getNextSetInEffectiveOrder,
} from '@/utils/workoutSupersetOrder';

import type { SessionExerciseAction } from './session/ExerciseHeader';
import type { SessionNote } from './session/ExerciseNotes';
import { FirstSessionTip } from './session/FirstSessionTip';
import { GuidedCompleteButton, GuidedExerciseView } from './session/GuidedExerciseView';
import { InlineExerciseCard } from './session/InlineExerciseCard';
import { RestTimerBar } from './session/RestTimerBar';
import { buildSessionBlocks, guidanceStateFor, type SessionBlock } from './session/sessionModel';
import { SessionVoiceRow } from './session/SessionVoiceRow';
import { SetDetailsSheet } from './session/SetDetailsSheet';
import {
  draftFromSet,
  linkEffortPatch,
  reconcileWeightDraft,
  type SetDraftField,
  setDraftProblem,
  stampWeightPatch,
  valuesFromDraft,
} from './session/setDraft';
import { WorkoutVoiceControl } from './session/WorkoutVoiceControl';
import { WorkTimerBar } from './session/WorkTimerBar';

const INVALID_FIELD_KEYS = {
  weight: 'trainingFlow.invalidWeight',
  reps: 'trainingFlow.invalidReps',
  rir: 'trainingFlow.invalidRir',
  rpe: 'trainingFlow.invalidRpe',
  partials: 'trainingFlow.invalidPartials',
} as const satisfies Record<SetDraftField, string>;

type Controller = ReturnType<typeof useWorkoutSessionController>;

const SESSION_MAX_WIDTH = 720;

export type TrainingViewAction = 'guidance' | SessionExerciseAction;

export function WorkoutTrainingView({
  sets,
  exercises,
  controller,
  selectedLogExerciseId,
  onSelect,
  onAction,
  onWarmups,
  onAddSet,
  onRemoveSet,
  onSaveSetNote,
  onAddExercise,
  onFinish,
  onVoiceTranscript,
  sessionFrameHeight = 0,
  controls,
  children,
}: {
  sets: EnrichedWorkoutLogSet[];
  exercises: Exercise[];
  controller: Controller;
  selectedLogExerciseId?: string;
  onSelect: (id: string) => void;
  onAction: (logExerciseId: string, action: TrainingViewAction) => void;
  onWarmups: (logExerciseId: string, warmups: readonly WarmupSetPrescription[] | 'remove') => void;
  onAddSet: (logExerciseId: string) => void;
  onRemoveSet: (setId: string) => void;
  onSaveSetNote: (setId: string, note: string) => Promise<void>;
  onAddExercise: () => void;
  onFinish: () => void;
  onVoiceTranscript?: (text: string) => boolean | Promise<boolean>;
  sessionFrameHeight?: number;
  controls?: ReactNode;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const successInk = useSkinInk('success');
  const { locale, formatInteger } = useFormatAppNumber();
  const { showSnackbar } = useSnackbar();
  const {
    units: accountUnits,
    autoStartRestTimer,
    restTimerHaptics,
    restHapticStrength,
  } = useSettings();
  const { gym } = useActiveGym();
  const { user } = useUser();
  const { unitsFor, get } = useExerciseUserSettings();
  const [timerChoice, setTimerChoice] = useState<{ restId: number; expanded: boolean } | null>(
    null
  );
  const [detailsSetId, setDetailsSetId] = useState<string | null>(null);
  const [problem, setProblem] = useState<{ setId: string; field: SetDraftField } | null>(null);
  const [voiceListening, setVoiceListening] = useState(false);
  const [viewHeight, setViewHeight] = useState(0);
  const [bottomBarsHeight, setBottomBarsHeight] = useState(0);
  const scroll = useRef<KeyboardAwareScrollViewRef>(null);
  const cardPositions = useRef(new Map<string, number>());
  const insightsHeight = useRef(0);

  const blocks = useMemo(() => buildSessionBlocks(sets), [sets]);
  const exerciseById = useMemo(() => new Map(exercises.map((ex) => [ex.id, ex])), [exercises]);
  const next = getFirstUnloggedInEffectiveOrder(sets);
  const allResolved = sets.length > 0 && sets.every(isResolvedWorkoutSet);
  const currentBlock =
    blocks.find((block) => block.logExerciseId === selectedLogExerciseId) ??
    blocks.find((block) => block.logExerciseId === next?.logExerciseId) ??
    blocks[0];

  const workTimer = useWorkTimer({
    hapticsEnabled: restTimerHaptics,
    hapticStrength: restHapticStrength,
    onFinish: () => {
      if (!autoStartRestTimer || controller.restSeconds > 0) {
        return false;
      }

      void controller.startRest(
        resolveRestSeconds(currentBlock?.focus.restTimeAfter, controller.defaultRest)
      );
      return true;
    },
  });

  const editDraft = (setId: string, patch: Partial<SessionDraft>) => {
    const set = sets.find((row) => row.id === setId);
    const linked = linkEffortPatch(patch, locale);
    if (problem?.setId === setId && patch[problem.field] !== undefined) {
      setProblem(null);
    }

    controller.edit(
      setId,
      set ? stampWeightPatch(linked, unitsFor(set.exerciseId), locale) : linked
    );
  };

  const isCurrentBlock = (block: SessionBlock) => block === currentBlock && !allResolved;
  const valuesFor = (setId: string) => {
    const set = sets.find((row) => row.id === setId)!;
    const units = unitsFor(set.exerciseId);
    const draft = controller.drafts[setId];
    return {
      ...draftFromSet(set, units, locale),
      ...draft,
      ...reconcileWeightDraft(draft, units, locale),
    };
  };

  const complete = (setId: string) => {
    const set = sets.find((row) => row.id === setId);
    if (!set) {
      return;
    }

    if (isSkippedWorkoutSet(set)) {
      void controller.unskip(setId);
      return;
    }

    const reopening = isPerformedWorkoutSet(set);
    const invalid = reopening ? null : setDraftProblem(valuesFor(setId), locale);
    if (invalid) {
      setProblem({ setId, field: invalid });
      showSnackbar('error', t(INVALID_FIELD_KEYS[invalid]));
      if (invalid === 'rir' || invalid === 'rpe' || invalid === 'partials') {
        setDetailsSetId(setId);
      }

      return;
    }

    const loggedValues = valuesFromDraft(
      valuesFor(setId),
      unitsFor(set.exerciseId),
      locale,
      controller.drafts[setId]?.weight !== undefined || controller.drafts[setId]?.reps !== undefined
    );
    const restAlreadyStarted = workTimer.consumeRestHandoff(controller.restSeconds > 0);
    void controller
      .complete(setId, loggedValues, restAlreadyStarted ? { autoRest: false } : undefined)
      .then((completed) => {
        if (!completed || !reopening) {
          return;
        }

        showSnackbar('success', t('trainingFlow.setReopened'), {
          action: t('trainingFlow.undo'),
          duration: 5000,
          onAction: () =>
            void controller.complete(setId, { ...loggedValues, manual: true }, { autoRest: false }),
        });
      });
  };

  const skip = (setId: string) => {
    void controller.skip(setId).then((skipped) => {
      if (!skipped) {
        return;
      }

      showSnackbar('success', t('trainingFlow.setSkipped'), {
        action: t('trainingFlow.undo'),
        duration: 5000,
        onAction: () => void controller.unskip(setId),
      });
    });
  };

  const warmupOfferForBlock = (block: SessionBlock) =>
    warmupOfferFor({
      exerciseSets: block.rows.map((row) => row.set),
      currentSet: block.focus,
      workingKg: block.focus.weight,
      gym,
      equipmentType: exerciseById.get(block.exerciseId)?.equipmentType,
      units: unitsFor(block.exerciseId),
    });
  const warmupFor = (block: SessionBlock): 'add' | 'remove' | null => {
    const offer = warmupOfferForBlock(block);
    if (offer.toAdd.length) {
      return 'add';
    }

    return offer.canRemove ? 'remove' : null;
  };

  const action = (block: SessionBlock, kind: SessionExerciseAction) => {
    if (kind === 'warmup') {
      const offer = warmupOfferForBlock(block);
      onWarmups(block.logExerciseId, offer.toAdd.length ? offer.toAdd : 'remove');
      return;
    }

    onAction(block.logExerciseId, kind);
  };

  const notesFor = (block: SessionBlock) => {
    const notes: SessionNote[] = [];
    const pinned = get(block.exerciseId).note;
    if (pinned) {
      notes.push({ kind: 'pinned', text: pinned });
    }

    if (block.focus.notes) {
      notes.push({ kind: 'session', text: block.focus.notes });
    }

    return notes;
  };

  const currentBlockId = currentBlock?.logExerciseId;
  const nextSetId = next?.id;
  useEffect(() => {
    if (controller.view !== 'inline' || !currentBlockId || (!nextSetId && !selectedLogExerciseId)) {
      return;
    }

    const y = cardPositions.current.get(currentBlockId);
    if (y != null) {
      scroll.current?.scrollTo({ y: Math.max(0, insightsHeight.current + y - 8), animated: true });
    }
  }, [nextSetId, controller.view, currentBlockId, selectedLogExerciseId]);

  const resting = controller.restSeconds > 0;
  const timerExpanded =
    timerChoice?.restId === controller.restId
      ? timerChoice.expanded
      : resting && controller.view === 'guided';

  const workingDone = sets.filter(isWorkingSet);
  const volumeKg = workingDone.reduce((sum, set) => sum + set.weight * set.reps, 0);
  let summaryText: string | null = null;
  if (allResolved && workingDone.length > 0) {
    summaryText =
      volumeKg > 0
        ? t('trainingFlow.allDoneSummary', {
            sets: formatInteger(workingDone.length),
            volume: formatDisplayWeightKg(locale, accountUnits, volumeKg),
            unit: t(getWeightUnitI18nKey(accountUnits)),
          })
        : t('trainingFlow.allDoneSets', { sets: formatInteger(workingDone.length) });
  }

  const finish = (
    <Button
      label={t('trainingFlow.finish')}
      icon={CheckCircle}
      onPress={onFinish}
      disabled={controller.busy}
      variant={allResolved ? 'gradientCta' : 'outline'}
      platedTone={allResolved ? undefined : 'lilac'}
      stickerTone={allResolved ? undefined : 'primary'}
      size="lg"
      width="full"
    />
  );
  const lastSet = allResolved
    ? sets.reduce((last, set) => ((set.setOrder ?? 0) > (last.setOrder ?? 0) ? set : last))
    : undefined;
  const lastBlock = blocks.find((block) => block.logExerciseId === lastSet?.logExerciseId);
  const lastExercise = lastBlock ? exerciseById.get(lastBlock.exerciseId) : undefined;
  const showsGuidedSummary = controller.view === 'guided' && allResolved && !selectedLogExerciseId;
  const finishButton = (
    <View className="gap-3 pt-2">
      {allResolved ? (
        <SkinBox
          tone="success"
          className="items-center gap-1 rounded-card bg-accent-primary/10 p-4"
        >
          <Flag size={theme.iconSize.lg} color={successInk ?? theme.colors.accent.primary} />
          <Text className="text-lg font-semibold text-text-primary">
            {t('trainingFlow.allDone')}
          </Text>
          {summaryText ? (
            <Text className="text-center text-base font-semibold text-accent-primary">
              {summaryText}
            </Text>
          ) : null}
          <Text className="text-center text-sm text-text-secondary">
            {t('trainingFlow.allDoneHint')}
          </Text>
        </SkinBox>
      ) : null}
      {showsGuidedSummary && lastBlock && lastExercise ? (
        <ListAddButton
          label={t('trainingFlow.addSetTo', { name: lastExercise.name })}
          disabled={controller.busy}
          onPress={() => onAddSet(lastBlock.logExerciseId)}
        />
      ) : null}
      {controller.view === 'inline' || allResolved ? (
        <ListAddButton label={t('trainingFlow.addExercise')} onPress={onAddExercise} />
      ) : null}
      {allResolved ? null : finish}
    </View>
  );

  let body: ReactNode;
  let pinnedAction: ReactNode = null;
  if (controller.view === 'guided' && currentBlock) {
    const exercise = exerciseById.get(currentBlock.exerciseId);
    const row =
      currentBlock.rows.find((candidate) => candidate.set.id === currentBlock.focus.id) ??
      currentBlock.rows[0];
    const index = blocks.indexOf(currentBlock);
    const upcoming = getNextSetInEffectiveOrder(sets, row.set.setOrder ?? 0);
    const upcomingBlock = upcoming
      ? blocks.find((block) => block.logExerciseId === upcoming.logExerciseId)
      : undefined;
    const upcomingRow = upcomingBlock?.rows.find((candidate) => candidate.set.id === upcoming?.id);
    const units = unitsFor(currentBlock.exerciseId);
    body =
      exercise && !showsGuidedSummary ? (
        <GuidedExerciseView
          block={currentBlock}
          exercise={exercise}
          row={row}
          draft={controller.drafts[row.set.id]}
          values={valuesFor(row.set.id)}
          state={guidanceStateFor(currentBlock, { equipmentType: exercise.equipmentType, gym })}
          units={units}
          weightStep={weightInputStep(exercise.equipmentType, gym, units)}
          exerciseIndex={index}
          exerciseCount={blocks.length}
          notes={notesFor(currentBlock)}
          warmup={warmupFor(currentBlock)}
          busy={controller.busy}
          nextLabel={
            upcoming && upcomingRow && upcoming.id !== row.set.id
              ? t('common.joinDot', {
                  first: exerciseById.get(upcoming.exerciseId)?.name ?? '',
                  second:
                    upcomingRow.workingNumber == null
                      ? t('workoutSession.warmup.badge')
                      : t('trainingFlow.setLabel', {
                          number: formatInteger(upcomingRow.workingNumber),
                        }),
                })
              : undefined
          }
          onPreviousExercise={
            index > 0 ? () => onSelect(blocks[index - 1].logExerciseId) : undefined
          }
          onNextExercise={
            index < blocks.length - 1 ? () => onSelect(blocks[index + 1].logExerciseId) : undefined
          }
          onWhy={() => onAction(currentBlock.logExerciseId, 'guidance')}
          onRevert={() => void controller.revert(currentBlock.logExerciseId)}
          onAction={(kind) => action(currentBlock, kind)}
          invalidField={problem?.setId === row.set.id ? problem.field : null}
          onEdit={(draft) => editDraft(row.set.id, draft)}
          onDetails={() => setDetailsSetId(row.set.id)}
          onAddSet={() => onAddSet(currentBlock.logExerciseId)}
        />
      ) : null;
    pinnedAction = body ? (
      <GuidedCompleteButton
        setId={row.set.id}
        done={isPerformedWorkoutSet(row.set)}
        busy={controller.busy}
        onPress={() => complete(row.set.id)}
      />
    ) : null;
  } else {
    body = (
      <View className="gap-4">
        {blocks.map((block, index) => {
          const exercise = exerciseById.get(block.exerciseId);
          if (!exercise) {
            return null;
          }

          return (
            <View
              key={block.logExerciseId}
              onLayout={(event) =>
                cardPositions.current.set(block.logExerciseId, event.nativeEvent.layout.y)
              }
            >
              <InlineExerciseCard
                block={block}
                exercise={exercise}
                state={guidanceStateFor(block, { equipmentType: exercise.equipmentType, gym })}
                units={unitsFor(block.exerciseId)}
                isCurrent={isCurrentBlock(block)}
                currentSetId={next?.id}
                drafts={controller.drafts}
                valuesFor={valuesFor}
                notes={notesFor(block)}
                warmup={warmupFor(block)}
                busy={controller.busy}
                onWhy={() => onAction(block.logExerciseId, 'guidance')}
                onRevert={() => void controller.revert(block.logExerciseId)}
                onAction={(kind) => action(block, kind)}
                onEdit={editDraft}
                problem={problem}
                onComplete={complete}
                onSkip={skip}
                onDetails={setDetailsSetId}
                onAddSet={() => onAddSet(block.logExerciseId)}
                showHint={index === 0}
              />
            </View>
          );
        })}
      </View>
    );
  }

  const detailsSet = detailsSetId ? sets.find((set) => set.id === detailsSetId) : undefined;
  const detailsRow = detailsSet
    ? blocks
        .find((block) => block.logExerciseId === detailsSet.logExerciseId)
        ?.rows.find((row) => row.set.id === detailsSet.id)
    : undefined;

  const overlayFrameHeight = sessionFrameHeight > 0 ? sessionFrameHeight : viewHeight;
  const handleContainerLayout = (event: LayoutChangeEvent) => {
    const nextHeight = Math.round(event.nativeEvent.layout.height);
    setViewHeight((current) => (current === nextHeight ? current : nextHeight));
  };

  const handleBottomBarsLayout = (event: LayoutChangeEvent) => {
    const nextHeight = Math.round(event.nativeEvent.layout.height);
    setBottomBarsHeight((current) => (current === nextHeight ? current : nextHeight));
  };

  const voiceControl = onVoiceTranscript ? (
    <WorkoutVoiceControl
      compact={Boolean(pinnedAction) || allResolved}
      onTranscript={onVoiceTranscript}
      frameHeight={overlayFrameHeight}
      belowHeight={bottomBarsHeight}
      onListeningChange={setVoiceListening}
      disabled={controller.busy}
    />
  ) : null;

  let pinnedFooter: ReactNode = null;
  if (pinnedAction || allResolved) {
    pinnedFooter = (
      <SessionVoiceRow handedness={user?.handedness} voice={voiceControl}>
        {pinnedAction}
        {allResolved ? finish : null}
      </SessionVoiceRow>
    );
  } else if (voiceControl) {
    pinnedFooter = <SessionVoiceRow handedness={user?.handedness} voice={voiceControl} />;
  }

  return (
    <View
      className="flex-1"
      onLayout={handleContainerLayout}
      style={voiceListening ? { zIndex: 20, elevation: 20 } : undefined}
    >
      <KeyboardAwareScrollView
        ref={scroll}
        bottomOffset={16}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingBottom: 32,
          width: '100%',
          maxWidth: SESSION_MAX_WIDTH,
          alignSelf: 'center',
        }}
      >
        <View className="pt-3">
          <FirstSessionTip view={controller.view} />
        </View>
        <View
          onLayout={(event) => {
            insightsHeight.current = event.nativeEvent.layout.height;
          }}
          className="pt-3"
        >
          {controls}
          {controller.view === 'inline' ? children : null}
        </View>
        {body}
        {finishButton}
      </KeyboardAwareScrollView>
      {pinnedFooter ? (
        <View
          className="gap-2 bg-bg-primary px-4 pb-2 pt-2"
          style={voiceListening ? { zIndex: 20, elevation: 20 } : undefined}
        >
          {pinnedFooter}
        </View>
      ) : null}
      <View onLayout={handleBottomBarsLayout}>
        {workTimer.mode === 'closed' ? null : (
          <WorkTimerBar
            mode={workTimer.mode}
            seconds={workTimer.seconds}
            remaining={workTimer.remaining}
            onAdjust={workTimer.adjust}
            onStart={workTimer.start}
            onStop={workTimer.stop}
            onClose={workTimer.close}
          />
        )}
        <RestTimerBar
          restId={controller.restId}
          onOpenWorkTimer={workTimer.mode === 'closed' ? workTimer.open : undefined}
          remaining={controller.restSeconds}
          total={controller.restTotal}
          defaultRest={controller.defaultRest}
          expanded={timerExpanded}
          onToggleExpanded={() =>
            setTimerChoice({ restId: controller.restId, expanded: !timerExpanded })
          }
          onStart={() =>
            void controller.startRest(
              resolveRestSeconds(currentBlock?.focus.restTimeAfter, controller.defaultRest)
            )
          }
          onStop={() => void controller.stopRest()}
          onAdjust={(delta) => void controller.adjustRest(delta)}
        />
      </View>
      {detailsSet && detailsRow ? (
        <SetDetailsSheet
          key={detailsSet.id}
          initialSetNote={detailsSet.setNote ?? ''}
          onSaveNote={(note) => onSaveSetNote(detailsSet.id, note)}
          title={
            detailsRow.workingNumber == null
              ? t('workoutSession.warmup.badge')
              : t('trainingFlow.setLabel', { number: formatInteger(detailsRow.workingNumber) })
          }
          draft={valuesFor(detailsSet.id)}
          locale={locale}
          editable={detailsSet.completionStatus !== 'performed'}
          canSkip={detailsSet.completionStatus === 'planned'}
          busy={controller.busy}
          onChange={(draft) => editDraft(detailsSet.id, draft)}
          onSkip={() => {
            setDetailsSetId(null);
            skip(detailsSet.id);
          }}
          onRemove={
            isRemovableExtraSet(detailsSet, detailsRow.prescription)
              ? () => {
                  setDetailsSetId(null);
                  onRemoveSet(detailsSet.id);
                }
              : undefined
          }
          onClose={() => setDetailsSetId(null)}
        />
      ) : null}
    </View>
  );
}
