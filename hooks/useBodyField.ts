import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { useTranslation } from 'react-i18next';

import type { Units } from '@/constants/settings';
import { type BodyMeasure, bodyRangeText, isBodyTextWrong } from '@/utils/bodyLimits';

type BodyFieldOptions = {
  submitAttempt?: number;
  zeroIsUnset?: boolean;
};

export function useBodyField(
  measure: BodyMeasure,
  text: string,
  units: Units,
  { submitAttempt = 0, zeroIsUnset = false }: BodyFieldOptions = {}
) {
  const { t } = useTranslation();
  const [isEditing, setIsEditing] = useKeyedState(() => false, [submitAttempt]);
  const isWrong = isBodyTextWrong(measure, text, units, { zeroIsUnset });

  return {
    error: isWrong && !isEditing ? bodyRangeText(t, measure, units) : null,
    onEdit: () => setIsEditing(true),
    onBlur: () => setIsEditing(false),
  };
}
