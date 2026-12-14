import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { AiOutputNotice } from '@/components/ai/AiOutputNotice';
import { MealContextFields } from '@/components/camera/MealContextFields';

import { AiContextSheet } from './AiContextSheet';

export type NutritionContextValue = { description: string; tags: string[] };

type AINutritionTrackingContextModalProps = {
  visible: boolean;
  onClose: () => void;
  onApply?: (context: NutritionContextValue) => void;
  title?: string;
  describeLabel?: string;
  placeholder?: string;
  applyLabel?: string;
  requirement?: string;
  attachments?: ReactNode;
  value: NutritionContextValue;
  onChange: (value: NutritionContextValue) => void;
  notice?: ReactNode;
};

export function AINutritionTrackingContextModal({
  visible,
  onClose,
  onApply,
  title,
  describeLabel,
  placeholder,
  applyLabel,
  requirement,
  attachments,
  value,
  onChange,
  notice,
}: AINutritionTrackingContextModalProps) {
  const { t } = useTranslation();

  const handleToggleTag = (tag: string) => {
    const tags = value.tags.includes(tag)
      ? value.tags.filter((t) => t !== tag)
      : [...value.tags, tag];
    onChange({ description: value.description, tags });
  };

  return (
    <AiContextSheet
      visible={visible}
      onClose={onClose}
      onApply={() => onApply?.({ description: value.description, tags: value.tags })}
      title={title ?? t('food.aiNutritionContext.title')}
      applyLabel={applyLabel}
      applyDisabled={Boolean(requirement)}
    >
      {notice}
      {attachments}

      <MealContextFields
        description={value.description}
        onDescriptionChange={(text) => onChange({ description: text, tags: value.tags })}
        descriptionLabel={describeLabel ?? t('food.aiNutritionContext.describeYourMeal')}
        descriptionPlaceholder={placeholder ?? t('food.aiNutritionContext.placeholder')}
        numberOfLines={4}
        tags={value.tags}
        onToggleTag={handleToggleTag}
        tagsLabel={t('food.aiNutritionContext.quickTags')}
      />

      <AiOutputNotice kind="estimate" />

      {requirement ? <Text className="text-sm text-text-secondary">{requirement}</Text> : null}
    </AiContextSheet>
  );
}
