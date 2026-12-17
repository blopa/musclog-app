import { useTranslation } from 'react-i18next';

import { useSettings } from '@/hooks/useSettings';

export function useDisplayName(fullName: string | null | undefined): string {
  const { t } = useTranslation();
  const { guestUsername } = useSettings();

  return fullName || guestUsername || t('common.guest');
}
