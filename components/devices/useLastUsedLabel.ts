import { useTranslation } from 'react-i18next';

import { useLocalToday } from '@/hooks/useLocalToday';

export function useLastUsedLabel(lastUsedAt: number | null | undefined): string {
  const { t, i18n } = useTranslation();
  const today = useLocalToday();

  if (!lastUsedAt) {
    return t('devices.neverUsed');
  }

  if (lastUsedAt >= today) {
    return t('devices.lastUsedToday');
  }

  const date = new Intl.DateTimeFormat(i18n.resolvedLanguage ?? i18n.language, {
    day: 'numeric',
    month: 'short',
  }).format(lastUsedAt);

  return t('devices.lastUsed', { date });
}
