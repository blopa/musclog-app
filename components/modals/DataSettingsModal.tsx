import * as LocalAuthentication from 'expo-local-authentication';
import {
  Activity,
  AlertTriangle,
  Apple,
  Bluetooth,
  CalendarCheck,
  ChevronRight,
  Coffee,
  Database,
  Download,
  Dumbbell,
  FileUp,
  Flag,
  HardDrive,
  Lock,
  MessageSquare,
  ScanLine,
  Target,
  TrendingUp,
  Upload,
  Utensils,
} from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { LegalLinksCard } from '@/components/cards/LegalLinksCard';
import { SettingsCard } from '@/components/cards/SettingsCard';
import { SkinBox, useSkinInk } from '@/components/skin/SkinBox';
import { Button } from '@/components/theme/Button';
import { CheckRadioBox } from '@/components/theme/CheckRadioBox';
import { ListGroup } from '@/components/theme/ListGroup';
import { SectionLabel } from '@/components/theme/SectionLabel';
import { TextInput } from '@/components/theme/TextInput';
import { ToggleInput } from '@/components/theme/ToggleInput';
import { APP_LOCK_SCOPES } from '@/constants/settings';
import { useAppLock } from '@/context/AppLockContext';
import { useDebouncedSettings } from '@/hooks/useDebouncedSettings';
import { useKeepScreenAwake } from '@/hooks/useKeepScreenAwake';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { isStorageUsageSupported } from '@/services/storageUsage';
import { clearAllAppData } from '@/utils/clearAppData';
import { authenticateForDangerousAction } from '@/utils/dangerousActionAuth';
import { exportDatabase, importDatabase } from '@/utils/file';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';

import { BleWorkoutDataModal } from './BleWorkoutDataModal';
import { CenteredModal } from './CenteredModal';
import { ConfirmationModal } from './ConfirmationModal';
import {
  ChatMessageDataModal,
  ExerciseDataModal,
  FoodDataModal,
  FoodPortionDataModal,
  MealDataModal,
  NutritionCheckinDataModal,
  NutritionGoalDataModal,
  NutritionLogModal,
  UserMetricDataModal,
  WorkoutLogDataModal,
  WorkoutTemplateDataModal,
} from './dataLogModals';
import { FullScreenModal } from './FullScreenModal';
import { LocalBackupsModal } from './LocalBackupsModal';
import { OpticalTransferModal } from './OpticalTransferModal';
import { StorageUsageModal } from './StorageUsageModal';
import { WorkoutImportModal } from './WorkoutImportModal';

type AdvancedDataModalProps = {
  visible: boolean;
  onClose: () => void;
};

export function DataSettingsModal({ visible, onClose }: AdvancedDataModalProps) {
  const theme = useTheme();
  const errorInk = useSkinInk('error');
  const { t } = useTranslation();
  const { isLocked, unlock } = useAppLock();
  const hasLockedArea = APP_LOCK_SCOPES.some((scope) => isLocked(scope));

  const requireUnlockedArea = useCallback(
    async (onUnlocked: () => void) => {
      if (!hasLockedArea) {
        onUnlocked();
        return;
      }

      if (await unlock()) {
        onUnlocked();
      }
    },
    [hasLockedArea, unlock]
  );

  const {
    requireExportEncryption: debouncedRequireExportEncryption,
    advancedDataManagement: debouncedAdvancedDataManagement,
    flushAllPendingChanges,
    handleChange,
  } = useDebouncedSettings(500);

  useEffect(() => {
    if (!visible) {
      inBackground(flushAllPendingChanges(), 'DataSettingsModal.flushAllPendingChanges');
    }
  }, [visible, flushAllPendingChanges]);

  const [exportModalVisible, setExportModalVisible] = useState(false);
  const [importModalVisible, setImportModalVisible] = useState(false);
  const [encryptionPhrase, setEncryptionPhraseValue] = useState('');
  const [encryptionPhraseError, setEncryptionPhraseError] = useSubModalState<string | null>(
    exportModalVisible,
    null
  );
  const setEncryptionPhrase = (value: string) => {
    setEncryptionPhraseValue(value);
    setEncryptionPhraseError(null);
  };

  const [decryptionPhrase, setDecryptionPhrase] = useState('');
  const [includeDeletedRecords, setIncludeDeletedRecords] = useState(true);
  const [loading, setLoading] = useState(false);
  useKeepScreenAwake('data-settings-transfer', loading);
  const [localBackupsModalVisible, setLocalBackupsModalVisible] = useState(false);
  const [opticalTransferVisible, setOpticalTransferVisible] = useSubModalVisibility(visible);
  const [workoutImportVisible, setWorkoutImportVisible] = useSubModalVisibility(visible);
  const [storageVisible, setStorageVisible] = useSubModalVisibility(visible);

  const [disableEncryptionModalVisible, setDisableEncryptionModalVisible] = useState(false);
  const [disableEncryptionConfirmText, setDisableEncryptionConfirmText] = useState('');

  const [advancedDataConfirmModalVisible, setAdvancedDataConfirmModalVisible] = useState(false);
  const [clearAppDataModalVisible, setClearAppDataModalVisible] = useState(false);

  const handleExportConfirm = useCallback(async () => {
    if (debouncedRequireExportEncryption && !encryptionPhrase.trim()) {
      setEncryptionPhraseError(t('settings.advancedSettings.encryptionPhraseRequired'));
      return;
    }

    if (hasLockedArea) {
      const unlocked = await unlock();
      if (!unlocked) {
        return;
      }
    }

    setLoading(true);
    try {
      await exportDatabase(encryptionPhrase || undefined, { includeDeletedRecords });
      setExportModalVisible(false);
      setEncryptionPhraseValue('');
      setIncludeDeletedRecords(true);
    } catch (err) {
      handleError(err, 'AdvancedSettingsModal.handleExportConfirm', {
        snackbarMessage: t('settings.advancedSettings.exportFailedMessage'),
      });
    } finally {
      setLoading(false);
    }
  }, [
    encryptionPhrase,
    includeDeletedRecords,
    debouncedRequireExportEncryption,
    hasLockedArea,
    unlock,
    t,
    setEncryptionPhraseError,
    setEncryptionPhraseValue,
  ]);

  const handleImportConfirm = useCallback(async () => {
    setLoading(true);
    try {
      await importDatabase(decryptionPhrase || undefined);
      setImportModalVisible(false);
      setDecryptionPhrase('');
    } catch (err) {
      handleError(err, 'AdvancedSettingsModal.handleImportConfirm', {
        snackbarMessage: t('settings.advancedSettings.importFailedMessage'),
      });
    } finally {
      setLoading(false);
    }
  }, [decryptionPhrase, t]);

  const handleClearAppDataConfirm = useCallback(async () => {
    const authenticated = await authenticateForDangerousAction(
      t('settings.advancedSettings.clearAppDataAuthPrompt'),
      'DataSettingsModal.handleClearAppDataConfirm'
    );

    if (!authenticated) {
      return;
    }

    setLoading(true);
    try {
      await clearAllAppData();
    } catch (err) {
      handleError(err, 'DataSettingsModal.handleClearAppDataConfirm', {
        snackbarMessage: t('settings.advancedSettings.clearAppDataFailedMessage'),
      });
    } finally {
      setLoading(false);
    }
  }, [t]);

  const onRequireExportEncryptionToggle = useCallback(
    async (value: boolean) => {
      if (!value && debouncedRequireExportEncryption) {
        try {
          const hasHardware = await LocalAuthentication.hasHardwareAsync();
          const isEnrolled = await LocalAuthentication.isEnrolledAsync();

          if (hasHardware && isEnrolled) {
            const result = await LocalAuthentication.authenticateAsync({
              promptMessage: t('settings.advancedSettings.biometricAuthPrompt'),
            });

            if (result.success) {
              handleChange('requireExportEncryption', false);
              return;
            } else if (
              result.error === 'user_cancel' ||
              result.error === 'app_cancel' ||
              result.error === 'system_cancel'
            ) {
              return;
            }
          }
        } catch (error) {
          handleError(error, 'AdvancedSettingsModal.onValueChange.biometrics');
        }

        setDisableEncryptionModalVisible(true);
      } else {
        handleChange('requireExportEncryption', value);
      }
    },
    [debouncedRequireExportEncryption, t, handleChange]
  );

  const onAdvancedDataManagementToggle = useCallback(
    async (value: boolean) => {
      if (value && !debouncedAdvancedDataManagement) {
        setAdvancedDataConfirmModalVisible(true);
      } else {
        handleChange('advancedDataManagement', value);
      }
    },
    [debouncedAdvancedDataManagement, handleChange]
  );

  const onAdvancedDataManagementConfirmed = useCallback(async () => {
    setAdvancedDataConfirmModalVisible(false);
    try {
      const level = await LocalAuthentication.getEnrolledLevelAsync();

      if (level !== LocalAuthentication.SecurityLevel.NONE) {
        const result = await LocalAuthentication.authenticateAsync({
          promptMessage: t('settings.advancedSettings.biometricAuthPrompt'),
        });

        if (result.success) {
          handleChange('advancedDataManagement', true);
        }

        return;
      }
    } catch (error) {
      handleError(error, 'DataSettingsModal.onAdvancedDataManagementConfirmed.biometrics');
      return;
    }

    handleChange('advancedDataManagement', true);
  }, [t, handleChange]);

  const [showFoodDataModal, setShowFoodDataModal] = useState(false);
  const [showNutritionLogsModal, setShowNutritionLogsModal] = useState(false);
  const [showMealsModal, setShowMealsModal] = useState(false);
  const [showPortionsModal, setShowPortionsModal] = useState(false);
  const [showWorkoutsModal, setShowWorkoutsModal] = useState(false);
  const [showWorkoutLogsModal, setShowWorkoutLogsModal] = useState(false);
  const [showMetricsModal, setShowMetricsModal] = useState(false);
  const [showExercisesModal, setShowExercisesModal] = useState(false);
  const [showNutritionGoalsModal, setShowNutritionGoalsModal] = useState(false);
  const [showNutritionCheckinsModal, setShowNutritionCheckinsModal] = useState(false);
  const [showChatMessagesModal, setShowChatMessagesModal] = useState(false);
  const [showBleWorkoutDataModal, setShowBleWorkoutDataModal] = useState(false);

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('settings.advancedSettings.title')}
    >
      <View className="gap-6 px-4 py-6" style={{ minHeight: '100%' }}>
        <View>
          <SectionLabel className="mb-2 px-1">
            {t('settings.advancedSettings.dataPortability')}
          </SectionLabel>
          <Text className="mb-3 px-1 text-sm text-text-secondary">
            {t('settings.advancedSettings.backupReminder')}
          </Text>
          <ListGroup>
            <SettingsCard
              icon={<Upload size={theme.iconSize.xl} color={theme.colors.accent.primary} />}
              title={t('settings.advancedSettings.exportFitnessData')}
              subtitle={t('settings.advancedSettings.exportFitnessDataSubtitle')}
              onPress={() => {
                setIncludeDeletedRecords(true);
                setExportModalVisible(true);
              }}
            />
            <SettingsCard
              icon={<Database size={theme.iconSize.xl} color={theme.colors.accent.primary} />}
              title={t('settings.advancedSettings.manageLocalBackups')}
              subtitle={t('settings.advancedSettings.manageLocalBackupsSubtitle')}
              onPress={() => void requireUnlockedArea(() => setLocalBackupsModalVisible(true))}
            />
            {isStorageUsageSupported() ? (
              <SettingsCard
                icon={<HardDrive size={theme.iconSize.xl} color={theme.colors.accent.primary} />}
                title={t('settings.advancedSettings.storage.title')}
                subtitle={t('settings.advancedSettings.storageSubtitle')}
                onPress={() => setStorageVisible(true)}
              />
            ) : null}
            <SettingsCard
              icon={<Download size={theme.iconSize.xl} color={theme.colors.accent.primary} />}
              title={t('settings.advancedSettings.importFitnessData')}
              subtitle={t('settings.advancedSettings.importFitnessDataSubtitle')}
              onPress={() => setImportModalVisible(true)}
            />
            <SettingsCard
              icon={<ScanLine size={theme.iconSize.xl} color={theme.colors.accent.primary} />}
              title={t('settings.advancedSettings.opticalTransfer')}
              subtitle={t('settings.advancedSettings.opticalTransferSubtitle')}
              onPress={() => void requireUnlockedArea(() => setOpticalTransferVisible(true))}
            />
            <SettingsCard
              icon={<FileUp size={theme.iconSize.xl} color={theme.colors.accent.primary} />}
              title={t('workoutImport.entry.title')}
              subtitle={t('workoutImport.entry.subtitle')}
              onPress={() => setWorkoutImportVisible(true)}
            />
          </ListGroup>
          <View className="mt-4" />
          <ToggleInput
            items={[
              {
                key: 'require-export-encryption',
                label: t('settings.advancedSettings.requireExportEncryption'),
                subtitle: t('settings.advancedSettings.requireExportEncryptionSubtitle'),
                icon: (
                  <View
                    style={{
                      width: theme.size['10'],
                      height: theme.size['10'],
                      borderRadius: theme.borderRadius.sm,
                      backgroundColor: theme.colors.status.error20,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Lock size={theme.iconSize.xl} color={theme.colors.status.error} />
                  </View>
                ),
                value: debouncedRequireExportEncryption,
                // eslint-disable-next-line @typescript-eslint/no-misused-promises
                onValueChange: onRequireExportEncryptionToggle,
              },
            ]}
          />
        </View>

        <View>
          <SectionLabel className="mb-2 px-1">{t('bleWorkoutData.sectionTitle')}</SectionLabel>
          <ListGroup>
            <SettingsCard
              icon={<Bluetooth size={theme.iconSize.xl} color={theme.colors.accent.primary} />}
              title={t('bleWorkoutData.title')}
              subtitle={t('bleWorkoutData.subtitle')}
              onPress={() => setShowBleWorkoutDataModal(true)}
            />
          </ListGroup>
        </View>

        <View>
          <ToggleInput
            items={[
              {
                key: 'advanced-data-management',
                label: t('settings.advancedSettings.enableAdvancedDataManagement'),
                subtitle: t('settings.advancedSettings.enableAdvancedDataManagementSubtitle'),
                icon: (
                  <View
                    style={{
                      width: theme.size['10'],
                      height: theme.size['10'],
                      borderRadius: theme.borderRadius.sm,
                      backgroundColor: theme.colors.status.error20,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <AlertTriangle size={theme.iconSize.xl} color={theme.colors.status.error} />
                  </View>
                ),
                value: debouncedAdvancedDataManagement,
                // eslint-disable-next-line @typescript-eslint/no-misused-promises
                onValueChange: onAdvancedDataManagementToggle,
              },
            ]}
          />
        </View>

        {debouncedAdvancedDataManagement ? (
          <View>
            <SectionLabel className="mb-2 px-1">
              {t('settings.advancedSettings.dataManagement')}
            </SectionLabel>
            <ListGroup>
              <SettingsCard
                icon={<Utensils size={theme.iconSize.xl} color={theme.colors.accent.primary} />}
                title={t('settings.advancedSettings.manageFoodData')}
                subtitle={t('settings.advancedSettings.manageFoodDataSubtitle')}
                onPress={() => setShowFoodDataModal(true)}
                rightIcon={
                  <ChevronRight size={theme.iconSize.lg} color={theme.colors.text.tertiary} />
                }
              />
              <SettingsCard
                icon={<Apple size={theme.iconSize.xl} color={theme.colors.accent.primary} />}
                title={t('settings.advancedSettings.manageNutritionLogsData')}
                subtitle={t('settings.advancedSettings.manageNutritionLogsDataSubtitle')}
                onPress={() => setShowNutritionLogsModal(true)}
                rightIcon={
                  <ChevronRight size={theme.iconSize.lg} color={theme.colors.text.tertiary} />
                }
              />
              <SettingsCard
                icon={<Coffee size={theme.iconSize.xl} color={theme.colors.accent.primary} />}
                title={t('settings.advancedSettings.manageMealsData')}
                subtitle={t('settings.advancedSettings.manageMealsDataSubtitle')}
                onPress={() => setShowMealsModal(true)}
                rightIcon={
                  <ChevronRight size={theme.iconSize.lg} color={theme.colors.text.tertiary} />
                }
              />
              <SettingsCard
                icon={<Database size={theme.iconSize.xl} color={theme.colors.accent.primary} />}
                title={t('settings.advancedSettings.managePortionsData')}
                subtitle={t('settings.advancedSettings.managePortionsDataSubtitle')}
                onPress={() => setShowPortionsModal(true)}
                rightIcon={
                  <ChevronRight size={theme.iconSize.lg} color={theme.colors.text.tertiary} />
                }
              />
              <SettingsCard
                icon={<Dumbbell size={theme.iconSize.xl} color={theme.colors.accent.primary} />}
                title={t('settings.advancedSettings.manageWorkoutsData')}
                subtitle={t('settings.advancedSettings.manageWorkoutsDataSubtitle')}
                onPress={() => setShowWorkoutsModal(true)}
                rightIcon={
                  <ChevronRight size={theme.iconSize.lg} color={theme.colors.text.tertiary} />
                }
              />
              <SettingsCard
                icon={<Target size={theme.iconSize.xl} color={theme.colors.accent.primary} />}
                title={t('settings.advancedSettings.manageWorkoutsLogData')}
                subtitle={t('settings.advancedSettings.manageWorkoutsLogDataSubtitle')}
                onPress={() => setShowWorkoutLogsModal(true)}
                rightIcon={
                  <ChevronRight size={theme.iconSize.lg} color={theme.colors.text.tertiary} />
                }
              />
              <SettingsCard
                icon={<TrendingUp size={theme.iconSize.xl} color={theme.colors.accent.primary} />}
                title={t('settings.advancedSettings.manageMetricsData')}
                subtitle={t('settings.advancedSettings.manageMetricsDataSubtitle')}
                onPress={() => setShowMetricsModal(true)}
                rightIcon={
                  <ChevronRight size={theme.iconSize.lg} color={theme.colors.text.tertiary} />
                }
              />
              <SettingsCard
                icon={<Activity size={theme.iconSize.xl} color={theme.colors.accent.primary} />}
                title={t('settings.advancedSettings.manageExercisesData')}
                subtitle={t('settings.advancedSettings.manageExercisesDataSubtitle')}
                onPress={() => setShowExercisesModal(true)}
                rightIcon={
                  <ChevronRight size={theme.iconSize.lg} color={theme.colors.text.tertiary} />
                }
              />
              <SettingsCard
                icon={<Flag size={theme.iconSize.xl} color={theme.colors.accent.primary} />}
                title={t('settings.advancedSettings.manageGoalsData')}
                subtitle={t('settings.advancedSettings.manageGoalsDataSubtitle')}
                onPress={() => setShowNutritionGoalsModal(true)}
                rightIcon={
                  <ChevronRight size={theme.iconSize.lg} color={theme.colors.text.tertiary} />
                }
              />
              <SettingsCard
                icon={
                  <CalendarCheck size={theme.iconSize.xl} color={theme.colors.accent.primary} />
                }
                title={t('settings.advancedSettings.manageCheckinsData')}
                subtitle={t('settings.advancedSettings.manageCheckinsDataSubtitle')}
                onPress={() => setShowNutritionCheckinsModal(true)}
                rightIcon={
                  <ChevronRight size={theme.iconSize.lg} color={theme.colors.text.tertiary} />
                }
              />
              <SettingsCard
                icon={
                  <MessageSquare size={theme.iconSize.xl} color={theme.colors.accent.primary} />
                }
                title={t('settings.chatMessages.title')}
                subtitle={t(
                  'settings.chatMessages.subtitle',
                  'View and edit your conversation history'
                )}
                onPress={() => setShowChatMessagesModal(true)}
                rightIcon={
                  <ChevronRight size={theme.iconSize.lg} color={theme.colors.text.tertiary} />
                }
              />
            </ListGroup>
          </View>
        ) : null}

        <Text
          className="mb-2 px-5 text-xs font-semibold"
          style={{ color: theme.colors.status.error }}
        >
          {t('settings.advancedSettings.dangerZone')}
        </Text>
        <ListGroup>
          <SettingsCard
            icon={<Database size={theme.iconSize.xl} color={theme.colors.status.error} />}
            title={t('settings.advancedSettings.clearAppData')}
            subtitle={t('settings.advancedSettings.clearAppDataSubtitle')}
            titleColor={theme.colors.status.error}
            onPress={() => setClearAppDataModalVisible(true)}
          />
        </ListGroup>
        <LegalLinksCard />
      </View>

      <CenteredModal
        visible={exportModalVisible}
        onClose={() => {
          if (loading) {
            return;
          }

          setExportModalVisible(false);
          setEncryptionPhrase('');
          setIncludeDeletedRecords(true);
        }}
        title={t('settings.advancedSettings.confirmExport')}
        subtitle={`${
          debouncedRequireExportEncryption
            ? t('settings.advancedSettings.exportConfirmationSubtitleRequired')
            : t('settings.advancedSettings.exportConfirmationSubtitle')
        }\n\n${t('settings.advancedSettings.exportPhotosNotIncluded')}`}
        footer={
          <View className="flex-row" style={{ gap: theme.spacing.gap.md }}>
            <Button
              label={t('common.cancel')}
              variant="outline"
              size="sm"
              width="flex-1"
              onPress={() => {
                setExportModalVisible(false);
                setEncryptionPhrase('');
                setIncludeDeletedRecords(true);
              }}
              disabled={loading}
            />
            <Button
              label={t('common.confirm')}
              variant="accent"
              size="sm"
              width="flex-1"
              onPress={handleExportConfirm}
              disabled={loading || (debouncedRequireExportEncryption && !encryptionPhrase.trim())}
              loading={loading}
            />
          </View>
        }
      >
        <View className="gap-4">
          <TextInput
            label={
              debouncedRequireExportEncryption
                ? t('settings.advancedSettings.enterEncryptionPhraseRequired')
                : t('settings.advancedSettings.enterEncryptionPhrase')
            }
            value={encryptionPhrase}
            onChangeText={setEncryptionPhrase}
            placeholder={
              debouncedRequireExportEncryption
                ? t('settings.advancedSettings.encryptionPhrasePlaceholderRequired')
                : t('settings.advancedSettings.encryptionPhrasePlaceholder')
            }
            error={encryptionPhraseError}
            secureTextEntry
          />
          <CheckRadioBox
            label={t('settings.advancedSettings.includeDeletedRecords')}
            value={includeDeletedRecords}
            onValueChange={setIncludeDeletedRecords}
            type="checkbox"
          />
        </View>
      </CenteredModal>
      <CenteredModal
        visible={importModalVisible}
        onClose={() => {
          if (loading) {
            return;
          }

          setImportModalVisible(false);
          setDecryptionPhrase('');
        }}
        title={t('settings.advancedSettings.confirmImport')}
        subtitle={t('settings.advancedSettings.importConfirmationSubtitle')}
        footer={
          <View className="flex-row" style={{ gap: theme.spacing.gap.md }}>
            <Button
              label={t('common.cancel')}
              variant="outline"
              size="sm"
              width="flex-1"
              onPress={() => {
                setImportModalVisible(false);
                setDecryptionPhrase('');
              }}
              disabled={loading}
            />
            <Button
              label={t('common.confirm')}
              variant="accent"
              size="sm"
              width="flex-1"
              onPress={handleImportConfirm}
              disabled={loading}
              loading={loading}
            />
          </View>
        }
      >
        <View className="gap-4">
          <TextInput
            label={t('settings.advancedSettings.enterDecryptionPhrase')}
            value={decryptionPhrase}
            onChangeText={setDecryptionPhrase}
            placeholder={t('settings.advancedSettings.decryptionPhrasePlaceholder')}
            secureTextEntry
          />
        </View>
      </CenteredModal>
      <CenteredModal
        visible={disableEncryptionModalVisible}
        onClose={() => {
          setDisableEncryptionModalVisible(false);
          setDisableEncryptionConfirmText('');
        }}
        title={t('settings.advancedSettings.disableEncryptionConfirmTitle')}
        subtitle={t('settings.advancedSettings.disableEncryptionConfirmSubtitle')}
        footer={
          <View className="flex-row" style={{ gap: theme.spacing.gap.md }}>
            <Button
              label={t('common.cancel')}
              variant="outline"
              size="sm"
              width="flex-1"
              onPress={() => {
                setDisableEncryptionModalVisible(false);
                setDisableEncryptionConfirmText('');
              }}
            />
            <Button
              label={t('common.confirm')}
              variant="discard"
              size="sm"
              width="flex-1"
              onPress={() => {
                handleChange('requireExportEncryption', false);
                setDisableEncryptionModalVisible(false);
                setDisableEncryptionConfirmText('');
              }}
              disabled={
                disableEncryptionConfirmText.trim().toLowerCase() !==
                t('settings.advancedSettings.disableEncryptionConfirmPhrase').toLowerCase()
              }
            />
          </View>
        }
      >
        <View className="gap-4">
          <SkinBox
            tone="error"
            style={{
              flexDirection: 'row',
              alignItems: 'flex-start',
              gap: theme.spacing.gap.sm,
              backgroundColor: theme.colors.status.error10,
              padding: theme.spacing.padding.md,
              borderRadius: theme.borderRadius.md,
            }}
          >
            <AlertTriangle size={theme.iconSize.lg} color={errorInk ?? theme.colors.status.error} />
            <Text
              style={{
                flex: 1,
                color: errorInk ?? theme.colors.status.error,
                fontSize: theme.typography.fontSize.sm,
                lineHeight: theme.typography.fontSize.sm * 1.4,
              }}
            >
              {t('settings.advancedSettings.disableEncryptionWarning')}
            </Text>
          </SkinBox>
          <TextInput
            label={t('settings.advancedSettings.disableEncryptionInputLabel')}
            value={disableEncryptionConfirmText}
            onChangeText={setDisableEncryptionConfirmText}
            placeholder={t('settings.advancedSettings.disableEncryptionConfirmPhrase')}
          />
          <Text
            style={{
              color: theme.colors.text.tertiary,
              fontSize: theme.typography.fontSize.xs,
            }}
          >
            {t('settings.advancedSettings.disableEncryptionHint')}
          </Text>
        </View>
      </CenteredModal>
      <FoodDataModal visible={showFoodDataModal} onClose={() => setShowFoodDataModal(false)} />
      <NutritionLogModal
        visible={showNutritionLogsModal}
        onClose={() => setShowNutritionLogsModal(false)}
      />
      <MealDataModal visible={showMealsModal} onClose={() => setShowMealsModal(false)} />
      <FoodPortionDataModal
        visible={showPortionsModal}
        onClose={() => setShowPortionsModal(false)}
      />
      <WorkoutTemplateDataModal
        visible={showWorkoutsModal}
        onClose={() => setShowWorkoutsModal(false)}
      />
      <WorkoutLogDataModal
        visible={showWorkoutLogsModal}
        onClose={() => setShowWorkoutLogsModal(false)}
      />
      <UserMetricDataModal visible={showMetricsModal} onClose={() => setShowMetricsModal(false)} />
      <ExerciseDataModal
        visible={showExercisesModal}
        onClose={() => setShowExercisesModal(false)}
      />
      <NutritionGoalDataModal
        visible={showNutritionGoalsModal}
        onClose={() => setShowNutritionGoalsModal(false)}
      />
      <NutritionCheckinDataModal
        visible={showNutritionCheckinsModal}
        onClose={() => setShowNutritionCheckinsModal(false)}
      />
      <ChatMessageDataModal
        visible={showChatMessagesModal}
        onClose={() => setShowChatMessagesModal(false)}
      />

      <StorageUsageModal visible={storageVisible} onClose={() => setStorageVisible(false)} />
      <LocalBackupsModal
        visible={localBackupsModalVisible}
        onClose={() => setLocalBackupsModalVisible(false)}
      />
      <OpticalTransferModal
        visible={opticalTransferVisible}
        onClose={() => setOpticalTransferVisible(false)}
      />
      <WorkoutImportModal
        visible={workoutImportVisible}
        onClose={() => setWorkoutImportVisible(false)}
      />
      <BleWorkoutDataModal
        visible={showBleWorkoutDataModal}
        onClose={() => setShowBleWorkoutDataModal(false)}
      />
      <ConfirmationModal
        visible={advancedDataConfirmModalVisible}
        onClose={() => setAdvancedDataConfirmModalVisible(false)}
        onConfirm={onAdvancedDataManagementConfirmed}
        title={t('settings.advancedSettings.enableAdvancedDataManagementConfirmTitle')}
        message={t('settings.advancedSettings.enableAdvancedDataManagementConfirmMessage')}
        confirmLabel={t('common.confirm')}
        variant="destructive"
      />
      <ConfirmationModal
        visible={clearAppDataModalVisible}
        onClose={() => {
          if (!loading) {
            setClearAppDataModalVisible(false);
          }
        }}
        onConfirm={handleClearAppDataConfirm}
        title={t('settings.advancedSettings.clearAppDataConfirmTitle')}
        message={t('settings.advancedSettings.clearAppDataConfirmMessage')}
        warning={t('settings.advancedSettings.clearAppDataWarning')}
        confirmLabel={t('settings.advancedSettings.clearAppDataConfirmButton')}
        variant="destructive"
        isLoading={loading}
      />
    </FullScreenModal>
  );
}
