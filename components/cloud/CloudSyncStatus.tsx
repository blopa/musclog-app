import { AlertTriangle, CheckCircle2, Clock, RefreshCw } from 'lucide-react-native';
import { InfoCard } from 'platework/src/components/InfoCard';
import { TextButton } from 'platework/src/components/TextButton';
import { useIsCramped } from 'platework/src/hooks/useIsCramped';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';

import { SUPPORT_EMAIL } from '@/constants/misc';
import { useCloudDates } from '@/hooks/useCloudDates';
import { useIsCloudSyncing } from '@/hooks/useCloudState';
import { useTheme } from '@/hooks/useTheme';
import type { CloudState } from '@/services/cloud/cloudState';
import { RETENTION_DAYS } from '@/utils/cloud/apiContract';

type CloudSyncStatusProps = {
  state: CloudState;
  deletedOn: number | null;
  onSync: () => void;
};

function Problem({ state, deletedOn }: Pick<CloudSyncStatusProps, 'state' | 'deletedOn'>) {
  const { t } = useTranslation();
  const { formatDay } = useCloudDates();

  if (state.hasLapsed) {
    return (
      <InfoCard
        variant="warning"
        icon={AlertTriangle}
        label={t('cloud.status.lapsed')}
        message={
          deletedOn === null
            ? t('cloud.status.lapsedBodyNoDate', { count: RETENTION_DAYS })
            : t('cloud.status.lapsedBody', { date: formatDay(deletedOn) })
        }
        expandable={false}
      />
    );
  }

  switch (state.push) {
    case 'full':
      return (
        <InfoCard
          variant="warning"
          icon={AlertTriangle}
          label={t('cloud.status.full')}
          message={t('cloud.status.fullBody', { email: SUPPORT_EMAIL })}
          expandable={false}
        />
      );
    case 'paused':
      return (
        <InfoCard
          variant="neutral"
          icon={Clock}
          label={t('cloud.status.paused')}
          message={t('cloud.status.pausedBody')}
          expandable={false}
        />
      );
    case 'stored':
      return null;
  }
}

function StatusIcon({ isSyncing, isUpToDate }: { isSyncing: boolean; isUpToDate: boolean }) {
  const { colors, iconSize } = useTheme();

  if (isSyncing) {
    return <ActivityIndicator color={colors.accent.primary} />;
  }

  return isUpToDate ? (
    <CheckCircle2 size={iconSize.md} color={colors.accent.primary} />
  ) : (
    <Clock size={iconSize.md} color={colors.text.secondary} />
  );
}

export function CloudSyncStatus({ state, deletedOn, onSync }: CloudSyncStatusProps) {
  const { t } = useTranslation();
  const { formatMoment } = useCloudDates();
  const isSyncing = useIsCloudSyncing();
  const isCramped = useIsCramped();
  const lastSynced =
    state.lastSyncedAt === null
      ? t('cloud.status.notYet')
      : t('cloud.status.lastSynced', { date: formatMoment(state.lastSyncedAt) });
  const isUpToDate = state.lastSyncedAt !== null && state.push === 'stored';
  const { headline, detail } = describe();

  function describe(): { headline: string; detail?: string } {
    if (isSyncing) {
      return state.lastSyncedAt === null
        ? { headline: t('cloud.status.firstSync'), detail: t('cloud.status.firstSyncBody') }
        : { headline: t('cloud.status.syncing'), detail: lastSynced };
    }

    return isUpToDate
      ? { headline: t('cloud.status.upToDate'), detail: lastSynced }
      : { headline: lastSynced };
  }

  return (
    <View className="gap-4">
      <Problem state={state} deletedOn={deletedOn} />
      {state.hasLapsed ? null : (
        <SkinBox className="gap-2 rounded-card border border-border-light bg-bg-card px-4 pb-1 pt-4">
          <View className="flex-row items-center gap-3" accessibilityLiveRegion="polite">
            {isCramped ? null : <StatusIcon isSyncing={isSyncing} isUpToDate={isUpToDate} />}
            <View className="min-w-0 flex-1 gap-1">
              <Text className="text-lg font-bold text-text-primary">{headline}</Text>
              {detail ? <Text className="text-sm text-text-secondary">{detail}</Text> : null}
            </View>
          </View>
          <TextButton
            label={t('cloud.status.syncNow')}
            icon={RefreshCw}
            disabled={isSyncing}
            onPress={onSync}
          />
        </SkinBox>
      )}
    </View>
  );
}
