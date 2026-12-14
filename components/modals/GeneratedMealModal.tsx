import { Check, RefreshCw } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Image, Text, useWindowDimensions, View } from 'react-native';

import { AiOutputNotice } from '@/components/ai/AiOutputNotice';
import { FoodInfoCard } from '@/components/cards/FoodInfoCard';
import { GenericCard } from '@/components/cards/GenericCard';
import { LoggyPose } from '@/components/LoggyPose';
import { Button } from '@/components/theme/Button';
import { FormFooter } from '@/components/theme/FormFooter';
import { TextInput } from '@/components/theme/TextInput';
import { ThemedActivityIndicator } from '@/components/theme/ThemedActivityIndicator';
import { ZoomableThumbnail } from '@/components/ZoomableThumbnail';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import { useFoodMass } from '@/hooks/useFoodMass';
import type {
  GeneratedMeal,
  GeneratedMealRequest,
  MealGenerationSession,
} from '@/hooks/useGenerateMealFromAi';
import { useMealReviewFoods } from '@/hooks/useMealReviewFoods';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import type { TrackMealIngredient } from '@/utils/coachAI';
import type { MealEstimateProgressLine } from '@/utils/mealEstimateProgress';
import { trackedMealTotals } from '@/utils/trackedMealTotals';

import { DiscardChangesModal } from './DiscardChangesModal';
import { FoodSearchModal } from './FoodSearchModal';
import { FullScreenModal } from './FullScreenModal';
import type { MealReviewEdit } from './LogMealModal';
import { MealReviewFoodList } from './MealReviewFoodList';

const NO_EDIT: MealReviewEdit = {};
const LOGGY_HEIGHT = { min: 130, max: 200, windowShare: 0.24 } as const;

type GeneratedMealModalProps = {
  session: MealGenerationSession;
  isSaving: boolean;
  onCancel: () => void;
  onRegenerate: () => void;
  onChange: (patch: Partial<Pick<GeneratedMeal, 'name' | 'edit'>>) => void;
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
                <ThemedActivityIndicator size="small" color={theme.colors.accent.primary} />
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
  const { intuitiveEatingMode } = useSettings();
  const { review, steps, request } = session;
  const isGenerating = steps !== null;
  const {
    foods,
    items,
    changingFood,
    isReplacing,
    startChange,
    cancelChange,
    replace,
    rememberChanged,
  } = useMealReviewFoods({
    ingredients: review?.ingredients,
    edit: review?.edit ?? NO_EDIT,
    onEdit: (patch) => onChange({ edit: { ...review?.edit, ...patch } }),
    visible: true,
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
      await rememberChanged();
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
          label={t('meals.dynamicCreator.mealNameLabel')}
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
          intuitiveMode={intuitiveEatingMode}
        />

        <AiOutputNotice kind="mealSave" />

        <MealReviewFoodList
          foods={items.map(({ food, name, source }) => ({
            name,
            grams: food.grams,
            kcal: food.kcal,
            source,
          }))}
          intuitiveMode={intuitiveEatingMode}
          disabled={isBusy}
          onChange={startChange}
        />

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

      {changingFood ? (
        <FoodSearchModal
          visible
          onClose={cancelChange}
          initialQuery={changingFood.name}
          onFoodPicked={(picked) => void replace(picked)}
        />
      ) : null}
      <DiscardChangesModal {...guard.confirmationProps} />
    </FullScreenModal>
  );
}
