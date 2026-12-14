import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { AiOutputNotice } from '@/components/ai/AiOutputNotice';
import { MealContextFields } from '@/components/camera/MealContextFields';
import { useKeyedState } from '@/hooks/useKeyedState';

import { AiContextSheet } from './AiContextSheet';

type AINutritionTrackingContextModalProps = {
  visible: boolean;
  onClose: () => void;
  onApply?: (context: { description: string; tags: string[] }) => void;
  title?: string;
  describeLabel?: string;
  placeholder?: string;
  applyLabel?: string;
  attachments?: ReactNode;
  initialDescription?: string;
  initialTags?: string[];
  onDraftChange?: (context: { description: string; tags: string[] }) => void;
  notice?: ReactNode;
  resetKey?: number;
};

export function AINutritionTrackingContextModal({
  visible,
  onClose,
  onApply,
  title,
  describeLabel,
  placeholder,
  applyLabel,
  attachments,
  initialDescription = '',
  initialTags = [],
  onDraftChange,
  notice,
  resetKey = 0,
}: AINutritionTrackingContextModalProps) {
  const { t } = useTranslation();
  const [mealDescription, setMealDescription] = useKeyedState(() => initialDescription, [resetKey]);
  const [selectedTags, setSelectedTags] = useKeyedState<string[]>(() => initialTags, [resetKey]);

  const handleToggleTag = (tag: string) => {
    const newTags = selectedTags.includes(tag)
      ? selectedTags.filter((t) => t !== tag)
      : [...selectedTags, tag];
    setSelectedTags(newTags);
    onDraftChange?.({ description: mealDescription, tags: newTags });
  };

  return (
    <AiContextSheet
      visible={visible}
      onClose={onClose}
      onApply={() => onApply?.({ description: mealDescription, tags: selectedTags })}
      title={title ?? t('food.aiNutritionContext.title')}
      applyLabel={applyLabel}
    >
      {notice}
      {attachments}

      <MealContextFields
        description={mealDescription}
        onDescriptionChange={(text) => {
          setMealDescription(text);
          onDraftChange?.({ description: text, tags: selectedTags });
        }}
        descriptionLabel={describeLabel ?? t('food.aiNutritionContext.describeYourMeal')}
        descriptionPlaceholder={placeholder ?? t('food.aiNutritionContext.placeholder')}
        numberOfLines={4}
        tags={selectedTags}
        onToggleTag={handleToggleTag}
        tagsLabel={t('food.aiNutritionContext.quickTags')}
      />

      <AiOutputNotice kind="estimate" />
    </AiContextSheet>
  );
}
