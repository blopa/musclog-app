import { useTranslation } from 'react-i18next';

import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';

const MOOD_KEYS = ['poor', 'low', 'okay', 'good', 'great'] as const;

export function useMoodLabel(): (value: number) => string {
  const { t } = useTranslation();
  const { formatDecimal } = useFormatAppNumber();

  return (value: number) => {
    const key = MOOD_KEYS[Math.round(value)];
    return key ? t(`progress.mood.${key}`) : formatDecimal(value, 1);
  };
}
