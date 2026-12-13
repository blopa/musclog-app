import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, type LayoutChangeEvent, Text, View } from 'react-native';

import { SessionSensorBar } from '@/components/devices/SessionSensorBar';
import { SessionSensorPanel } from '@/components/devices/SessionSensorPanel';
import { AreaLockGate } from '@/components/lock/AreaLockGate';
import { MasterLayout } from '@/components/MasterLayout';
import { AddExerciseToSessionModal } from '@/components/modals/AddExerciseToSessionModal';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import CreateWorkoutModal from '@/components/modals/CreateWorkoutModal';
import { EndWorkoutModal } from '@/components/modals/EndWorkoutModal';
import { ReplaceExerciseModal } from '@/components/modals/ReplaceExerciseModal';
import { WorkoutOptionsModal } from '@/components/modals/WorkoutOptionsModal';
import WorkoutSessionOverviewModal from '@/components/modals/WorkoutSessionOverviewModal';
import { WorkoutSettingsModal } from '@/components/modals/WorkoutSettingsModal';
import { Button } from '@/components/theme/Button';
import { ExerciseNotesSheet } from '@/components/workout/ExerciseNotesSheet';
import { PlateCalculatorSheet } from '@/components/workout/PlateCalculatorSheet';
import { RestAlertsPrompt } from '@/components/workout/RestAlertsPrompt';
import { ProgressionWhySheet } from '@/components/workout/session/ProgressionWhySheet';
import { useClockFormat } from '@/components/workout/session/RestTimerBar';
import { RetroSessionButton } from '@/components/workout/session/RetroSessionButton';
import {
  buildSessionBlocks,
  canRevertStartAdjustment,
  guidanceStateFor,
} from '@/components/workout/session/sessionModel';
import { SessionTopBar } from '@/components/workout/session/SessionTopBar';
import { liveWeightKg } from '@/components/workout/session/setDraft';
import { VoiceLogSetSheet } from '@/components/workout/session/VoiceLogSetSheet';
import { WorkoutSessionInsights } from '@/components/workout/WorkoutSessionInsights';
import {
  type TrainingViewAction,
  WorkoutTrainingView,
} from '@/components/workout/WorkoutTrainingView';
import { DEVICES_ROUTE } from '@/constants/devicesRoute';
import type { Units } from '@/constants/settings';
import { useSnackbar } from '@/context/SnackbarContext';
import { useVoiceCommands } from '@/context/VoiceCommandContext';
import { SettingsService } from '@/database/services/SettingsService';
import { useActiveGym } from '@/hooks/useActiveGym';
import { useActiveWorkout } from '@/hooks/useActiveWorkout';
import { useExerciseUserSettings } from '@/hooks/useExerciseUserSettings';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeepScreenAwake } from '@/hooks/useKeepScreenAwake';
import { useLocalModel } from '@/hooks/useLocalModel';
import { useSessionBleTracking } from '@/hooks/useSessionBleTracking';
import {
  type SessionExerciseTarget,
  useSessionExerciseActions,
} from '@/hooks/useSessionExerciseActions';
import { useSessionTotalTime } from '@/hooks/useSessionTotalTime';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import {
  type SessionDraft,
  useWorkoutSessionController,
} from '@/hooks/useWorkoutSessionController';
import { localRouterStore } from '@/services/localModels/modelStore';
import { refreshAllNotifications } from '@/services/notificationRefresh';
import { NotificationService } from '@/services/NotificationService';
import { hasWorkoutVoiceHead, routeWorkoutVoiceSentence } from '@/services/workoutVoiceRouter';
import { isBarLoadedEquipment } from '@/utils/gym';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';
import {
  activeWorkoutClock,
  type ActiveWorkoutUpdateSeconds,
  DEFAULT_NOTIFICATION_PREFERENCES,
} from '@/utils/notificationPolicy';
import { formatDuration } from '@/utils/workout';
import { isPerformedWorkoutSet, isResolvedWorkoutSet } from '@/utils/workoutSetCompletion';
import { getFirstUnloggedInEffectiveOrder } from '@/utils/workoutSupersetOrder';
import {
  buildVoiceLogSetDraft,
  findNextUnresolvedRow,
  mergeVoiceSessionNote,
  planNextExercise,
  planRestTimerAction,
} from '@/utils/workoutVoice/sessionAction';
import { resolveWorkoutVoiceCommand } from '@/utils/workoutVoice/spokenWorkout';
import {
  WORKOUT_SESSION_EXCLUDED_TOOLS,
  type WorkoutVoiceAction,
} from '@/utils/workoutVoice/types';

type SessionPanel =
  | 'add'
  | 'swap'
  | 'notes'
  | 'more'
  | 'settings'
  | 'end'
  | 'overview'
  | 'guidance'
  | 'editor'
  | 'plates'
  | 'sensor'
  | 'voiceLogSet'
  | 'voiceSkipSet'
  | 'voiceNextExercise'
  | null;

type VoiceLogSetState = {
  setId: string;
  exerciseName: string;
  setLabel: string;
  units: Units;
  draft: SessionDraft;
  manual: boolean;
};

type VoiceSkipSetState = {
  setId: string;
  exerciseName: string;
  setLabel: string;
};

type VoiceNextExerciseState = {
  nextLogExerciseId: string;
  exerciseName: string;
  nextExerciseName: string;
  unresolvedCount: number;
};

export default function WorkoutSessionScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const { showSnackbar } = useSnackbar();
  const params = useLocalSearchParams<{
    workoutLogId?: string;
    exerciseId?: string;
    logExerciseId?: string;
    showFeedback?: string;
  }>();
  useKeepScreenAwake('workout-session');
  const session = useActiveWorkout(params.workoutLogId);
  const { workoutLog, sets, exercises, logExercises, refresh, setCurrentLogExercise } = session;
  const {
    autoStartRestTimer,
    defaultRestSeconds,
    bleGenerateChartPayload,
    sensorAutoConnect,
    isLoading: isSettingsLoading,
  } = useSettings();
  const { gym } = useActiveGym();
  const { unitsFor, get } = useExerciseUserSettings();
  const { locale, formatInteger } = useFormatAppNumber();
  const clock = useClockFormat();
  const voiceCommands = useVoiceCommands();
  const voiceRouter = useLocalModel(localRouterStore);
  const workoutVoiceAvailable = voiceRouter.state.kind === 'ready' && hasWorkoutVoiceHead();
  const [selectedLogExerciseId, setSelectedLogExerciseId] = useState<string | undefined>(
    params.logExerciseId
  );
  const [actionLogExerciseId, setActionLogExerciseId] = useState<string | undefined>();
  const [sessionFrameHeight, setSessionFrameHeight] = useState(0);
  const [voiceSessionNote, setVoiceSessionNote] = useState<string | null>(null);
  const [voiceLogSetState, setVoiceLogSetState] = useState<VoiceLogSetState | null>(null);
  const [voiceSkipSetState, setVoiceSkipSetState] = useState<VoiceSkipSetState | null>(null);
  const [voiceNextExerciseState, setVoiceNextExerciseState] =
    useState<VoiceNextExerciseState | null>(null);
  const voiceRunRef = useRef(0);
  useEffect(
    () => () => {
      voiceRunRef.current += 1;
    },
    []
  );
  const initialSelectionApplied = useRef(false);
  useEffect(() => {
    if (initialSelectionApplied.current || !sets.length) {
      return;
    }

    initialSelectionApplied.current = true;
    const id =
      params.logExerciseId ??
      sets.find((set) => set.exerciseId === params.exerciseId)?.logExerciseId;
    // eslint-disable-next-line react-you-might-not-need-an-effect/no-derived-state -- applies the first selection once when the sets load; guarded by initialSelectionApplied
    setSelectedLogExerciseId(id);
    setCurrentLogExercise(id ?? null);
  }, [sets, params.exerciseId, params.logExerciseId, setCurrentLogExercise]);
  const [panel, setPanel] = useState<SessionPanel>(null);
  const [finishing, setFinishing] = useState(false);
  const finishingRef = useRef(false);
  const [actionSaving, setActionSaving] = useState(false);
  const controller = useWorkoutSessionController(workoutLog?.id, sets, {
    autoRest: autoStartRestTimer,
    defaultRest: defaultRestSeconds,
    refresh,
  });
  const saveError = controller.error;
  useEffect(() => {
    if (saveError != null) {
      showSnackbar('error', t('trainingFlow.saveError'));
    }
  }, [saveError, showSnackbar, t]);
  const time = useSessionTotalTime({ startTime: workoutLog?.startedAt });
  const duration = formatDuration(time.hours, time.minutes, time.seconds);

  const actionSet =
    sets.find(
      (set) => set.logExerciseId === actionLogExerciseId && set.completionStatus === 'planned'
    ) ?? sets.find((set) => set.logExerciseId === actionLogExerciseId);
  const actionExerciseModel = exercises.find((exercise) => exercise.id === actionSet?.exerciseId);
  const current = session.currentSetData;
  let target: SessionExerciseTarget | null = null;
  if (actionSet && actionExerciseModel) {
    target = { set: actionSet, exercise: actionExerciseModel };
  } else if (current) {
    target = { set: current.set, exercise: current.exercise };
  }

  const actions = useSessionExerciseActions({
    target,
    gym,
    exerciseNote: get(target?.exercise.id).note,
    refresh,
    setIsSaving: setActionSaving,
  });
  const ble = useSessionBleTracking({
    workoutLogId: workoutLog?.id,
    workoutLog,
    currentSetData: session.currentSetData,
    reps:
      Number(
        controller.drafts[session.currentSetData?.set.id ?? '']?.reps ??
          session.currentSetData?.set.reps ??
          0
      ) || 0,
    bleGenerateChartPayload,
    autoConnect: sensorAutoConnect,
    isSettingsLoading,
  });

  const [updateSeconds, setUpdateSeconds] = useState<ActiveWorkoutUpdateSeconds>(
    DEFAULT_NOTIFICATION_PREFERENCES.activeWorkoutUpdateSeconds
  );
  useEffect(() => {
    void SettingsService.getNotificationPreferences()
      .then((prefs) => setUpdateSeconds(prefs.activeWorkoutUpdateSeconds))
      .catch(() => undefined);
  }, []);
  const notificationDuration = activeWorkoutClock(
    time.hours,
    time.minutes,
    time.seconds,
    updateSeconds
  );
  useEffect(() => {
    if (workoutLog && !workoutLog.completedAt) {
      inBackground(
        NotificationService.updateActiveWorkoutNotification(
          workoutLog.workoutName || t('freeTraining.title'),
          notificationDuration,
          session.currentSetData?.exercise.name,
          workoutLog.id
        ),
        'WorkoutSessionScreen.updateActiveWorkoutNotification'
      );
    }
  }, [workoutLog, notificationDuration, session.currentSetData?.exercise.name, t]);

  const resolvedSetCount = sets.filter(isResolvedWorkoutSet).length;
  const unfinishedName = workoutLog?.workoutName || t('freeTraining.title');
  const unfinishedLogId = workoutLog?.id;
  const unfinishedDone = Boolean(workoutLog?.completedAt);
  useEffect(() => {
    if (unfinishedLogId && !unfinishedDone && resolvedSetCount > 0) {
      void NotificationService.scheduleUnfinishedWorkoutReminder(unfinishedName);
    }
  }, [unfinishedLogId, unfinishedDone, resolvedSetCount, unfinishedName]);
  useEffect(() => {
    if (workoutLog?.id && !workoutLog.completedAt) {
      inBackground(
        NotificationService.scheduleWorkoutDurationWarning(workoutLog.startedAt),
        'WorkoutSessionScreen.scheduleWorkoutDurationWarning'
      );
    }

    return () => {
      inBackground(
        NotificationService.dismissActiveWorkoutNotification(),
        'WorkoutSessionScreen.dismissActiveWorkoutNotification'
      );
      inBackground(
        NotificationService.cancelWorkoutDurationWarning(),
        'WorkoutSessionScreen.cancelWorkoutDurationWarning'
      );
    };
  }, [workoutLog?.id, workoutLog?.completedAt, workoutLog?.startedAt]);
  useEffect(() => {
    if (!workoutLog?.completedAt) {
      return;
    }

    void NotificationService.cancelUnfinishedWorkoutReminder();
    inBackground(refreshAllNotifications(), 'workout-session.refreshNotifications');
    router.replace(
      `/app/workout/workout-summary?workoutLogId=${workoutLog.id}${params.showFeedback === '1' ? '&showSessionFeedback=1' : ''}`
    );
  }, [workoutLog?.completedAt, workoutLog?.id, params.showFeedback, router]);

  const close = () => {
    setPanel(null);
    setVoiceSessionNote(null);
    setVoiceLogSetState(null);
    setVoiceSkipSetState(null);
    setVoiceNextExerciseState(null);
  };

  const finish = async () => {
    if (finishingRef.current) {
      return;
    }

    finishingRef.current = true;
    setFinishing(true);
    try {
      try {
        await ble.finishSetRecording();
      } catch (error) {
        handleError(error, 'workout-session.finishSensor', { showSnackbar: false });
      }

      if (!(await controller.finish())) {
        finishingRef.current = false;
        setFinishing(false);
      }

      setPanel(null);
    } catch (error) {
      finishingRef.current = false;
      setFinishing(false);
      throw error;
    }
  };

  const selectExercise = (id: string | undefined) => {
    setSelectedLogExerciseId(id);
    setCurrentLogExercise(id ?? null);
  };

  const onAction = (logExerciseId: string, action: TrainingViewAction) => {
    setActionLogExerciseId(logExerciseId);
    if (controller.view === 'guided') {
      selectExercise(logExerciseId);
    }

    setPanel(action === 'warmup' ? null : action);
  };

  const onAddSet = async (logExerciseId: string) => {
    if ((await actions.addSet(logExerciseId)) && controller.view === 'guided') {
      selectExercise(logExerciseId);
    }
  };

  const formatSetLabel = (workingNumber: number | null) =>
    workingNumber == null
      ? t('workoutSession.warmup.badge')
      : t('trainingFlow.setLabel', { number: formatInteger(workingNumber) });

  const executeWorkoutVoiceAction = (action: WorkoutVoiceAction) => {
    const blocks = buildSessionBlocks(sets);
    const nextUnlogged = getFirstUnloggedInEffectiveOrder(sets);
    const currentBlock =
      blocks.find((block) => block.logExerciseId === selectedLogExerciseId) ??
      blocks.find((block) => block.logExerciseId === nextUnlogged?.logExerciseId) ??
      blocks[0];
    const currentExercise = currentBlock
      ? exercises.find((exercise) => exercise.id === currentBlock.exerciseId)
      : undefined;

    switch (action.kind) {
      case 'logSet': {
        const row = findNextUnresolvedRow(currentBlock);
        if (!row || !currentExercise) {
          showSnackbar('error', t('voiceInput.workout.noUnresolvedSet'));

          return;
        }

        const { units, draft } = buildVoiceLogSetDraft({
          set: row.set,
          existingDraft: controller.drafts[row.set.id],
          slots: action.slots,
          exerciseUnits: unitsFor(currentExercise.id),
          locale,
        });
        setVoiceLogSetState({
          setId: row.set.id,
          exerciseName: currentExercise.name,
          setLabel: formatSetLabel(row.workingNumber),
          units,
          draft,
          manual:
            action.slots.weight !== null ||
            action.slots.reps !== null ||
            controller.drafts[row.set.id]?.weight !== undefined ||
            controller.drafts[row.set.id]?.reps !== undefined,
        });
        setPanel('voiceLogSet');

        return;
      }

      case 'skipSet': {
        const row = findNextUnresolvedRow(currentBlock);
        if (!row || !currentExercise) {
          showSnackbar('error', t('voiceInput.workout.noUnresolvedSet'));

          return;
        }

        setVoiceSkipSetState({
          setId: row.set.id,
          exerciseName: currentExercise.name,
          setLabel: formatSetLabel(row.workingNumber),
        });
        setPanel('voiceSkipSet');

        return;
      }

      case 'nextExercise': {
        const plan = planNextExercise(blocks, currentBlock);
        if (plan.kind === 'alreadyLast') {
          showSnackbar('error', t('voiceInput.workout.lastExercise'));

          return;
        }

        const nextExerciseName =
          exercises.find((exercise) => exercise.id === plan.nextBlock.exerciseId)?.name ?? '';
        if (plan.unresolvedCount === 0) {
          selectExercise(plan.nextBlock.logExerciseId);
          showSnackbar(
            'success',
            t('voiceInput.workout.nextExercise.moved', { exercise: nextExerciseName })
          );

          return;
        }

        setVoiceNextExerciseState({
          nextLogExerciseId: plan.nextBlock.logExerciseId,
          exerciseName: currentExercise?.name ?? '',
          nextExerciseName,
          unresolvedCount: plan.unresolvedCount,
        });
        setPanel('voiceNextExercise');

        return;
      }

      case 'restTimer': {
        const plan = planRestTimerAction(action.command, {
          resting: controller.restSeconds > 0,
          restSeconds: controller.restSeconds,
          setRestSeconds: currentBlock?.focus.restTimeAfter,
          defaultRest: controller.defaultRest,
        });
        if (plan.kind === 'noActiveRest') {
          showSnackbar('error', t('voiceInput.workout.noActiveRest'));

          return;
        }

        if (plan.kind === 'skip') {
          void controller.stopRest();
          showSnackbar('success', t('voiceInput.workout.restSkipped'));

          return;
        }

        if (plan.kind === 'start') {
          void controller.startRest(plan.seconds);
          showSnackbar(
            'success',
            t('voiceInput.workout.restStarted', { duration: clock(plan.seconds) })
          );

          return;
        }

        void controller.adjustRest(plan.deltaSeconds);
        showSnackbar(
          'success',
          t('voiceInput.workout.restAdjusted', { duration: clock(plan.nextSeconds) })
        );

        return;
      }

      case 'sessionNote': {
        if (!currentBlock || !currentExercise) {
          showSnackbar('error', t('voiceInput.workout.couldNotParse'));

          return;
        }

        setActionLogExerciseId(currentBlock.logExerciseId);
        setVoiceSessionNote(mergeVoiceSessionNote(currentBlock.focus.notes, action.text));
        setPanel('notes');

        return;
      }
    }
  };

  const handleVoiceTranscript = (transcript: string): boolean | Promise<boolean> => {
    const runId = ++voiceRunRef.current;

    return (async () => {
      const routing = await routeWorkoutVoiceSentence(transcript);
      if (voiceRunRef.current !== runId) {
        return true;
      }

      if (routing.kind === 'workout') {
        const resolution = resolveWorkoutVoiceCommand(routing.label, transcript);
        if (!resolution.ok) {
          showSnackbar('error', t('voiceInput.workout.couldNotParse'));

          return true;
        }

        executeWorkoutVoiceAction(resolution.action);

        return true;
      }

      if (!voiceCommands.ready) {
        return false;
      }

      voiceCommands.submit(transcript, {
        excludeTools: WORKOUT_SESSION_EXCLUDED_TOOLS,
        embedding: routing.embedding,
      });

      return true;
    })();
  };

  const handleSessionFrameLayout = (event: LayoutChangeEvent) => {
    const height = Math.round(event.nativeEvent.layout.height);
    setSessionFrameHeight((currentHeight) => (currentHeight === height ? currentHeight : height));
  };

  const viewController = {
    ...controller,
    busy: controller.busy || actionSaving || finishing,
    skip: async (id: string) => {
      const skipped = await controller.skip(id);
      if (skipped) {
        selectExercise(undefined);
      }

      return skipped;
    },
    complete: async (
      id: string,
      values: Parameters<typeof controller.complete>[1],
      completeOptions?: Parameters<typeof controller.complete>[2]
    ) => {
      const existing = sets.find((set) => set.id === id);
      const reopening = !!existing && isPerformedWorkoutSet(existing);
      if (!reopening) {
        await ble.finishSetRecording(id, values.reps);
      }

      const completed = await controller.complete(id, values, completeOptions);
      if (completed) {
        if (!reopening) {
          ble.attachRecordingToSet(id, values.reps);
        }

        selectExercise(undefined);
      }

      return completed;
    },
  };

  let modal = null;
  if (workoutLog) {
    if (panel === 'add') {
      modal = (
        <AddExerciseToSessionModal
          visible
          onClose={close}
          workoutLogId={workoutLog.id}
          onAdded={() => {
            inBackground(refresh(), 'WorkoutSessionScreen.refresh');
            close();
          }}
        />
      );
    } else if (panel === 'swap') {
      modal = (
        <ReplaceExerciseModal
          visible
          onClose={close}
          currentExerciseId={target?.exercise.id}
          onReplace={async (exercise, outcome) => {
            const swappedLogExerciseId = target?.set.logExerciseId;
            if (!(await actions.replaceExercise(exercise, outcome))) {
              return;
            }

            if (swappedLogExerciseId) {
              controller.clearValueDrafts(swappedLogExerciseId);
            }

            selectExercise(undefined);
            close();
          }}
        />
      );
    } else if (panel === 'notes' && target) {
      modal = (
        <ExerciseNotesSheet
          key={`${target.set.logExerciseId}:${voiceSessionNote ?? ''}`}
          visible
          onClose={close}
          exerciseName={target.exercise.name}
          initialSessionNote={voiceSessionNote ?? target.set.notes ?? ''}
          initialExerciseNote={get(target.exercise.id).note ?? ''}
          canSaveToTemplate={
            !!logExercises.find((row) => row.id === target.set.logExerciseId)?.templateExerciseId
          }
          onSave={actions.saveNotes}
        />
      );
    } else if (panel === 'voiceLogSet' && voiceLogSetState) {
      modal = (
        <VoiceLogSetSheet
          key={voiceLogSetState.setId}
          visible
          exerciseName={voiceLogSetState.exerciseName}
          setLabel={voiceLogSetState.setLabel}
          units={voiceLogSetState.units}
          initialDraft={voiceLogSetState.draft}
          locale={locale}
          busy={viewController.busy}
          manual={voiceLogSetState.manual}
          onSave={(values) => viewController.complete(voiceLogSetState.setId, values)}
          onClose={close}
        />
      );
    } else if (panel === 'voiceSkipSet' && voiceSkipSetState) {
      modal = (
        <ConfirmationModal
          visible
          onClose={close}
          onConfirm={async () => {
            await viewController.skip(voiceSkipSetState.setId);
          }}
          title={t('voiceInput.workout.skipSet.title')}
          message={t('voiceInput.workout.skipSet.message', {
            set: voiceSkipSetState.setLabel,
            exercise: voiceSkipSetState.exerciseName,
          })}
          confirmLabel={t('voiceInput.workout.skipSet.confirm')}
        />
      );
    } else if (panel === 'voiceNextExercise' && voiceNextExerciseState) {
      modal = (
        <ConfirmationModal
          visible
          onClose={close}
          onConfirm={() => {
            selectExercise(voiceNextExerciseState.nextLogExerciseId);
          }}
          title={t('voiceInput.workout.nextExercise.title')}
          message={t('voiceInput.workout.nextExercise.message', {
            count: voiceNextExerciseState.unresolvedCount,
            exercise: voiceNextExerciseState.exerciseName,
            nextExercise: voiceNextExerciseState.nextExerciseName,
          })}
          confirmLabel={t('voiceInput.workout.nextExercise.confirm')}
        />
      );
    } else if (panel === 'settings') {
      modal = <WorkoutSettingsModal visible onClose={close} />;
    } else if (panel === 'sensor' && ble.device) {
      modal = (
        <SessionSensorPanel
          device={ble.device}
          onClose={close}
          onManage={() => {
            close();
            router.push(DEVICES_ROUTE);
          }}
        />
      );
    } else if (panel === 'editor' && workoutLog.templateId) {
      modal = <CreateWorkoutModal visible onClose={close} templateId={workoutLog.templateId} />;
    } else if (panel === 'more') {
      modal = (
        <WorkoutOptionsModal
          visible
          onClose={close}
          onPreviewWorkout={() => setPanel('overview')}
          onWorkoutSettings={() => setPanel('settings')}
          onEndWorkout={() => setPanel('end')}
          onAddExercise={() => setPanel('add')}
        />
      );
    } else if (panel === 'overview') {
      modal = (
        <WorkoutSessionOverviewModal
          visible
          onClose={close}
          workoutLogId={workoutLog.id}
          onSelectExercise={(id) => {
            selectExercise(id);
            close();
          }}
        />
      );
    } else if (panel === 'end') {
      modal = (
        <EndWorkoutModal
          visible
          onClose={close}
          onFinishAndSave={finish}
          onFinishAndDiscard={async () => {
            if (await controller.discard()) {
              router.replace('/app/workout/workouts');
            }
          }}
        />
      );
    } else if (panel === 'plates' && target) {
      modal = (
        <PlateCalculatorSheet
          visible
          onClose={close}
          targetKg={liveWeightKg(
            target.set,
            controller.drafts[target.set.id],
            unitsFor(target.exercise.id),
            locale
          )}
          gym={gym}
          units={unitsFor(target.exercise.id)}
        />
      );
    } else if (panel === 'guidance' && target) {
      const block = buildSessionBlocks(sets).find(
        (candidate) => candidate.logExerciseId === target.set.logExerciseId
      );
      if (block) {
        const row = block.rows.find((candidate) => candidate.set.id === block.focus.id);
        modal = (
          <ProgressionWhySheet
            exerciseName={target.exercise.name ?? ''}
            state={guidanceStateFor(block, {
              equipmentType: target.exercise.equipmentType,
              gym,
            })}
            rule={block.rule}
            progressionJson={block.focus.progressionJson}
            adjustment={block.focus.adjustment}
            prescription={row?.prescription ?? null}
            units={unitsFor(target.exercise.id)}
            isBarLoaded={isBarLoadedEquipment(target.exercise.equipmentType)}
            canEditPlan={!!workoutLog.templateId}
            onClose={close}
            canRevert={canRevertStartAdjustment(block)}
            onRevert={() => {
              close();
              void controller.revert(block.logExerciseId);
            }}
            onPlates={() => setPanel('plates')}
            onEditGym={() => setPanel('settings')}
            onEditPlan={() => setPanel('editor')}
            onEditTarget={() => {
              selectExercise(target.set.logExerciseId);
              close();
            }}
          />
        );
      }
    }
  }

  const done = sets.filter(isResolvedWorkoutSet).length;
  let content;
  if (session.isLoading) {
    content = (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator color={theme.colors.accent.primary} />
      </View>
    );
  } else if (session.error || !workoutLog) {
    content = (
      <View className="gap-4 p-6">
        <Text className="text-text-primary">{t('workoutSession.notFoundDescription')}</Text>
        <Button label={t('common.tryAgain')} onPress={session.retry} />
      </View>
    );
  } else if (!sets.length) {
    content = (
      <View className="gap-4 p-6">
        <Text className="text-text-secondary">{t('createWorkout.noExercisesPlaceholder')}</Text>
        <Button label={t('freeTraining.addExercise.title')} onPress={() => setPanel('add')} />
        <RetroSessionButton
          label={t('trainingFlow.finish')}
          tone="lilac"
          stickerTone="primary"
          size="md"
          width="auto"
          onPress={() => setPanel('end')}
        />
      </View>
    );
  } else {
    content = (
      <WorkoutTrainingView
        sets={sets}
        exercises={exercises}
        controller={viewController}
        selectedLogExerciseId={selectedLogExerciseId}
        onSelect={selectExercise}
        onAction={onAction}
        onWarmups={actions.warmups}
        onAddSet={onAddSet}
        onRemoveSet={actions.removeSet}
        onSaveSetNote={actions.saveSetNote}
        onAddExercise={() => setPanel('add')}
        onFinish={() => setPanel('end')}
        onVoiceTranscript={workoutVoiceAvailable ? handleVoiceTranscript : undefined}
        sessionFrameHeight={sessionFrameHeight}
        controls={
          ble.device ? (
            <SessionSensorBar
              device={ble.device}
              status={ble.status}
              isRecording={ble.isRecording}
              recordingStartedAt={ble.recordingStartedAt}
              canRecord={!!session.currentSetData}
              onRecord={ble.startRecording}
              onStop={() => void ble.stopRecording()}
              onOpenPanel={() => setPanel('sensor')}
            />
          ) : null
        }
      >
        <WorkoutSessionInsights logId={workoutLog.id} startedAt={workoutLog.startedAt} />
      </WorkoutTrainingView>
    );
  }

  return (
    <MasterLayout showNavigationMenu={false}>
      <AreaLockGate area="workout">
        <View className="flex-1" onLayout={handleSessionFrameLayout}>
          <SessionTopBar
            title={workoutLog?.workoutName || t('freeTraining.title')}
            duration={duration}
            done={done}
            total={sets.length}
            view={controller.view}
            onViewChange={(value) => void controller.changeView(value)}
            onPause={() => router.push('/app/workout/workouts')}
            onMore={() => setPanel('more')}
          />
          {content}
        </View>
        {modal}
        <RestAlertsPrompt hasCompletedSet={done > 0} />
      </AreaLockGate>
    </MasterLayout>
  );
}
