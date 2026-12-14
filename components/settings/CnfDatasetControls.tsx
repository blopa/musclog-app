import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Button } from '@/components/theme/Button';
import { TextButton } from '@/components/theme/TextButton';
import { ThemedActivityIndicator } from '@/components/theme/ThemedActivityIndicator';
import { useCnfStoreState } from '@/hooks/useCnfCatalogue';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { cnfCatalogueStore } from '@/services/cnf/cnfCatalogueStore';
import { CNF_DATASET } from '@/utils/cnf/cnfDataset';
import { isCnfUpdateAvailable } from '@/utils/cnf/cnfInstall';
import { inBackground } from '@/utils/inBackground';

const download = () => inBackground(cnfCatalogueStore.download(), 'CnfDatasetControls.download');

export function CnfDatasetControls() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { formatGroupedInteger } = useFormatAppNumber();
  const { checked, installed, downloading, failure } = useCnfStoreState();

  if (!checked) {
    return null;
  }

  const updateAvailable = isCnfUpdateAvailable(installed, CNF_DATASET);
  let status: string;
  if (downloading) {
    status = t('settings.basicSettings.foodSearchCnfDownloading');
  } else if (failure) {
    status = t('settings.basicSettings.foodSearchCnfFailed');
  } else if (installed) {
    status = t('settings.basicSettings.foodSearchCnfReady', {
      count: formatGroupedInteger(installed.foodCount),
    });
  } else {
    status = t('settings.basicSettings.foodSearchCnfNotDownloaded');
  }

  let actionLabel: string | null = null;
  if (!downloading && (!installed || failure)) {
    actionLabel = t(
      failure ? 'settings.basicSettings.cnfRetry' : 'settings.basicSettings.cnfDownload'
    );
  } else if (!downloading && updateAvailable) {
    actionLabel = t('settings.basicSettings.cnfUpdate');
  }

  return (
    <View className="gap-2 px-5 pb-2" testID="cnf-dataset-controls">
      <View className="flex-row items-center gap-2">
        {downloading ? (
          <ThemedActivityIndicator size="small" color={theme.colors.accent.primary} />
        ) : null}
        <Text className="min-w-0 flex-1 text-sm text-text-secondary">{status}</Text>
      </View>
      {updateAvailable && !downloading ? (
        <Text className="text-xs text-text-tertiary">
          {t('settings.basicSettings.foodSearchCnfUpdateAvailable')}
        </Text>
      ) : null}
      {actionLabel ? (
        <Button label={actionLabel} onPress={download} size="sm" variant="outline" width="full" />
      ) : null}
      {installed && !downloading ? (
        <TextButton
          label={t('settings.basicSettings.cnfRemove')}
          tone="danger"
          onPress={() => inBackground(cnfCatalogueStore.remove(), 'CnfDatasetControls.remove')}
        />
      ) : null}
    </View>
  );
}
