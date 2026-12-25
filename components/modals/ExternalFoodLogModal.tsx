import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { PasteJsonSheet } from '@/components/aiOnboarding/PasteJsonSheet';
import { withTypedName } from '@/components/camera/mealEstimateReview';
import { ExternalAssistantHandoff } from '@/components/externalAssistant/ExternalAssistantHandoff';
import { useSnackbar } from '@/context/SnackbarContext';
import type { MealType } from '@/database/models/NutritionLog';
import {
  EMPTY_IMPORT_ERROR_KEY,
  type ExternalHandoffCopy,
  SHARED_HANDOFF_COPY,
  useExternalAssistantImport,
} from '@/hooks/useExternalAssistantImport';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import type { IncomingOpenLink } from '@/hooks/useOpenLinkHandler';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import {
  type ExternalFoodLogMeal,
  loadFoodLogInstructions,
  readExternalFoodLog,
} from '@/services/externalFoodLog';
import {
  logTrackedMeal,
  logTrackedMeals,
  type TrackedMealEntry,
} from '@/services/trackedMealLogging';
import { type FoodLogParseError, MAX_FOOD_LOG_BYTES } from '@/utils/aiFoodLog/contract';
import { toTrackMealIngredients } from '@/utils/aiFoodLog/logPlan';
import { defaultMealType } from '@/utils/defaultMealType';
import { confirmHaptic } from '@/utils/feedbackHaptics';
import {
  type FoodDayMeal,
  foodDayMealReview,
  foodDayMealType,
  statedMealTime,
} from '@/utils/foodDayReview';
import { handleError } from '@/utils/handleError';

import { FoodDayReviewModal } from './FoodDayReviewModal';
import { FullScreenModal } from './FullScreenModal';
import { type LogMealData, LogMealModal } from './LogMealModal';

const IMPORT_ERROR_KEYS: Record<FoodLogParseError, string> = {
  empty: EMPTY_IMPORT_ERROR_KEY,
  tooLarge: 'food.externalLog.errors.tooLarge',
  notJson: 'food.externalLog.errors.notJson',
  notAnObject: 'food.externalLog.errors.notJson',
  wrongSchema: 'food.externalLog.errors.wrongSchema',
  invalidVersion: 'food.externalLog.errors.wrongSchema',
  newerVersion: 'food.externalLog.errors.newerVersion',
  invalidLog: 'food.externalLog.errors.invalidLog',
  noFoods: 'food.externalLog.errors.noFoods',
};

const HANDOFF_COPY: ExternalHandoffCopy = {
  ...SHARED_HANDOFF_COPY,
  intro: 'food.externalLog.intro',
  steps: [
    'food.externalLog.steps.one',
    'food.externalLog.steps.two',
    'food.externalLog.steps.three',
  ],
  backSection: 'food.externalLog.backSection',
  importFile: 'food.externalLog.importFile',
  noFile: 'food.externalLog.noFile',
  tooLarge: IMPORT_ERROR_KEYS.tooLarge,
  linkError: 'food.externalLog.linkError',
};

type ExternalFoodLogModalProps = {
  visible: boolean;
  onClose: () => void;
  logDate: Date;
  initialMealType?: MealType;
  onLogged?: () => void;
  incoming?: IncomingOpenLink | null;
};

type Review = {
  importId: number;
  skippedFoods: number;
  unresolvedNames: string[];
  meals: FoodDayMeal[];
};

function toFoodDayMeal(meal: ExternalFoodLogMeal, key: string, fallback: MealType): FoodDayMeal {
  return {
    key,
    mealType: foodDayMealType(meal.mealType, meal.time, fallback),
    mealName: meal.mealName,
    time: meal.time,
    ingredients: withTypedName(toTrackMealIngredients(meal.ingredients), meal.mealName),
  };
}

export function ExternalFoodLogModal({
  visible,
  onClose,
  logDate,
  initialMealType,
  onLogged,
  incoming = null,
}: ExternalFoodLogModalProps) {
  const { showSnackbar } = useSnackbar();
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? i18n.language;

  const [review, setReview] = useSubModalState<Review | null>(visible, null);
  const importCount = useRef(0);

  const accept = async (text: string): Promise<string | null> => {
    try {
      const result = await readExternalFoodLog(text);
      if (!result.ok) {
        return t(IMPORT_ERROR_KEYS[result.error]);
      }

      const fallback = result.meals.length === 1 ? (initialMealType ?? defaultMealType()) : 'other';
      importCount.current += 1;
      setReview({
        importId: importCount.current,
        skippedFoods: result.skippedFoods,
        unresolvedNames: result.unresolvedNames,
        meals: result.meals.map((meal, index) => toFoodDayMeal(meal, String(index), fallback)),
      });
      return null;
    } catch (error) {
      handleError(error, 'ExternalFoodLogModal.accept');
      return t('food.externalLog.errors.lookup');
    }
  };

  const handoff = useExternalAssistantImport({
    buildInstructions: () => loadFoodLogInstructions(locale),
    maxBytes: MAX_FOOD_LOG_BYTES,
    accept,
    copy: HANDOFF_COPY,
    scope: 'ExternalFoodLogModal',
    visible,
    incoming,
  });

  const close = () => {
    handoff.reset();
    setReview(null);
    onClose();
  };

  const nested = useCloseAfterNestedModals(close);

  const finish = () => {
    confirmHaptic();
    onLogged?.();
    nested.closeAfterNested();
  };

  const log = async ({ ingredients, date, mealType, mealName, time }: LogMealData) => {
    try {
      await logTrackedMeal({ ingredients, date, mealType, mealName, consumedTime: time });
    } catch (error) {
      handleError(error, 'ExternalFoodLogModal.log');
      showSnackbar('error', t('food.externalLog.review.logError'));
      throw error;
    }

    finish();
  };

  const logDay = async ({ date, meals }: { date: Date; meals: TrackedMealEntry[] }) => {
    await logTrackedMeals(date, meals);
    finish();
  };

  const warnings =
    review && (review.unresolvedNames.length > 0 || review.skippedFoods > 0) ? (
      <View className="gap-2">
        {review.unresolvedNames.length > 0 ? (
          <Text
            style={{ color: theme.colors.status.warning, fontSize: theme.typography.fontSize.sm }}
          >
            {t('food.externalLog.review.unresolved', {
              count: review.unresolvedNames.length,
              names: review.unresolvedNames.join(', '),
            })}
          </Text>
        ) : null}
        {review.skippedFoods > 0 ? (
          <Text
            style={{ color: theme.colors.status.warning, fontSize: theme.typography.fontSize.sm }}
          >
            {t('food.externalLog.review.skipped', { count: review.skippedFoods })}
          </Text>
        ) : null}
      </View>
    ) : null;

  const onlyMeal = review?.meals.length === 1 ? review.meals[0] : undefined;

  return (
    <FullScreenModal visible={visible} onClose={close} title={t('food.externalLog.title')}>
      <ExternalAssistantHandoff copy={HANDOFF_COPY} handoff={handoff} />

      <PasteJsonSheet
        {...handoff.pasteSheetProps}
        title={t('food.externalLog.paste.title')}
        subtitle={t('food.externalLog.paste.subtitle')}
        placeholder={t('food.externalLog.paste.placeholder')}
      />

      <NestedModalScope closer={nested}>
        {review && onlyMeal ? (
          <LogMealModal
            key={review.importId}
            visible
            onClose={() => setReview(null)}
            {...foodDayMealReview(onlyMeal, t('meals.customMeal'))}
            initialDate={logDate}
            initialTime={onlyMeal.time ? statedMealTime(logDate, onlyMeal.time) : undefined}
            onSubmit={log}
            notice={warnings}
          />
        ) : null}
        {review && !onlyMeal ? (
          <FoodDayReviewModal
            key={review.importId}
            meals={review.meals}
            initialDate={logDate}
            notice={warnings}
            onClose={() => setReview(null)}
            onSave={logDay}
          />
        ) : null}
      </NestedModalScope>
    </FullScreenModal>
  );
}
