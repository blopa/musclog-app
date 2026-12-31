import MaterialIcons from '@react-native-vector-icons/material-icons/static';
import { format } from 'date-fns';
import { GenericCard } from 'platework/src/components/GenericCard';
import { MenuButton } from 'platework/src/components/MenuButton';
import { SkeletonLoader } from 'platework/src/components/SkeletonLoader';
import { type ComponentType, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, Text, View } from 'react-native';

import { BottomPopUpMenu, type BottomPopUpMenuItem } from '@/components/BottomPopUpMenu';
import { LoadableContent } from '@/components/LoadableContent';
import { SETTINGS } from '@/constants/settingDefinitions';
import { useSnackbar } from '@/context/SnackbarContext';
import { type AskToContinue, restoreDatabase } from '@/database/importDb';
import {
  type BackupFileMeta,
  deleteBackup,
  exportPortableRecoveryPoint,
  getStoredBackups,
} from '@/database/preMigrationBackup';
import { SettingsService } from '@/database/services/SettingsService';
import {
  convertSqliteBackupToJson,
  exportSqliteBackupAsJsonFile,
} from '@/database/sqliteBackupConvert';
import { useKeepScreenAwake } from '@/hooks/useKeepScreenAwake';
import { useTheme } from '@/hooks/useTheme';
import { reloadApp } from '@/utils/app';
import { downloadFile, readFileAsStringAsync } from '@/utils/file';
import { handleError } from '@/utils/handleError';

import { ConfirmationModal } from './ConfirmationModal';
import { FullScreenModal } from './FullScreenModal';
import { RestoreConfirmationModal } from './RestoreConfirmationModal';

const ShareIcon: ComponentType<{ size: number; color: string }> = (props) => (
  <MaterialIcons name="share" {...props} />
);
const RestoreIcon: ComponentType<{ size: number; color: string }> = (props) => (
  <MaterialIcons name="restore" {...props} />
);
const DeleteIcon: ComponentType<{ size: number; color: string }> = (props) => (
  <MaterialIcons name="delete" {...props} />
);

type LocalBackupsModalProps = {
  visible: boolean;
  onClose: () => void;
};

export function LocalBackupsModal({ visible, onClose }: LocalBackupsModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();

  const [backups, setBackups] = useState<BackupFileMeta[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedBackup, setSelectedBackup] = useState<BackupFileMeta | null>(null);
  const [showMenu, setShowMenu] = useState(false);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [restoreModalVisible, setRestoreModalVisible] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  useKeepScreenAwake('local-backups-processing', isProcessing);
  const [requireExportEncryption, setRequireExportEncryption] = useState(true);
  const [databaseFailedToInitiate, setDatabaseFailedToInitiate] = useState(false);

  const fetchBackups = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await getStoredBackups();
      setBackups(data);

      try {
        const requireExportSetting = await SettingsService.get(SETTINGS.requireExportEncryption);
        setRequireExportEncryption(requireExportSetting);
        setDatabaseFailedToInitiate(false);
      } catch (settingsError) {
        console.error('Failed to get settings, treating as disabled:', settingsError);
        setDatabaseFailedToInitiate(true);
        setRequireExportEncryption(false);
      }
    } catch (error) {
      handleError(error, 'LocalBackupsModal.fetchBackups');
      setDatabaseFailedToInitiate(true);
      setRequireExportEncryption(false);
      setBackups([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!visible) {
      return;
    }

    const run = () => {
      void fetchBackups();
    };

    run();
  }, [visible, fetchBackups]);

  const handleItemPress = (backup: BackupFileMeta) => {
    setSelectedBackup(backup);
    setShowMenu(true);
  };

  const handleExport = async () => {
    if (!selectedBackup) {
      return;
    }

    setShowMenu(false);
    try {
      if (selectedBackup.format === 'sqlite') {
        const jsonUri = await exportSqliteBackupAsJsonFile(selectedBackup);
        await downloadFile(jsonUri, jsonUri.split('/').pop());
      } else {
        const jsonUri = await exportPortableRecoveryPoint(selectedBackup.uri);
        await downloadFile(jsonUri, selectedBackup.uri.split('/').pop());
      }
    } catch (error) {
      console.error('Export failed:', error);
      showSnackbar('error', t('settings.advancedSettings.exportFailedMessage'));
    }
  };

  const handleRestore = () => {
    setShowMenu(false);
    setRestoreModalVisible(true);
  };

  const handleConfirmRestore = async (askToContinue: AskToContinue) => {
    if (!selectedBackup) {
      return;
    }

    setIsProcessing(true);
    try {
      const content =
        selectedBackup.format === 'sqlite'
          ? await convertSqliteBackupToJson(selectedBackup)
          : await readFileAsStringAsync(selectedBackup.uri);

      if (!(await restoreDatabase(content, { askToContinue }))) {
        return;
      }

      showSnackbar('success', t('settings.advancedSettings.restoreConfirm.success'));
      setRestoreModalVisible(false);
      // eslint-disable-next-line @typescript-eslint/no-misused-promises
      setTimeout(async () => {
        await reloadApp();
      }, 1500);
    } catch (error) {
      handleError(error, 'LocalBackupsModal.handleConfirmRestore', {
        snackbarMessage: t('settings.advancedSettings.importFailedMessage'),
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDelete = () => {
    setShowMenu(false);
    setDeleteModalVisible(true);
  };

  const handleConfirmDelete = async () => {
    if (!selectedBackup) {
      return;
    }

    setIsProcessing(true);
    try {
      await deleteBackup(selectedBackup.uri);
      await fetchBackups();
      setDeleteModalVisible(false);
    } catch (error) {
      console.error('Delete failed:', error);
      showSnackbar('error', t('common.deleteFailed'));
    } finally {
      setIsProcessing(false);
    }
  };

  const canExport = !requireExportEncryption || databaseFailedToInitiate;

  const backupTitle = (backup: BackupFileMeta) => {
    if (backup.reason === 'exercise-catalogue') {
      return t('settings.advancedSettings.localBackups.exerciseCatalogueBackup');
    }

    if (backup.reason === 'cycle-encryption') {
      return t('settings.advancedSettings.localBackups.cycleEncryptionBackup');
    }

    if (backup.reason === 'pre-restore') {
      return t('settings.advancedSettings.localBackups.preRestoreBackup');
    }

    if (backup.fromVersion !== null && backup.toVersion !== null) {
      return t('settings.advancedSettings.localBackups.backupFromTo', {
        from: backup.fromVersion,
        to: backup.toVersion,
      });
    }

    return t('settings.advancedSettings.localBackups.automaticBackup');
  };

  const menuItems: BottomPopUpMenuItem[] = [
    {
      icon: ShareIcon,
      iconColor: canExport ? theme.colors.text.primary : theme.colors.text.tertiary,
      title: t('settings.advancedSettings.localBackups.export'),
      description: canExport ? '' : t('settings.advancedSettings.localBackups.exportDisabled'),
      onPress: canExport ? handleExport : () => {},
    },
    {
      icon: RestoreIcon,
      iconColor: theme.colors.text.primary,
      title: t('settings.advancedSettings.localBackups.restore'),
      description: '',
      onPress: handleRestore,
    },
    {
      icon: DeleteIcon,
      iconColor: theme.colors.status.error50,
      title: t('settings.advancedSettings.localBackups.delete'),
      description: '',
      onPress: handleDelete,
    },
  ];

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('settings.advancedSettings.localBackups.title')}
    >
      <ScrollView className="mt-6 px-4">
        <LoadableContent
          isLoading={isLoading}
          loading={
            <View className="gap-4">
              {[1, 2, 3].map((i) => (
                <SkeletonLoader
                  key={i}
                  height={80}
                  width="100%"
                  borderRadius={theme.borderRadius.lg}
                />
              ))}
            </View>
          }
          content={backups.length > 0 ? backups : null}
          empty={
            <View className="items-center justify-center py-12">
              <MaterialIcons name="backup" size={48} color={theme.colors.text.tertiary} />
              <Text className="mt-4 text-base font-medium text-text-secondary">
                {t('settings.advancedSettings.localBackups.noBackups')}
              </Text>
              <Text className="mt-2 text-center text-sm text-text-tertiary">
                {t('settings.advancedSettings.localBackups.noBackupsDesc')}
              </Text>
            </View>
          }
        >
          {(list) => (
            <View className="gap-3">
              {list.map((backup) => (
                <GenericCard
                  key={backup.uri}
                  variant="flat"
                  isPressable
                  onPress={() => handleItemPress(backup)}
                >
                  <View className="flex-row items-center justify-between p-4">
                    <View className="flex-1 gap-1">
                      <Text className="text-base font-semibold text-text-primary">
                        {backupTitle(backup)}
                      </Text>
                      <Text className="text-sm text-text-secondary">
                        {t('settings.advancedSettings.localBackups.backupDate', {
                          date: format(new Date(backup.createdAt), 'PPPp'),
                        })}
                      </Text>
                    </View>
                    <MenuButton
                      accessibilityLabel={t('common.a11y.moreOptions')}
                      onPress={() => handleItemPress(backup)}
                    />
                  </View>
                </GenericCard>
              ))}
            </View>
          )}
        </LoadableContent>
      </ScrollView>

      <BottomPopUpMenu
        visible={showMenu}
        onClose={() => setShowMenu(false)}
        title={t('settings.advancedSettings.localBackups.title')}
        items={menuItems}
      />

      <ConfirmationModal
        visible={deleteModalVisible}
        onClose={() => setDeleteModalVisible(false)}
        onConfirm={handleConfirmDelete}
        title={t('settings.advancedSettings.localBackups.deleteConfirmTitle')}
        message={t('settings.advancedSettings.localBackups.deleteConfirmMessage')}
        confirmLabel={t('common.delete')}
        variant="destructive"
        isLoading={isProcessing}
      />

      <RestoreConfirmationModal
        visible={restoreModalVisible}
        onClose={() => setRestoreModalVisible(false)}
        onConfirm={handleConfirmRestore}
        isLoading={isProcessing}
      />
    </FullScreenModal>
  );
}
