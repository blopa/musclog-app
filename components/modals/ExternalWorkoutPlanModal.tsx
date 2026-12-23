import { Paperclip } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { AiOutputNotice } from '@/components/ai/AiOutputNotice';
import { PasteJsonSheet } from '@/components/aiOnboarding/PasteJsonSheet';
import { ExternalAssistantHandoff } from '@/components/externalAssistant/ExternalAssistantHandoff';
import { PlanReview } from '@/components/planReview/PlanReview';
import { ShareImportPanel } from '@/components/optical/ShareImportPanel';
import { Button } from '@/components/theme/Button';
import { TextButton } from '@/components/theme/TextButton';
import { useSnackbar } from '@/context/SnackbarContext';
import { getAllLocaleExerciseNamesBySlug } from '@/data/exerciseCatalogue';
import { ExerciseService } from '@/database/services/ExerciseService';
import { importShareEnvelope } from '@/database/share/importShareEnvelope';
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
import { useTheme } from '@/hooks/useTheme';
import { type PlanParseError } from '@/utils/aiWorkoutPlan/contract';
import { buildWorkoutPlanInstructions } from '@/utils/aiWorkoutPlan/instructions';
import { parseWorkoutPlanText } from '@/utils/aiWorkoutPlan/parse';
import { type ResolvedPlan, resolvePlanExercises } from '@/utils/aiWorkoutPlan/resolveExercises';
import { planToRawTemplate } from '@/utils/aiWorkoutPlan/toTemplate';
import { exerciseSlugFromId } from '@/utils/exerciseImage';
import { handleError } from '@/utils/handleError';
import {
  addPlanExercise,
  editPlanTemplates,
  reviewWorkoutsFromTemplates,
} from '@/utils/planReview/templates';
import {
  type PreparedWorkoutPlan,
  preparePlanFromJsonTemplate,
  saveWorkoutPlan,
} from '@/utils/workoutAI';
import {
  MAX_WORKOUT_SHARE_FILE_BYTES,
  parseWorkoutShareFile,
} from '@/utils/share/parseWorkoutShareFile';
import { MusclogShareError, type WorkoutShareEnvelope } from '@/utils/share/shareEnvelope';

import { AssistantFilesSheet } from './AssistantFilesSheet';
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

type Preview = { kind: 'plan'; review: Review } | { kind: 'share'; envelope: WorkoutShareEnvelope };

type Review = {
  plan: PreparedWorkoutPlan;
  source: ResolvedPlan['plan']['source'];
  weekDays: number[];
  unmatched: ResolvedPlan['unmatched'];
  skippedExercises: number;
};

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

export function ExternalWorkoutPlanModal({
  visible,
  onClose,
  onCreated,
  incoming = null,
}: ExternalWorkoutPlanModalProps) {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const { formatInteger } = useFormatAppNumber();
  const locale = i18n.resolvedLanguage ?? i18n.language;

  const [preview, setPreview] = useState<Preview | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const review = preview?.kind === 'plan' ? preview.review : null;
  const isMusclogPlan = review?.source === 'musclog';
  const shared = useShareEdit(preview?.kind === 'share' ? preview.envelope : null);
  const sharedEnvelope = shared.envelope;
  const [isFilesVisible, setIsFilesVisible] = useSubModalVisibility(visible);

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
    const resolved = resolvePlanExercises(
      result.plan,
      Array.from(getAllLocaleExerciseNamesBySlug(), ([exerciseSlug, names]) => ({
        exerciseSlug,
        names,
      })),
      ownExercises
    );
    if (resolved.workouts.length === 0) {
      return t(IMPORT_ERROR_KEYS.noExercises);
    }

    const { template, options } = planToRawTemplate(resolved.plan, resolved.workouts);
    let plan: PreparedWorkoutPlan;
    try {
      plan = await preparePlanFromJsonTemplate(template, options);
    } catch (error) {
      handleError(error, 'ExternalWorkoutPlanModal.prepare', { showSnackbar: false });
      return t(IMPORT_ERROR_KEYS.noExercises);
    }

    setPreview({
      kind: 'plan',
      review: {
        plan,
        source: resolved.plan.source,
        weekDays: resolved.plan.weekDays,
        unmatched: resolved.unmatched,
        skippedExercises: result.skippedExercises,
      },
    });
    return null;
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
    if (!review || isCreating) {
      return;
    }

    setIsCreating(true);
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
      setIsCreating(false);
    }
  };

  const saveSharedWorkout = async () => {
    if (!sharedEnvelope || isCreating) {
      return;
    }

    setIsCreating(true);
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
      setIsCreating(false);
    }
  };

  const weekdayLabels = (days: number[]) => {
    const formatter = new Intl.DateTimeFormat(locale, { weekday: 'short' });
    return days.map((day) => formatter.format(new Date(2024, 0, 1 + day))).join(', ');
  };

  const textStyle = (color: string, size: number) => ({ color, fontSize: size });

  const close = () => {
    setPreview(null);
    handoff.reset();
    onClose();
  };

  const renderReview = (current: Review) => {
    const { plan, weekDays, unmatched, skippedExercises } = current;
    const unmatchedNames = Array.from(new Set(unmatched.map((item) => item.requested))).join(', ');
    const workouts = reviewWorkoutsFromTemplates(plan.templates);

    return (
      <View className="gap-6 px-4 pt-4">
        <Text style={textStyle(theme.colors.text.secondary, theme.typography.fontSize.base)}>
          {t('workouts.externalPlan.review.intro')}
        </Text>

        {isMusclogPlan ? null : <AiOutputNotice kind="plan" />}

        <View className="gap-1">
          <Text
            style={{
              ...textStyle(theme.colors.text.primary, theme.typography.fontSize.xl),
              fontWeight: theme.typography.fontWeight.bold,
            }}
          >
            {plan.planName}
          </Text>
          {plan.description ? (
            <Text style={textStyle(theme.colors.text.secondary, theme.typography.fontSize.sm)}>
              {plan.description}
            </Text>
          ) : null}
          <Text style={textStyle(theme.colors.text.tertiary, theme.typography.fontSize.sm)}>
            {weekDays.length > 0
              ? t('workouts.externalPlan.review.weeklyOn', { days: weekdayLabels(weekDays) })
              : t('workouts.externalPlan.review.rotating')}
          </Text>
        </View>

        <PlanReview
          workouts={workouts}
          onAdd={(target, exercise) =>
            setPreview((previous) => {
              if (!previous || previous.kind !== 'plan') {
                return previous;
              }

              const { review: previousReview } = previous;
              return {
                kind: 'plan',
                review: {
                  ...previousReview,
                  plan: {
                    ...previousReview.plan,
                    templates: addPlanExercise(previousReview.plan.templates, target, exercise),
                  },
                },
              };
            })
          }
          onEdit={(position, patch) =>
            setPreview((previous) => {
              if (!previous || previous.kind !== 'plan') {
                return previous;
              }

              const { review: previousReview } = previous;
              return {
                kind: 'plan',
                review: {
                  ...previousReview,
                  plan: {
                    ...previousReview.plan,
                    templates: editPlanTemplates(previousReview.plan.templates, position, patch),
                  },
                },
              };
            })
          }
        />

        {unmatched.length > 0 ? (
          <Text style={textStyle(theme.colors.status.warning, theme.typography.fontSize.sm)}>
            {t('workouts.externalPlan.review.unmatched', {
              count: unmatched.length,
              names: unmatchedNames,
            })}
          </Text>
        ) : null}
        {skippedExercises > 0 ? (
          <Text style={textStyle(theme.colors.status.warning, theme.typography.fontSize.sm)}>
            {t('workouts.externalPlan.review.skipped', { count: skippedExercises })}
          </Text>
        ) : null}
      </View>
    );
  };

  const { isReadingIncoming } = handoff;
  const sharedPanel =
    !isReadingIncoming && sharedEnvelope
      ? resolveShareImportPanel({
          envelope: sharedEnvelope,
          formatInteger,
          localExerciseIds: shared.localExerciseIds,
          onEditShare: shared.edit,
          onAddShare: shared.add,
          onSave: () => void saveSharedWorkout(),
          t,
        })
      : null;

  return (
    <FullScreenModal
      visible={visible}
      onClose={close}
      title={t(
        isReadingIncoming || isMusclogPlan ? 'workouts.plans.title' : 'workouts.externalPlan.title'
      )}
      footer={
        !isReadingIncoming && review ? (
          <View className="gap-3">
            <Button
              label={t('workouts.externalPlan.review.create')}
              variant="accent"
              width="full"
              loading={isCreating}
              disabled={review.plan.templates.length === 0}
              onPress={create}
            />
            <Button
              label={t('workouts.externalPlan.review.differentFile')}
              variant="outline"
              width="full"
              disabled={isCreating}
              onPress={() => setPreview(null)}
            />
          </View>
        ) : undefined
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
            isSaving={isCreating}
            onClose={close}
            preview={sharedPanel.preview}
            savingMessage={sharedPanel.savingMessage}
          />
          <Button
            disabled={isCreating}
            label={t('workouts.externalPlan.review.differentFile')}
            onPress={() => setPreview(null)}
            variant="outline"
            width="full"
          />
        </View>
      ) : null}
      {!isReadingIncoming && review ? renderReview(review) : null}
      {!isReadingIncoming && !review && !sharedPanel ? (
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

      <PasteJsonSheet
        {...handoff.pasteSheetProps}
        title={t('workouts.externalPlan.paste.title')}
        subtitle={t('workouts.externalPlan.paste.subtitle')}
        placeholder={t('workouts.externalPlan.paste.placeholder')}
      />
      <AssistantFilesSheet visible={isFilesVisible} onClose={() => setIsFilesVisible(false)} />
    </FullScreenModal>
  );
}
