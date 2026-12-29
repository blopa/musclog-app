import { Check, RefreshCw } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { FormFooter } from 'platework/src/components/FormFooter';
import { GenericCard } from 'platework/src/components/GenericCard';
import { TextInput } from 'platework/src/components/TextInput';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Image, Text, useWindowDimensions, View } from 'react-native';

import { AiOutputNotice } from '@/components/ai/AiOutputNotice';
import { FoodInfoCard } from '@/components/cards/FoodInfoCard';
import { FoodSourceCredit } from '@/components/FoodSourceCredit';
import { LoggyPose } from '@/components/LoggyPose';
import { ZoomableThumbnail } from '@/components/ZoomableThumbnail';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import { useFoodMass } from '@/hooks/useFoodMass';
import type {
  GeneratedMeal,
  GeneratedMealPatch,
  GeneratedMealRequest,
  MealGenerationSession,
} from '@/hooks/useGenerateMealFromAi';
import { type MealReviewEdit, useMealReviewFoods } from '@/hooks/useMealReviewFoods';
import { useTheme } from '@/hooks/useTheme';
import { rememberReviewPicks } from '@/services/reviewPicks';
import type { TrackMealIngredient } from '@/utils/coachNutritionTypes';
import { hasFoodTableRows } from '@/utils/foodTable/hasFoodTableRows';
import type { MealEstimateProgressLine } from '@/utils/mealEstimateProgress';
import { trackedMealTotals } from '@/utils/trackedMealTotals';

import { DiscardChangesModal } from './DiscardChangesModal';
import { FullScreenModal } from './FullScreenModal';
import { MealReviewFoodList } from './MealReviewFoodList';
import { MealRowEditorModal } from './MealRowEditorModal';

const NO_EDIT: MealReviewEdit = {};
const LOGGY_HEIGHT = { min: 130, max: 200, windowShare: 0.24 } as const;

type GeneratedMealModalProps = {
  session: MealGenerationSession;
  isSaving: boolean;
  onCancel: () => void;
  onRegenerate: () => void;
  onChange: (patch: GeneratedMealPatch) => void;
  onSave: (ingredients: TrackMealIngredient[]) => Promise<boolean>;
};

function GenerationSteps({ steps }: { steps: readonly MealEstimateProgressLine[] }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const lines =
    steps.length > 0
      ? steps.map((line) => t(line.key, line.options ?? {}))
      : [t('meals.generateAI.generating')];

  return (
    <View className="w-full gap-3" accessibilityLiveRegion="polite">
      {lines.map((line, index) => {
        const isCurrent = index === lines.length - 1;

        return (
          <View key={index} className="flex-row items-center gap-3">
            <View className="w-6 shrink-0 items-center">
              {isCurrent ? (
                <ActivityIndicator size="small" color={theme.colors.accent.primary} />
              ) : (
                <Check size={theme.iconSize.md} color={theme.colors.accent.primary} />
              )}
            </View>
            <Text
              className={
                isCurrent
                  ? 'min-w-0 flex-1 text-lg font-semibold text-text-primary'
                  : 'min-w-0 flex-1 text-sm text-text-secondary'
              }
            >
              {line}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

function RequestSummary({ request }: { request: GeneratedMealRequest }) {
  const { t } = useTranslation();
  const description = request.description.trim();
  if (!description && request.tags.length === 0 && request.photos.length === 0) {
    return null;
  }

  return (
    <View className="w-full">
      <GenericCard>
        <View className="gap-3 p-4">
          <Text className="text-xs font-semibold text-text-secondary">
            {t('meals.generateAI.youAsked')}
          </Text>
          {description ? (
            <Text selectable className="text-base text-text-primary">
              {description}
            </Text>
          ) : null}
          {request.tags.length > 0 ? (
            <Text className="text-sm text-text-secondary">{request.tags.join(', ')}</Text>
          ) : null}
          {request.photos.length > 0 ? (
            <View className="flex-row flex-wrap gap-2">
              {request.photos.map((uri) => (
                <ZoomableThumbnail key={uri} uri={uri}>
                  <Image source={{ uri }} className="h-20 w-20 rounded-control" />
                </ZoomableThumbnail>
              ))}
            </View>
          ) : null}
        </View>
      </GenericCard>
    </View>
  );
}

export function GeneratedMealModal({
  session,
  isSaving,
  onCancel,
  onRegenerate,
  onChange,
  onSave,
}: GeneratedMealModalProps) {
  const { t } = useTranslation();
  const { height: windowHeight } = useWindowDimensions();
  const { formatMass } = useFoodMass();
  const { review, steps, request } = session;
  const isGenerating = steps !== null;
  const { foods, items, isReplacing, startEdit, editor } = useMealReviewFoods({
    ingredients: review?.ingredients,
    edit: review?.edit ?? NO_EDIT,
    onEdit: (patch) => onChange((current) => ({ edit: { ...current.edit, ...patch } })),
  });
  const hasEdits =
    review !== null &&
    (review.edit.ingredients !== undefined || review.name !== review.suggestedName);
  const guard = useDiscardGuard({
    visible: true,
    isDirty: !isGenerating && hasEdits,
    onDiscard: onCancel,
  });
  const isBusy = isSaving || isReplacing;

  const handleSave = async () => {
    if (await onSave(foods)) {
      await rememberReviewPicks([{ ingredients: foods, changedRows: review?.edit.changedRows }]);
    }
  };

  const cancelButton = (
    <Button
      label={t('common.cancel')}
      variant="outline"
      size="md"
      width="full"
      onPress={guard.requestClose}
      disabled={isSaving}
    />
  );

  const footer =
    isGenerating || !review ? (
      cancelButton
    ) : (
      <View className="gap-3">
        <FormFooter
          label={t('meals.generateAI.save')}
          onPress={handleSave}
          loading={isSaving}
          disabled={isReplacing}
        />
        <View className="flex-row flex-wrap gap-3">
          <View className="grow basis-[140px]">{cancelButton}</View>
          <View className="grow basis-[140px]">
            <Button
              label={t('meals.generateAI.regenerate')}
              variant="outline"
              size="md"
              width="full"
              icon={RefreshCw}
              onPress={onRegenerate}
              disabled={isBusy}
            />
          </View>
        </View>
      </View>
    );

  const renderReview = (current: GeneratedMeal) => {
    const totals = trackedMealTotals(foods);

    return (
      <View className="gap-6 px-4 py-6">
        <TextInput
          label={t('food.createMeal.mealName')}
          value={current.name}
          onChangeText={(name) => onChange({ name })}
          editable={!isSaving}
        />

        <FoodInfoCard
          food={{
            name: current.name,
            category: t('common.joinDot', {
              first: t('meals.generateAI.foodCount', { count: foods.length }),
              second: formatMass(totals.grams),
            }),
            calories: totals.calories,
            protein: totals.protein,
            carbs: totals.carbs,
            fat: totals.fat,
          }}
          showName={false}
          showChart={false}
        />

        <AiOutputNotice kind="mealSave" />

        <View>
          <MealReviewFoodList
            foods={items.map(({ food, name, source, tableName }) => ({
              name,
              tableName,
              grams: food.grams,
              kcal: food.kcal,
              source,
            }))}
            disabled={isBusy}
            onEdit={(index) => startEdit(index)}
          />
          {hasFoodTableRows(foods) ? <FoodSourceCredit source="cnfTable" /> : null}
        </View>

        <RequestSummary request={request} />
      </View>
    );
  };

  return (
    <FullScreenModal
      visible
      onClose={guard.requestClose}
      title={t(isGenerating ? 'meals.generateAI.generatingTitle' : 'meals.generateAI.reviewTitle')}
      footer={footer}
      closable={!isSaving}
    >
      {isGenerating || !review ? (
        <View className="items-center gap-8 px-6 py-8">
          <LoggyPose
            pose="thinking"
            height={Math.min(
              LOGGY_HEIGHT.max,
              Math.max(LOGGY_HEIGHT.min, windowHeight * LOGGY_HEIGHT.windowShare)
            )}
          />
          <GenerationSteps steps={steps ?? []} />
          <RequestSummary request={request} />
        </View>
      ) : (
        renderReview(review)
      )}

      {editor ? <MealRowEditorModal {...editor} /> : null}
      <DiscardChangesModal {...guard.confirmationProps} />
    </FullScreenModal>
  );
}
