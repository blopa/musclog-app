import { Paperclip } from 'lucide-react-native';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { PasteJsonSheet } from '@/components/aiOnboarding/PasteJsonSheet';
import { ExternalAssistantHandoff } from '@/components/externalAssistant/ExternalAssistantHandoff';
import { ShareImportPanel } from '@/components/optical/ShareImportPanel';
import {
  type ChosenExercise,
  UnmatchedExercisesStep,
} from '@/components/planReview/UnmatchedExercisesStep';
import { Button } from '@/components/theme/Button';
import { TextButton } from '@/components/theme/TextButton';
import { WorkoutPlanDraftReview } from '@/components/workout/WorkoutPlanDraftReview';
import { useSnackbar } from '@/context/SnackbarContext';
import { getAllLocaleExerciseNamesBySlug } from '@/data/exerciseCatalogue';
import { ExerciseService } from '@/database/services/ExerciseService';
import { importShareEnvelope } from '@/database/share/importShareEnvelope';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import {
  EMPTY_IMPORT_ERROR_KEY,
  type ExternalHandoffCopy,
  SHARED_HANDOFF_COPY,
  useExternalAssistantImport,
} from '@/hooks/useExternalAssistantImport';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import type { IncomingOpenLink } from '@/hooks/useOpenLinkHandler';
import { useShareEdit } from '@/hooks/useShareEdit';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { type PlanParseError, type WorkoutPlanDraft } from '@/utils/aiWorkoutPlan/contract';
import { buildWorkoutPlanInstructions } from '@/utils/aiWorkoutPlan/instructions';
import { parseWorkoutPlanText } from '@/utils/aiWorkoutPlan/parse';
import {
  type OwnExercise,
  readableExerciseName,
  type ResolvedPlan,
  resolvePlanExercises,
} from '@/utils/aiWorkoutPlan/resolveExercises';
import { planToRawTemplate } from '@/utils/aiWorkoutPlan/toTemplate';
import { exerciseSlugFromId } from '@/utils/exerciseImage';
import { handleError } from '@/utils/handleError';
import {
  MAX_WORKOUT_SHARE_FILE_BYTES,
  parseWorkoutShareFile,
} from '@/utils/share/parseWorkoutShareFile';
import { MusclogShareError, type WorkoutShareEnvelope } from '@/utils/share/shareEnvelope';
import {
  type PreparedWorkoutPlan,
  preparePlanFromJsonTemplate,
  saveWorkoutPlan,
} from '@/utils/workoutAI';

import { AssistantFilesSheet } from './AssistantFilesSheet';
import { DiscardChangesModal } from './DiscardChangesModal';
import { FullScreenModal } from './FullScreenModal';
import { resolveShareImportPanel } from './shareImportPanels';
import { shareSavedSentence } from './shareSavedSentence';

const IMPORT_ERROR_KEYS: Record<PlanParseError, string> = {
  empty: EMPTY_IMPORT_ERROR_KEY,
  tooLarge: 'workouts.externalPlan.errors.tooLarge',
  notJson: 'workouts.externalPlan.errors.notJson',
  notAnObject: 'workouts.externalPlan.errors.notJson',
  wrongSchema: 'workouts.externalPlan.errors.wrongSchema',
  invalidVersion: 'workouts.externalPlan.errors.wrongSchema',
  newerVersion: 'workouts.externalPlan.errors.newerVersion',
  invalidPlan: 'workouts.externalPlan.errors.invalidPlan',
  noExercises: 'workouts.externalPlan.errors.noExercises',
};

const HANDOFF_COPY: ExternalHandoffCopy = {
  ...SHARED_HANDOFF_COPY,
  intro: 'workouts.externalPlan.intro',
  steps: [
    'workouts.externalPlan.steps.one',
    'workouts.externalPlan.steps.two',
    'workouts.externalPlan.steps.three',
  ],
  backSection: 'workouts.externalPlan.backSection',
  importFile: 'workouts.externalPlan.importFile',
  noFile: 'workouts.externalPlan.noFile',
  tooLarge: IMPORT_ERROR_KEYS.tooLarge,
  linkError: 'workouts.externalPlan.linkError',
};

type ExternalWorkoutPlanModalProps = {
  visible: boolean;
  onClose: () => void;
  onCreated?: () => void;
  incoming?: IncomingOpenLink | null;
};

type Matching = {
  draft: WorkoutPlanDraft;
  ownExercises: OwnExercise[];
  requested: string[];
  hasMatches: boolean;
  skippedExercises: number;
  choices: Record<string, ChosenExercise>;
};

type Preview =
  | { kind: 'match'; matching: Matching }
  | { kind: 'plan'; review: Review }
  | { kind: 'share'; envelope: WorkoutShareEnvelope };

type Review = {
  plan: PreparedWorkoutPlan;
  source: ResolvedPlan['plan']['source'];
  weekDays: number[];
  unusedWeekDays: number[];
  unmatched: ResolvedPlan['unmatched'];
  skippedExercises: number;
  isEdited: boolean;
};

type BusyAction = 'matching' | 'creating' | 'importing' | null;

async function loadOwnExercises() {
  try {
    const exercises = await ExerciseService.getAllExercises();

    return exercises
      .filter((exercise) => !exerciseSlugFromId(exercise.id))
      .map((exercise) => ({ id: exercise.id, name: exercise.name ?? '' }));
  } catch (error) {
    handleError(error, 'ExternalWorkoutPlanModal.ownExercises', { showSnackbar: false });
    return [];
  }
}

function resolveDraft(
  draft: WorkoutPlanDraft,
  ownExercises: OwnExercise[],
  choices: Record<string, ChosenExercise> = {}
) {
  return resolvePlanExercises(
    draft,
    Array.from(getAllLocaleExerciseNamesBySlug(), ([exerciseSlug, names]) => ({
      exerciseSlug,
      names,
    })),
    ownExercises,
    new Map(Object.entries(choices).map(([requested, { id }]) => [requested, id]))
  );
}

export function ExternalWorkoutPlanModal({
  visible,
  onClose,
  onCreated,
  incoming = null,
}: ExternalWorkoutPlanModalProps) {
  const { t, i18n } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const { formatInteger } = useFormatAppNumber();
  const locale = i18n.resolvedLanguage ?? i18n.language;

  const [preview, setPreview] = useState<Preview | null>(null);
  const [busyAction, setBusyAction] = useState<BusyAction>(null);
  const isBusy = busyAction !== null;
  const review = preview?.kind === 'plan' ? preview.review : null;
  const matching = preview?.kind === 'match' ? preview.matching : null;
  const isMusclogPlan = review?.source === 'musclog';
  const shared = useShareEdit(preview?.kind === 'share' ? preview.envelope : null);
  const sharedEnvelope = shared.envelope;
  const [isFilesVisible, setIsFilesVisible] = useSubModalVisibility(visible);

  const showReview = async (
    resolved: ResolvedPlan,
    skippedExercises: number,
    createdIds: ReadonlySet<string> = new Set(),
    hasChoices = false
  ): Promise<string | null> => {
    if (resolved.workouts.length === 0) {
      return t(IMPORT_ERROR_KEYS.noExercises);
    }

    const { template, options } = planToRawTemplate(resolved.plan, resolved.workouts);
    const prepareOptions = {
      ...options,
      markSuggestedWeights:
        resolved.plan.source !== 'musclog' ||
        resolved.plan.workouts.some((workout) =>
          workout.exercises.some((exercise) => exercise.weightKg !== undefined)
        ),
      ...(createdIds.size > 0 ? { skipSuggestedWeightsFor: createdIds } : {}),
    };
    let plan: PreparedWorkoutPlan;
    try {
      plan = await preparePlanFromJsonTemplate(template, prepareOptions);
    } catch (error) {
      handleError(error, 'ExternalWorkoutPlanModal.prepare', { showSnackbar: false });
      return t(IMPORT_ERROR_KEYS.noExercises);
    }

    setPreview({
      kind: 'plan',
      review: {
        plan,
        source: resolved.plan.source,
        weekDays: options.weekDays ?? [],
        unusedWeekDays: options.weekDays ? [] : resolved.plan.weekDays,
        unmatched: resolved.unmatched,
        skippedExercises,
        isEdited: hasChoices,
      },
    });

    return null;
  };

  const accept = async (text: string): Promise<string | null> => {
    try {
      const envelope = parseWorkoutShareFile(text);
      if (envelope) {
        setPreview({ kind: 'share', envelope });
        return null;
      }
    } catch (error) {
      if (error instanceof MusclogShareError) {
        if (error.code === 'too-large') {
          return t(IMPORT_ERROR_KEYS.tooLarge);
        }

        if (error.code === 'unsupported-envelope' || error.code === 'unsupported-kind-version') {
          return t(IMPORT_ERROR_KEYS.newerVersion);
        }
      }

      return t(IMPORT_ERROR_KEYS.invalidPlan);
    }

    const result = parseWorkoutPlanText(text);
    if (!result.ok) {
      return t(IMPORT_ERROR_KEYS[result.error]);
    }

    const ownExercises = await loadOwnExercises();
    const resolved = resolveDraft(result.plan, ownExercises);
    if (resolved.unmatched.length === 0) {
      return showReview(resolved, result.skippedExercises);
    }

    setPreview({
      kind: 'match',
      matching: {
        draft: result.plan,
        ownExercises,
        requested: Array.from(new Set(resolved.unmatched.map((item) => item.requested))),
        hasMatches: resolved.workouts.length > 0,
        skippedExercises: result.skippedExercises,
        choices: {},
      },
    });

    return null;
  };

  const chooseExercise = (requested: string, exercise: ChosenExercise | null) =>
    setPreview((previous) => {
      if (previous?.kind !== 'match') {
        return previous;
      }

      const choices = { ...previous.matching.choices };
      if (exercise) {
        choices[requested] = exercise;
      } else {
        delete choices[requested];
      }

      return { kind: 'match', matching: { ...previous.matching, choices } };
    });

  const continueToReview = async (current: Matching) => {
    if (isBusy) {
      return;
    }

    setBusyAction('matching');
    try {
      const resolved = resolveDraft(current.draft, current.ownExercises, current.choices);
      const createdIds = new Set(
        Object.values(current.choices)
          .filter((choice) => choice.isNew)
          .map((choice) => choice.id)
      );
      const failure = await showReview(
        resolved,
        current.skippedExercises,
        createdIds,
        Object.keys(current.choices).length > 0
      );

      if (failure) {
        showSnackbar('error', failure);
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handoff = useExternalAssistantImport({
    buildInstructions: () => buildWorkoutPlanInstructions({ language: locale }),
    maxBytes: MAX_WORKOUT_SHARE_FILE_BYTES,
    accept,
    copy: HANDOFF_COPY,
    scope: 'ExternalWorkoutPlanModal',
    visible,
    incoming,
  });

  const create = async () => {
    if (!review || isBusy) {
      return;
    }

    setBusyAction('creating');
    try {
      const created = await saveWorkoutPlan(review.plan);
      if (!created.planId) {
        showSnackbar('error', t('common.error'));
        return;
      }

      setPreview(null);
      onCreated?.();
      onClose();
    } catch (error) {
      handleError(error, 'ExternalWorkoutPlanModal.create');
      showSnackbar('error', t('common.error'));
    } finally {
      setBusyAction(null);
    }
  };

  const saveSharedWorkout = async () => {
    if (!sharedEnvelope || isBusy) {
      return;
    }

    setBusyAction('importing');
    try {
      const result = await importShareEnvelope({
        envelope: sharedEnvelope,
        localExerciseIds: shared.localExerciseIds,
      });
      const { title } = shareSavedSentence({
        envelope: sharedEnvelope,
        formatInteger,
        result,
        t,
      });
      showSnackbar('success', title);
      setPreview(null);
      onCreated?.();
      onClose();
    } catch (error) {
      handleError(error, 'ExternalWorkoutPlanModal.saveSharedWorkout', {
        snackbarMessage: t('common.error'),
      });
    } finally {
      setBusyAction(null);
    }
  };

  const weekdayLabels = (days: number[]) => {
    const formatter = new Intl.DateTimeFormat(locale, { weekday: 'short' });
    return days.map((day) => formatter.format(new Date(2024, 0, 1 + day))).join(', ');
  };

  const close = () => {
    setPreview(null);
    handoff.reset();
    onClose();
  };

  const guard = useDiscardGuard({
    visible,
    isDirty:
      (preview?.kind === 'plan' && preview.review.isEdited) ||
      (preview?.kind === 'match' && Object.keys(preview.matching.choices).length > 0) ||
      (preview?.kind === 'share' && sharedEnvelope !== preview.envelope),
    onDiscard: close,
  });

  const differentFileButton = (
    <Button
      label={t('workouts.externalPlan.review.differentFile')}
      variant="outline"
      width="full"
      disabled={isBusy}
      onPress={() => setPreview(null)}
    />
  );

  const reviewFooter = (primary: ReactNode) => (
    <View className="gap-3">
      {primary}
      {differentFileButton}
    </View>
  );

  const renderMatchFooter = (current: Matching) => {
    const chosenCount = Object.keys(current.choices).length;
    const leftOut = current.requested.length - chosenCount;
    const nothingToAdd = !current.hasMatches && chosenCount === 0;

    return reviewFooter(
      <Button
        label={
          leftOut > 0
            ? t('workouts.externalPlan.match.continueWithout', { count: leftOut })
            : t('workouts.externalPlan.match.continue')
        }
        variant="accent"
        width="full"
        loading={busyAction === 'matching'}
        disabled={isBusy || nothingToAdd}
        onPress={() => void continueToReview(current)}
      />
    );
  };

  const { isReadingIncoming } = handoff;
  let footer;
  if (!isReadingIncoming && matching) {
    footer = renderMatchFooter(matching);
  } else if (!isReadingIncoming && review) {
    footer = reviewFooter(
      <Button
        label={t('workouts.externalPlan.review.create')}
        variant="accent"
        width="full"
        loading={busyAction === 'creating'}
        disabled={isBusy || review.plan.templates.length === 0}
        onPress={create}
      />
    );
  }

  const sharedPanel =
    !isReadingIncoming && sharedEnvelope
      ? resolveShareImportPanel({
          envelope: sharedEnvelope,
          formatInteger,
          localExerciseIds: shared.localExerciseIds,
          onEditShare: shared.edit,
          onSave: () => void saveSharedWorkout(),
          t,
        })
      : null;

  const reviewNotices = review
    ? [
        review.unmatched.length > 0
          ? t('workouts.externalPlan.review.unmatched', {
              count: review.unmatched.length,
              names: Array.from(
                new Set(review.unmatched.map((item) => readableExerciseName(item.requested)))
              ).join(', '),
            })
          : null,
        review.unusedWeekDays.length > 0
          ? t('workouts.externalPlan.review.tooFewDays', {
              days: weekdayLabels(review.unusedWeekDays),
            })
          : null,
        review.skippedExercises > 0
          ? t('workouts.externalPlan.review.skipped', { count: review.skippedExercises })
          : null,
      ].filter((notice): notice is string => notice !== null)
    : [];

  return (
    <FullScreenModal
      visible={visible}
      onClose={guard.requestClose}
      title={t(
        isReadingIncoming || isMusclogPlan ? 'workouts.plans.title' : 'workouts.externalPlan.title'
      )}
      footer={footer}
      scrollViewKey={preview?.kind ?? 'handoff'}
      modals={
        <>
          <PasteJsonSheet
            {...handoff.pasteSheetProps}
            title={t('workouts.externalPlan.paste.title')}
            subtitle={t('workouts.externalPlan.paste.subtitle')}
            placeholder={t('workouts.externalPlan.paste.placeholder')}
          />
          <AssistantFilesSheet visible={isFilesVisible} onClose={() => setIsFilesVisible(false)} />
          <DiscardChangesModal {...guard.confirmationProps} />
        </>
      }
    >
      {isReadingIncoming ? (
        <Text accessibilityLiveRegion="polite" className="px-4 pt-4 text-base text-text-secondary">
          {t('common.loading')}
        </Text>
      ) : null}
      {sharedPanel ? (
        <View className="gap-4 px-4 py-6">
          <ShareImportPanel
            actions={sharedPanel.actions}
            closeLabel={t('common.close')}
            isSaving={busyAction === 'importing'}
            onClose={close}
            preview={sharedPanel.preview}
            savingMessage={sharedPanel.savingMessage}
          />
          {differentFileButton}
        </View>
      ) : null}
      {!isReadingIncoming && matching ? (
        <View className="px-4 py-4">
          <UnmatchedExercisesStep
            key={matching.requested.join('|')}
            requested={matching.requested}
            choices={matching.choices}
            onChoose={chooseExercise}
          />
        </View>
      ) : null}
      {!isReadingIncoming && review ? (
        <WorkoutPlanDraftReview
          plan={review.plan}
          intro={t('workouts.externalPlan.review.intro')}
          description={review.plan.description || undefined}
          subtitle={
            review.weekDays.length > 0
              ? t('workouts.externalPlan.review.weeklyOn', {
                  days: weekdayLabels(review.weekDays),
                })
              : t('workouts.externalPlan.review.rotating')
          }
          notices={reviewNotices}
          aiGenerated={!isMusclogPlan}
          onChange={(plan) =>
            setPreview((previous) =>
              previous?.kind === 'plan'
                ? { kind: 'plan', review: { ...previous.review, isEdited: true, plan } }
                : previous
            )
          }
        />
      ) : null}
      {!isReadingIncoming && !review && !matching && !sharedPanel ? (
        <ExternalAssistantHandoff
          copy={HANDOFF_COPY}
          handoff={handoff}
          leaveExtra={
            <TextButton
              label={t('workouts.externalPlan.files.open')}
              icon={Paperclip}
              onPress={() => setIsFilesVisible(true)}
            />
          }
        />
      ) : null}
    </FullScreenModal>
  );
}
