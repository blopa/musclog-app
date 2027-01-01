import { useTranslation } from 'react-i18next';

import { useCloudDates } from '@/hooks/useCloudDates';
import { useCloudState, useIsCloudSyncing } from '@/hooks/useCloudState';
import { hasNewAccess, needsCloudConsent, needsCloudUpdate } from '@/services/cloud/cloudState';

export function useCloudSummary(): string {
  const { t } = useTranslation();
  const { formatMoment } = useCloudDates();
  const state = useCloudState();
  const isSyncing = useIsCloudSyncing();

  if (!state) {
    return t('cloud.row.off');
  }

  if (state.hasLapsed) {
    return t('cloud.row.lapsed');
  }

  if (needsCloudUpdate(state)) {
    return t('cloud.row.needsUpdate');
  }

  if (needsCloudConsent(state)) {
    return t('cloud.row.needsConsent');
  }

  if (hasNewAccess(state)) {
    return t('cloud.row.newAccess');
  }

  if (isSyncing) {
    return t('cloud.row.syncing');
  }

  return state.lastSyncedAt === null
    ? t('cloud.row.on')
    : t('cloud.row.synced', { date: formatMoment(state.lastSyncedAt) });
}
