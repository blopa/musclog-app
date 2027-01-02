import { Button } from 'platework/src/components/Button';
import { ProgressBar } from 'platework/src/components/ProgressBar';
import { ProgressIndicator } from 'platework/src/components/ProgressIndicator';
import { SecretInput } from 'platework/src/components/SecretInput';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { LOGGY_FAILURE_POSE } from '@/components/LoggyPose';
import { OpticalCameraHintCard } from '@/components/optical/OpticalCameraHintCard';
import { OpticalScannerCamera } from '@/components/optical/OpticalScannerCamera';
import { ShareImportPanel } from '@/components/optical/ShareImportPanel';
import { ShareOutcomeView } from '@/components/optical/ShareOutcomeView';
import { SmartCameraTopActions } from '@/components/SmartCameraActions';
import { useSnackbar } from '@/context/SnackbarContext';
import { localizeFoundationFood } from '@/data/foundationFoodCatalogue';
import { type AskToContinue, restoreDatabase } from '@/database/importDb';
import {
  importShareEnvelope,
  type ShareImportRequest,
  type ShareImportResult,
} from '@/database/share/importShareEnvelope';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useOpticalReceiver } from '@/hooks/useOpticalReceiver';
import { useShareEdit } from '@/hooks/useShareEdit';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { reloadApp } from '@/utils/app';
import { formatLocalInstantIntl } from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';
import { OPTICAL_PAYLOAD_KIND_SHARE } from '@/utils/optical/container';
import { parseIncomingShareJson } from '@/utils/share/parseIncomingShare';
import { MusclogShareError } from '@/utils/share/shareEnvelope';

import { ConfirmationModal } from './ConfirmationModal';
import { FullScreenModal } from './FullScreenModal';
import { type ParsedShare, resolveOpticalReceiveScreen } from './opticalReceiveScreen';
import { RestoreConfirmationModal } from './RestoreConfirmationModal';
import { resolveShareImportPanel } from './shareImportPanels';
import { shareSavedSentence } from './shareSavedSentence';

export interface OpticalReceiveModalProps {
  visible: boolean;
  onClose: () => void;
  accept?: 'any' | 'database' | 'share';
  onShareImported?: () => void;
}

interface DestructiveConfirmation {
  confirmLabel: string;
  message: string;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
}

export function OpticalReceiveModal({
  visible,
  onClose,
  accept = 'any',
  onShareImported,
}: OpticalReceiveModalProps) {
  const theme = useTheme();
  const { i18n, t } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const { formatInteger, formatRoundedDecimal } = useFormatAppNumber();

  const formatKb = useCallback(
    (bytes: number) => `${formatRoundedDecimal(bytes / 1024, 1)} KB`,
    [formatRoundedDecimal]
  );

  const receiver = useOpticalReceiver({ active: visible });
  const [confirmVisible, setConfirmVisible] = useSubModalVisibility(visible);
  const [passphrase, setPassphrase] = useState('');
  const [restoring, setRestoring] = useState(false);
  const [restored, setRestored] = useState(false);
  const [savingShare, setSavingShare] = useState(false);
  const [shareResult, setShareResult] = useState<ShareImportResult>();
  const [pendingReplace, setPendingReplace] = useSubModalState<ShareImportRequest | undefined>(
    visible,
    undefined
  );
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [torchAvailable, setTorchAvailable] = useState(false);

  const { analysisFrame, errorCode, fraction, meta, phase, showNoSignalHint } = receiver;

  const { takeJson } = receiver;
  const isShare = phase === 'verified' && meta?.payloadKind === OPTICAL_PAYLOAD_KIND_SHARE;
  const parsedShare = useMemo<ParsedShare | undefined>(() => {
    if (!isShare) {
      return undefined;
    }

    const json = takeJson();
    if (!json) {
      return { code: 'malformed' };
    }

    try {
      return { envelope: parseIncomingShareJson(json, localizeFoundationFood) };
    } catch (error) {
      return { code: error instanceof MusclogShareError ? error.code : 'malformed' };
    }
  }, [isShare, takeJson]);

  const screen = resolveOpticalReceiveScreen({ accept, errorCode, meta, parsedShare, phase });

  const shared = useShareEdit(screen.kind === 'share' ? screen.envelope : null);
  const isScanning = screen.kind === 'scanning';

  const handleTorchAvailabilityChange = useCallback((available: boolean) => {
    setTorchAvailable(available);
    if (!available) {
      setTorchEnabled(false);
    }
  }, []);

  const handleClose = useCallback(() => {
    receiver.reset();
    setPassphrase('');
    setRestored(false);
    setSavingShare(false);
    setShareResult(undefined);
    setPendingReplace(undefined);
    setTorchEnabled(false);
    onClose();
  }, [onClose, receiver, setPendingReplace]);

  const handleRestore = useCallback(
    async (askToContinue: AskToContinue) => {
      const json = receiver.takeJson();
      if (!json) {
        return;
      }

      setRestoring(true);

      try {
        if (!(await restoreDatabase(json, { askToContinue }))) {
          return;
        }

        setRestored(true);
        showSnackbar('success', t('settings.advancedSettings.restoreConfirm.success'));
      } catch (error) {
        handleError(error, 'OpticalReceiveModal.handleRestore', {
          snackbarMessage: t('opticalTransfer.receive.restoreFailed'),
        });
      } finally {
        setRestoring(false);
      }
    },
    [receiver, showSnackbar, t]
  );

  const handleScanAgain = useCallback(() => {
    setPassphrase('');
    setSavingShare(false);
    setShareResult(undefined);
    setPendingReplace(undefined);
    receiver.reset();
  }, [receiver, setPendingReplace]);

  const handleSaveShare = useCallback(
    async (request: ShareImportRequest) => {
      const { envelope } = request;
      setSavingShare(true);
      try {
        const result = await importShareEnvelope(request);
        setShareResult(result);
        showSnackbar('success', shareSavedSentence({ envelope, formatInteger, result, t }).title);
        onShareImported?.();
      } catch (error) {
        handleError(error, 'OpticalReceiveModal.handleSaveShare', {
          snackbarMessage: t('opticalTransfer.share.saveFailed'),
        });
      } finally {
        setSavingShare(false);
      }
    },
    [formatInteger, onShareImported, showSnackbar, t]
  );

  const scanAgainButton = (
    <Button
      label={t('opticalTransfer.receive.scanAgain')}
      onPress={handleScanAgain}
      size="sm"
      variant="outline"
      width="full"
    />
  );

  const resolveConfirmation = (): DestructiveConfirmation | undefined => {
    if (screen.kind === 'share' && pendingReplace) {
      return {
        confirmLabel: t('opticalTransfer.share.dayReplace'),
        message: t('opticalTransfer.share.dayReplaceConfirmMessage'),
        onClose: () => setPendingReplace(undefined),
        onConfirm: () => {
          setPendingReplace(undefined);
          void handleSaveShare(pendingReplace);
        },
        title: t('opticalTransfer.share.dayReplaceConfirmTitle'),
      };
    }

    return undefined;
  };

  const confirmation = resolveConfirmation();

  const renderScreen = () => {
    switch (screen.kind) {
      case 'scanning':
        return (
          <View className="flex-1">
            <View className="flex-1 overflow-hidden">
              <OpticalScannerCamera
                active={visible}
                onCodeScanned={receiver.onCodeScanned}
                onStarted={receiver.cameraStarted}
                onTorchAvailabilityChange={handleTorchAvailabilityChange}
                torchEnabled={torchEnabled}
              />

              <View className="absolute inset-x-0 top-0">
                <SmartCameraTopActions
                  flashEnabled={torchEnabled}
                  onClose={handleClose}
                  onFlashToggle={
                    torchAvailable ? () => setTorchEnabled((enabled) => !enabled) : undefined
                  }
                />
              </View>

              {showNoSignalHint ? (
                <OpticalCameraHintCard
                  className="absolute inset-x-4 bottom-4"
                  message={t('opticalTransfer.receive.noSignalTips')}
                  title={t('opticalTransfer.receive.noSignalTitle')}
                  warning={
                    analysisFrame && Math.min(analysisFrame.width, analysisFrame.height) < 600
                      ? t('opticalTransfer.receive.noSignalLowResolution')
                      : undefined
                  }
                >
                  <Button
                    label={t('opticalTransfer.receive.noSignalDismiss')}
                    onPress={receiver.dismissNoSignalHint}
                    size="xs"
                    variant="outline"
                  />
                </OpticalCameraHintCard>
              ) : null}
            </View>

            <View className="gap-2 p-4" style={{ backgroundColor: theme.colors.background.card }}>
              <Text className="text-2xl font-bold text-text-primary">
                {receiver.payloadBytes > 0
                  ? t('opticalTransfer.receive.percentWithSize', {
                      percent: formatRoundedDecimal(fraction * 100, 2),
                      received: formatKb(fraction * receiver.payloadBytes),
                      total: formatKb(receiver.payloadBytes),
                    })
                  : t('opticalTransfer.receive.percent', {
                      percent: formatRoundedDecimal(fraction * 100, 2),
                    })}
              </Text>
              <ProgressBar percent={fraction * 100} />
              {receiver.averageBytesPerSecond > 0 ? (
                <Text className="text-xs text-text-tertiary">
                  {t('opticalTransfer.receive.speed', {
                    speed: formatRoundedDecimal(receiver.averageBytesPerSecond / 1024, 1),
                  })}
                </Text>
              ) : null}
              <Text className="text-xs text-text-tertiary">
                {receiver.etaSeconds
                  ? t('opticalTransfer.receive.eta', {
                      seconds: formatInteger(Math.ceil(receiver.etaSeconds)),
                    })
                  : t('opticalTransfer.receive.aimHint')}
              </Text>
            </View>
          </View>
        );

      case 'refused': {
        const messageKey = {
          database: 'opticalTransfer.share.notShareable',
          share: 'opticalTransfer.receive.notDatabaseBackup',
          'unknown-payload': 'opticalTransfer.receive.tooNew',
        }[screen.reason];

        return (
          <View className="gap-6 px-4 py-6">
            <ShareOutcomeView
              message={t(messageKey)}
              pose={LOGGY_FAILURE_POSE}
              title={t('opticalTransfer.receive.failedTitle')}
            />
            {scanAgainButton}
          </View>
        );
      }

      case 'unpacking':
        return (
          <View className="flex-1 justify-center px-4">
            <ProgressIndicator message={t('opticalTransfer.receive.verifying')} />
          </View>
        );

      case 'passphrase':
        return (
          <View className="gap-4 px-4 py-8">
            <Text className="text-text-secondary">
              {t('opticalTransfer.receive.passphrasePrompt')}
            </Text>
            {screen.wrongPassphrase ? (
              <Text className="text-sm" style={{ color: theme.colors.status.error }}>
                {t('opticalTransfer.receive.passphraseWrong')}
              </Text>
            ) : null}
            <SecretInput
              label={t('opticalTransfer.passphrase')}
              onChangeText={setPassphrase}
              value={passphrase}
            />
            <Button
              disabled={!passphrase}
              label={t('opticalTransfer.receive.passphraseSubmit')}
              onPress={() => receiver.submitPassphrase(passphrase)}
              size="sm"
              variant="accent"
              width="full"
            />
          </View>
        );

      case 'database':
        return (
          <View className="gap-4 px-4 py-6">
            <SkinBox
              className="gap-2 rounded-card p-4"
              style={{ backgroundColor: theme.colors.background.card }}
            >
              <Text className="font-bold" style={{ color: theme.colors.status.success }}>
                {t('opticalTransfer.receive.verifiedTitle')}
              </Text>
              <Text className="text-sm text-text-secondary">
                {t('opticalTransfer.receive.verifiedDetails', {
                  date: formatLocalInstantIntl(
                    screen.meta.createdAtSec * 1000,
                    i18n.resolvedLanguage ?? i18n.language
                  ),
                  size: formatKb(screen.meta.plainLen),
                })}
              </Text>
            </SkinBox>

            {restored ? (
              <>
                <Text className="text-center text-text-secondary">
                  {t('opticalTransfer.receive.restartPrompt')}
                </Text>
                <Button
                  label={t('opticalTransfer.receive.restartNow')}
                  onPress={() => void reloadApp()}
                  size="sm"
                  variant="accent"
                  width="full"
                />
              </>
            ) : null}

            {!restored && restoring ? (
              <View className="gap-2 py-4">
                <ProgressIndicator message={t('opticalTransfer.receive.restoring')} />
                <Text className="text-center text-xs text-text-tertiary">
                  {t('opticalTransfer.receive.restoringHint')}
                </Text>
              </View>
            ) : null}

            {!restored && !restoring ? (
              <>
                {screen.tooNew ? (
                  <Text style={{ color: theme.colors.status.error }}>
                    {t('opticalTransfer.receive.tooNew')}
                  </Text>
                ) : (
                  <Text className="text-sm text-text-secondary">
                    {t('opticalTransfer.receive.replaceExplainer')}
                  </Text>
                )}
                <Button
                  disabled={screen.tooNew}
                  label={t('opticalTransfer.receive.replace')}
                  onPress={() => setConfirmVisible(true)}
                  size="sm"
                  variant="discard"
                  width="full"
                />
              </>
            ) : null}
          </View>
        );

      case 'share': {
        const envelope = shared.envelope ?? screen.envelope;
        const panel = resolveShareImportPanel({
          envelope,
          localExerciseIds: shared.localExerciseIds,
          localFoodIds: shared.localFoodIds,
          onEditMealShare: shared.editMeal,
          onEditFoodShare: shared.editFood,
          onEditDayShare: shared.editDay,
          onEditShare: shared.edit,
          formatInteger,
          onRequestReplaceDay: setPendingReplace,
          onSave: (request) => void handleSaveShare(request),
          result: shareResult,
          t,
        });

        return (
          <KeyboardAwareScrollView
            bottomOffset={16}
            className="flex-1"
            showsVerticalScrollIndicator={false}
          >
            <View className="gap-4 px-4 py-6">
              <ShareImportPanel
                actions={panel.actions}
                closeLabel={t('common.close')}
                isSaving={savingShare}
                onClose={handleClose}
                preview={panel.preview}
                saved={panel.saved}
                savingMessage={panel.savingMessage}
              />
            </View>
          </KeyboardAwareScrollView>
        );
      }

      case 'share-unreadable':
        return (
          <View className="gap-6 px-4 py-6">
            <ShareOutcomeView
              message={t(
                screen.tooNew
                  ? 'opticalTransfer.receive.tooNew'
                  : 'opticalTransfer.share.unreadable'
              )}
              pose={LOGGY_FAILURE_POSE}
              title={t('opticalTransfer.receive.failedTitle')}
            />
            {scanAgainButton}
          </View>
        );

      case 'error':
        return (
          <View className="gap-6 px-4 py-6">
            <ShareOutcomeView
              message={t(
                screen.checksumFailed
                  ? 'opticalTransfer.receive.checksumFailed'
                  : 'opticalTransfer.receive.failed'
              )}
              pose={LOGGY_FAILURE_POSE}
              title={t('opticalTransfer.receive.failedTitle')}
            >
              <Text className="text-center text-xs text-text-tertiary">
                {t('opticalTransfer.receive.nothingChanged')}
              </Text>
            </ShareOutcomeView>
            {scanAgainButton}
          </View>
        );
    }
  };

  return (
    <FullScreenModal
      onClose={handleClose}
      scrollable={false}
      showHeader={!isScanning}
      subtitle={t('opticalTransfer.receive.subtitle')}
      title={
        accept === 'share'
          ? t('opticalTransfer.share.receiveTitle')
          : t('opticalTransfer.receive.title')
      }
      visible={visible}
    >
      <View className="flex-1">
        {renderScreen()}

        {screen.kind === 'database' ? (
          <RestoreConfirmationModal
            isLoading={restoring}
            onClose={() => setConfirmVisible(false)}
            onConfirm={handleRestore}
            visible={confirmVisible}
          />
        ) : (
          // eslint-disable-next-line local/no-sibling-modals -- the other branch of the ternary, so never mounted together
          <ConfirmationModal
            confirmLabel={confirmation?.confirmLabel ?? ''}
            message={confirmation?.message ?? ''}
            onClose={() => confirmation?.onClose()}
            onConfirm={() => confirmation?.onConfirm()}
            title={confirmation?.title ?? ''}
            variant="destructive"
            visible={confirmation != null}
          />
        )}
      </View>
    </FullScreenModal>
  );
}
