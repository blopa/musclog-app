import { Button } from 'platework/src/components/Button';
import { TextButton } from 'platework/src/components/TextButton';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { FullScreenModal } from '@/components/modals/FullScreenModal';
import {
  ImportFailedView,
  ImportSavingView,
  ImportSummaryView,
} from '@/components/workoutImport/ImportOutcomeViews';
import { ImportPickStep } from '@/components/workoutImport/ImportPickStep';
import { ImportReviewStep } from '@/components/workoutImport/ImportReviewStep';
import { ImportUnitStep } from '@/components/workoutImport/ImportUnitStep';
import { type ImportBatch, WorkoutImportService } from '@/database/services/WorkoutImportService';
import { useKeepScreenAwake } from '@/hooks/useKeepScreenAwake';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import { useWorkoutFileImport } from '@/hooks/useWorkoutFileImport';
import { handleError } from '@/utils/handleError';
import {
  canSaveImport,
  type ExerciseChoice,
  firstWeightedSet,
  unresolvedNames,
} from '@/utils/workoutImport/importFlow';

import ExercisesModal, { type ExerciseData } from './ExercisesModal';
import { ImportWorkoutsModal } from './ImportWorkoutsModal';

type WorkoutImportModalProps = {
  visible: boolean;
  onClose: () => void;
};

type Panel =
  | { kind: 'none' }
  | { kind: 'paste' }
  | { kind: 'exercise'; name: string }
  | { kind: 'undo'; batchId: string };

export function WorkoutImportModal({ visible, onClose }: WorkoutImportModalProps) {
  const { t } = useTranslation();
  const { units, isAiConfigured } = useSettings();
  const flow = useWorkoutFileImport();
  const { state } = flow;
  const pasted = state.source === 'pasted';
  const [panel, setPanel] = useSubModalState<Panel>(visible, { kind: 'none' });
  const [batches, setBatches] = useState<ImportBatch[]>([]);

  useKeepScreenAwake('workout-import', visible && state.step === 'saving');

  const loadBatches = useCallback(() => {
    return WorkoutImportService.listBatches().then(
      (list) => setBatches(list),
      (error: unknown) => handleError(error, 'WorkoutImportModal.loadBatches')
    );
  }, []);

  useEffect(() => {
    if (!visible) {
      return undefined;
    }

    let cancelled = false;
    WorkoutImportService.listBatches().then(
      (list) => {
        if (!cancelled) {
          setBatches(list);
        }
      },
      (error: unknown) => handleError(error, 'WorkoutImportModal.loadBatches')
    );
    return () => {
      cancelled = true;
    };
  }, [visible]);

  const handleClose = useCallback(() => {
    if (state.step === 'saving') {
      return;
    }

    flow.cancel();
    setPanel({ kind: 'none' });
    onClose();
  }, [flow, onClose, setPanel, state.step]);

  const handleSave = useCallback(async () => {
    await flow.save();
    void loadBatches();
  }, [flow, loadBatches]);

  const handleUndo = useCallback(
    async (batchId: string) => {
      try {
        await WorkoutImportService.undoBatch(batchId);
      } catch (error) {
        handleError(error, 'WorkoutImportModal.undo');
      }

      setPanel({ kind: 'none' });
      flow.cancel();
      void loadBatches();
    },
    [flow, loadBatches, setPanel]
  );

  const handleExercisePicked = useCallback(
    (name: string, exercise: ExerciseData) => {
      const choice: ExerciseChoice = {
        kind: 'existing',
        exerciseId: exercise.id,
        exerciseName: exercise.name,
        rememberAlias: true,
      };
      flow.choose(name, choice);
      setPanel({ kind: 'none' });
    },
    [flow, setPanel]
  );

  const renderPanel = () => {
    if (panel.kind === 'paste') {
      return (
        <ImportWorkoutsModal
          visible
          onClose={() => setPanel({ kind: 'none' })}
          onParsed={(workouts) => {
            setPanel({ kind: 'none' });
            void flow.importPasted(workouts);
          }}
        />
      );
    }

    if (panel.kind === 'exercise') {
      const { name } = panel;
      return (
        <ExercisesModal
          visible
          onClose={() => setPanel({ kind: 'none' })}
          onSelectExercise={(exercise) => handleExercisePicked(name, exercise)}
        />
      );
    }

    if (panel.kind === 'undo') {
      const { batchId } = panel;
      return (
        <ConfirmationModal
          visible
          onClose={() => setPanel({ kind: 'none' })}
          onConfirm={() => handleUndo(batchId)}
          title={t('workoutImport.pick.undoTitle')}
          message={t('workoutImport.pick.undoMessage')}
          confirmLabel={t('workoutImport.pick.undoConfirm')}
          variant="destructive"
        />
      );
    }

    return null;
  };

  const renderBody = () => {
    switch (state.step) {
      case 'pick':
        return (
          <ImportPickStep
            batches={batches}
            onUndo={(batch) => setPanel({ kind: 'undo', batchId: batch.batchId })}
          />
        );
      case 'failed':
        return state.failure ? <ImportFailedView failure={state.failure} pasted={pasted} /> : null;
      case 'unit':
        return (
          <ImportUnitStep
            unit={state.assumedWeightUnit}
            onUnitChange={(unit) => void flow.setAssumedUnit(unit)}
            firstSet={firstWeightedSet(state.newSessions)}
            units={units}
          />
        );
      case 'review':
        return (
          <ImportReviewStep
            matches={state.matches}
            loading={state.matchesLoading}
            choices={state.choices}
            newCount={state.newSessions.length}
            alreadyHereCount={state.alreadyHereCount}
            skipped={state.skipped}
            pasted={pasted}
            onChoose={(name) => setPanel({ kind: 'exercise', name })}
            onCreate={(name) => flow.choose(name, { kind: 'create' })}
            onSkip={(name) => flow.choose(name, { kind: 'skip' })}
            onClear={(name) => flow.clearChoice(name)}
            onRememberChange={(name, value) => flow.setRememberAlias(name, value)}
          />
        );
      case 'saving':
        return state.progress ? (
          <ImportSavingView done={state.progress.done} total={state.progress.total} />
        ) : null;
      case 'summary':
        return state.summary ? (
          <ImportSummaryView summary={state.summary} skipped={state.skipped} pasted={pasted} />
        ) : null;
      default:
        return null;
    }
  };

  const renderFooter = () => {
    if (state.step === 'pick') {
      return (
        <View className="gap-1">
          <Button
            label={t('workoutImport.pick.chooseFile')}
            onPress={() => void flow.pickFile()}
            width="full"
          />
          {isAiConfigured ? (
            <TextButton
              label={t('workoutImport.pick.pasteInstead')}
              align="center"
              onPress={() => setPanel({ kind: 'paste' })}
            />
          ) : null}
        </View>
      );
    }

    if (state.step === 'unit') {
      return (
        <Button label={t('workoutImport.unit.continue')} onPress={flow.confirmUnit} width="full" />
      );
    }

    if (state.step === 'review') {
      const unresolved = unresolvedNames(state).length;
      return (
        <View className="gap-2">
          {state.saveFailed ? <ImportSaveFailedNotice /> : null}
          <Button
            label={
              unresolved > 0 && !state.matchesLoading
                ? t('workoutImport.review.unresolved', { count: unresolved })
                : t('workoutImport.review.importSessions', { count: state.newSessions.length })
            }
            onPress={() => void handleSave()}
            disabled={!canSaveImport(state)}
            width="full"
          />
        </View>
      );
    }

    if (state.step === 'failed' && pasted) {
      return (
        <Button
          label={t('workoutImport.failure.pasted.retry')}
          onPress={() => setPanel({ kind: 'paste' })}
          width="full"
        />
      );
    }

    if (state.step === 'failed') {
      return (
        <Button
          label={t('workoutImport.failure.retry')}
          onPress={() => void flow.pickFile()}
          width="full"
        />
      );
    }

    if (state.step === 'summary' && state.summary) {
      const { batchId } = state.summary;
      return (
        <View className="gap-1">
          <Button label={t('workoutImport.summary.done')} onPress={handleClose} width="full" />
          <TextButton
            label={t('workoutImport.summary.undoThis')}
            tone="danger"
            align="center"
            onPress={() => setPanel({ kind: 'undo', batchId })}
          />
        </View>
      );
    }

    return null;
  };

  return (
    <FullScreenModal
      visible={visible}
      onClose={handleClose}
      title={t('workoutImport.title')}
      footer={renderFooter()}
      scrollable={state.step === 'review' ? false : true}
    >
      {renderBody()}
      {renderPanel()}
    </FullScreenModal>
  );
}

function ImportSaveFailedNotice() {
  const { t } = useTranslation();
  return (
    <Text className="text-sm text-status-warning">{t('workoutImport.review.saveFailed')}</Text>
  );
}
