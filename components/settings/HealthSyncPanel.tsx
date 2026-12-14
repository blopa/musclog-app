import { formatDistanceToNow } from 'date-fns';
import { Layers, RefreshCw, ShieldCheck, TriangleAlert } from 'lucide-react-native';
import { type ReactNode, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Platform, Text, View } from 'react-native';

import { SettingsCard } from '@/components/cards/SettingsCard';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { Button } from '@/components/theme/Button';
import { ListGroup } from '@/components/theme/ListGroup';
import { useDateFnsLocale } from '@/hooks/useDateFnsLocale';
import { useHealthConnectPermissions } from '@/hooks/useHealthConnectPermissions';
import { useSyncTracking } from '@/hooks/useSyncTracking';
import { useTheme } from '@/hooks/useTheme';
import { getHealthHistoryLimit, type HealthHistoryLimit } from '@/services/healthHistoryLimit';
import { openHealthConnectInstall } from '@/utils/healthConnectInstall';
import { getHealthSyncFreshness } from '@/utils/healthSyncFreshness';
import { inBackground } from '@/utils/inBackground';

type HelpKind = 'manage' | 'doubleCounting';

const isIos = Platform.OS === 'ios';
const platformKey = isIos ? 'Ios' : 'Android';

function Notice({ children }: { children: ReactNode }) {
  const theme = useTheme();

  return (
    <View className="flex-row items-start gap-2 px-1">
      <TriangleAlert size={theme.iconSize.sm} color={theme.colors.status.warning} />
      <Text className="flex-1 text-sm" style={{ color: theme.colors.text.secondary }}>
        {children}
      </Text>
    </View>
  );
}

/**
 * What the in-app switches cannot show on their own: when the last sync ran, how to fix access in
 * the phone's own health app, and what turning sync off does and does not undo. Both systems keep
 * the real permission list outside the app, so this panel points there instead of faking one.
 */
export function HealthSyncPanel() {
  const theme = useTheme();
  const { t } = useTranslation();
  const dateFnsLocale = useDateFnsLocale();
  const { syncNow, isSyncing, lastSyncTime } = useSyncTracking();
  const {
    hasAllPermissions,
    hasAnyPermission,
    isAvailable,
    openSettings,
    openDataManagement,
    permissionPromptLocked,
    needsHealthConnectInstall,
  } = useHealthConnectPermissions();
  const [helpKind, setHelpKind] = useState<HelpKind | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [historyLimit, setHistoryLimit] = useState<HealthHistoryLimit>({
    limited: false,
    earliestMs: null,
  });

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!isIos) {
      return;
    }

    inBackground(
      getHealthHistoryLimit().then(setHistoryLimit),
      'HealthSyncPanel.getHealthHistoryLimit'
    );
  }, []);

  const freshness = getHealthSyncFreshness(lastSyncTime, Math.max(nowMs, lastSyncTime));
  const healthApp = t(`settings.basicSettings.healthSync.app${platformKey}`);

  const lastSyncedLabel =
    freshness.kind === 'never'
      ? t('settings.basicSettings.healthSync.neverSynced')
      : t('settings.basicSettings.healthSync.lastSynced', {
          time: formatDistanceToNow(freshness.atMs, { addSuffix: true, locale: dateFnsLocale }),
        });

  const handleManageAccess = () => {
    if (isIos) {
      setHelpKind('manage');
      return;
    }

    inBackground(
      needsHealthConnectInstall ? openHealthConnectInstall() : openSettings(),
      'HealthSyncPanel.manageAccess'
    );
  };

  const handleHelpConfirm = async () => {
    if (isIos) {
      await Linking.openSettings();
      return;
    }

    await openDataManagement();
  };

  const showMissingAccess = !isIos && isAvailable && hasAnyPermission && !hasAllPermissions;

  return (
    <View className="mt-3 gap-3">
      {needsHealthConnectInstall ? (
        <>
          <Notice>{t('settings.basicSettings.healthSync.installBody')}</Notice>
          <Button
            label={t('settings.basicSettings.healthSync.installHealthConnect')}
            onPress={() => inBackground(openHealthConnectInstall(), 'HealthSyncPanel.install')}
            variant="secondary"
            size="sm"
            width="full"
          />
        </>
      ) : null}

      {permissionPromptLocked ? (
        <Notice>{t('settings.basicSettings.healthSync.promptLocked')}</Notice>
      ) : null}

      {showMissingAccess && !permissionPromptLocked ? (
        <Notice>{t('settings.basicSettings.healthSync.missingAccess')}</Notice>
      ) : null}

      {isIos && historyLimit.limited ? (
        <Notice>
          {t('settings.basicSettings.healthSync.limitedHistory', {
            date:
              historyLimit.earliestMs === null
                ? ''
                : new Date(historyLimit.earliestMs).toLocaleDateString(dateFnsLocale.code),
          })}
        </Notice>
      ) : null}

      <View className="gap-1 px-1">
        <Text className="text-sm font-medium" style={{ color: theme.colors.text.primary }}>
          {lastSyncedLabel}
        </Text>
        {freshness.kind === 'synced' && freshness.stale ? (
          <Text className="text-xs" style={{ color: theme.colors.text.secondary }}>
            {t('settings.basicSettings.healthSync.staleHint')}
          </Text>
        ) : null}
      </View>

      <Button
        label={
          isSyncing ? t('settings.basicSettings.syncing') : t('settings.basicSettings.syncNow')
        }
        onPress={() => inBackground(syncNow(), 'HealthSyncPanel.syncNow')}
        icon={RefreshCw}
        variant="secondary"
        size="sm"
        width="full"
        loading={isSyncing}
      />

      {!isIos ? (
        <Text className="px-1 text-xs" style={{ color: theme.colors.text.tertiary }}>
          {t('settings.basicSettings.healthSync.batteryTip')}
        </Text>
      ) : null}

      <ListGroup>
        <SettingsCard
          title={t('settings.basicSettings.healthSync.manageAccess')}
          subtitle={t(`settings.basicSettings.healthSync.manageAccessSubtitle${platformKey}`)}
          onPress={handleManageAccess}
          icon={<ShieldCheck size={theme.iconSize.xl} color={theme.colors.text.primary} />}
        />
        <SettingsCard
          title={t('settings.basicSettings.healthSync.doubleCounting')}
          subtitle={t('settings.basicSettings.healthSync.doubleCountingSubtitle')}
          onPress={() => setHelpKind('doubleCounting')}
          icon={<Layers size={theme.iconSize.xl} color={theme.colors.text.primary} />}
        />
      </ListGroup>

      {isIos ? (
        <Text className="px-1 text-xs" style={{ color: theme.colors.text.tertiary }}>
          {t('settings.basicSettings.healthSync.iosEmptyHint')}
        </Text>
      ) : null}

      <Text className="px-1 text-xs" style={{ color: theme.colors.text.tertiary }}>
        {t(`settings.basicSettings.healthSync.pauseVsRevoke${platformKey}`, { app: healthApp })}
      </Text>

      <ConfirmationModal
        visible={helpKind !== null}
        onClose={() => setHelpKind(null)}
        onConfirm={handleHelpConfirm}
        title={t(`settings.basicSettings.healthSync.help.${helpKind ?? 'manage'}.title`)}
        message={t(
          `settings.basicSettings.healthSync.help.${helpKind ?? 'manage'}.body${platformKey}`
        )}
        confirmLabel={t(`settings.basicSettings.healthSync.help.confirm${platformKey}`)}
        cancelLabel={t('common.close')}
        scrollable
      />
    </View>
  );
}
