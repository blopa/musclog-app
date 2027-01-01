import NetInfo from '@react-native-community/netinfo';
import { Download, FileUp } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { GenericCard } from 'platework/src/components/GenericCard';
import { TextButton } from 'platework/src/components/TextButton';
import { ToggleInput } from 'platework/src/components/ToggleInput';
import { type ReactNode, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Text, View } from 'react-native';

import { ImportModelSheet } from '@/components/localModels/ImportModelSheet';
import { SmartRoutingCheckbox } from '@/components/localModels/SmartRoutingCheckbox';
import { useLocalModelSpace } from '@/components/localModels/useLocalModelSpace';
import type { SmartRoutingAddOn } from '@/components/localModels/useSmartRoutingAddOn';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { DEFAULT_LOCAL_MODEL } from '@/constants/localModels';
import { useLocalModel } from '@/hooks/useLocalModel';
import { useStorageSizeFormatter } from '@/hooks/useStorageSizeFormatter';
import { useTheme } from '@/hooks/useTheme';
import {
  deleteLocalModel,
  type LocalModelStore,
  localModelStore,
  localTextModelStore,
} from '@/services/localModels/modelStore';
import { isTextReaderRequired } from '@/services/textReader';
import {
  downloadFraction,
  isTransferState,
  type LocalModelFailure,
  type LocalModelSelection,
  type LocalModelTransferState,
  modelSupportsLanguage,
  totalDownloadBytes,
} from '@/utils/localModels/install';

const FAILURE_KEYS: Record<LocalModelFailure, string> = {
  noSpace: 'onDeviceAi.model.failure.noSpace',
  network: 'onDeviceAi.model.failure.network',
  checksum: 'onDeviceAi.model.failure.checksum',
  interrupted: 'onDeviceAi.model.failure.interrupted',
  http: 'onDeviceAi.model.failure.http',
  storage: 'onDeviceAi.model.failure.storage',
};

const PROGRESS_TEXT_KEYS: Record<LocalModelTransferState['kind'], string> = {
  downloading: 'onDeviceAi.model.state.downloading',
  paused: 'onDeviceAi.model.state.paused',
  importing: 'onDeviceAi.model.state.importing',
};

type CardVariant = 'main' | 'text' | 'router' | 'speech' | 'reader';

const VARIANT_KEYS: Record<
  CardVariant,
  {
    heading: string | null;
    description: string | null;
    deleteAction: string;
    deleteTitle: string;
    deleteMessage: string;
    ready: string | null;
    languageNote: string;
  }
> = {
  main: {
    heading: null,
    description: null,
    deleteAction: 'onDeviceAi.model.actions.delete',
    deleteTitle: 'onDeviceAi.model.delete.title',
    deleteMessage: 'onDeviceAi.model.delete.message',
    ready: null,
    languageNote: 'onDeviceAi.model.languageNote',
  },
  router: {
    heading: 'onDeviceAi.routerModel.heading',
    description: 'onDeviceAi.routerModel.description',
    deleteAction: 'onDeviceAi.routerModel.actions.delete',
    deleteTitle: 'onDeviceAi.routerModel.delete.title',
    deleteMessage: 'onDeviceAi.routerModel.delete.message',
    ready: 'onDeviceAi.routerModel.state.ready',
    languageNote: 'onDeviceAi.model.languageNote',
  },
  speech: {
    heading: null,
    description: 'speechRecognition.model.description',
    deleteAction: 'speechRecognition.model.actions.delete',
    deleteTitle: 'speechRecognition.model.delete.title',
    deleteMessage: 'speechRecognition.model.delete.message',
    ready: 'speechRecognition.model.state.ready',
    languageNote: 'onDeviceAi.model.languageNote',
  },
  reader: {
    heading: null,
    description: null,
    deleteAction: 'textReader.model.actions.delete',
    deleteTitle: 'textReader.model.delete.title',
    deleteMessage: isTextReaderRequired
      ? 'textReader.model.delete.message'
      : 'textReader.model.delete.upgradeMessage',
    ready: 'textReader.model.state.ready',
    languageNote: 'textReader.model.languageNote',
  },
  text: {
    heading: 'onDeviceAi.textModel.heading',
    description: 'onDeviceAi.textModel.description',
    deleteAction: 'onDeviceAi.textModel.actions.delete',
    deleteTitle: 'onDeviceAi.textModel.delete.title',
    deleteMessage: 'onDeviceAi.textModel.delete.message',
    ready: 'onDeviceAi.textModel.state.ready',
    languageNote: 'onDeviceAi.model.languageNote',
  },
};

type LocalModelCardProps = {
  store?: LocalModelStore;
  variant?: CardVariant;
  selection: LocalModelSelection;
  onSelectionChange?: (selection: LocalModelSelection) => void;
  allowDelete?: boolean;
  hideDownloadButton?: boolean;
  /** One line about this particular model, shown under its size. */
  note?: string;
  /** Says what getting this model removes. */
  replaceNotice?: string;
  smartRouting?: SmartRoutingAddOn;
};

export function LocalModelCard({
  store = localModelStore,
  variant = 'main',
  selection,
  onSelectionChange,
  allowDelete = false,
  hideDownloadButton = false,
  note,
  replaceNotice,
  smartRouting,
}: LocalModelCardProps) {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const manifest = store.manifest;
  const keys = VARIANT_KEYS[variant];
  const isMain = variant === 'main';
  const model = useLocalModel(store);
  const textModel = useLocalModel(localTextModelStore);
  const textModelInstalled = isMain && textModel.state.kind !== 'notInstalled';
  let deleteMessageKey = keys.deleteMessage;
  if (textModelInstalled) {
    deleteMessageKey = 'onDeviceAi.model.delete.messageWithTextModel';
  }

  const formatSize = useStorageSizeFormatter();
  const [onCellular, setOnCellular] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    NetInfo.fetch()
      .then((state) => {
        if (!cancelled) {
          setOnCellular(state.type === 'cellular');
        }
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, []);

  const state = model.state;
  const transfer = isTransferState(state) ? state : null;
  const transferPercent = transfer
    ? downloadFraction(transfer.receivedBytes, transfer.totalBytes) * 100
    : 0;
  const total = totalDownloadBytes(manifest, selection);
  const downloadTotal = total + (smartRouting?.addedBytes ?? 0);
  const { freeBytes, space } = useLocalModelSpace(store, selection, state.kind);
  const idle = state.kind === 'notInstalled' || state.kind === 'failed';
  const canImport = !hideDownloadButton && model.supported;
  const showToggle = Boolean(onSelectionChange) && idle && isMain;
  const textSecondary = {
    color: theme.colors.text.secondary,
    fontSize: theme.typography.fontSize.sm,
  };
  const projectorBytes = manifest.files
    .filter((file) => file.role === 'projector')
    .reduce((sum, file) => sum + file.bytes, 0);

  let spaceNotice: ReactNode = null;

  if (idle && freeBytes !== null) {
    spaceNotice = space.enough ? (
      <Text className="tabular-nums" style={textSecondary}>
        {t('onDeviceAi.model.freeSpace', { size: formatSize(freeBytes) })}
      </Text>
    ) : (
      <Text className="tabular-nums" style={{ ...textSecondary, color: theme.colors.status.error }}>
        {t('onDeviceAi.model.notEnoughSpace', {
          needed: formatSize(space.neededBytes),
          free: formatSize(space.freeBytes),
        })}
      </Text>
    );
  }

  return (
    <GenericCard>
      <View className="gap-3 p-4" testID="local-model-card">
        <View className="gap-1">
          {keys.heading ? (
            <Text
              style={{
                color: theme.colors.text.primary,
                fontSize: theme.typography.fontSize.base,
                fontWeight: theme.typography.fontWeight.semibold,
              }}
            >
              {t(keys.heading)}
            </Text>
          ) : null}
          <Text
            style={{
              color: theme.colors.text.primary,
              fontSize: theme.typography.fontSize.base,
              fontWeight: theme.typography.fontWeight.semibold,
            }}
          >
            {t('onDeviceAi.model.name', { name: manifest.displayName, vendor: manifest.vendor })}
          </Text>
          <Text className="tabular-nums" style={textSecondary}>
            {t('onDeviceAi.model.size', {
              size: formatSize(
                state.kind === 'ready'
                  ? totalDownloadBytes(manifest, { withProjector: model.projectorInstalled })
                  : total
              ),
            })}
          </Text>
          {note ? <Text style={textSecondary}>{note}</Text> : null}
          {keys.description ? (
            <Text style={textSecondary}>
              {t(keys.description, { name: DEFAULT_LOCAL_MODEL.displayName })}
            </Text>
          ) : null}
        </View>

        {showToggle ? (
          <ToggleInput
            items={[
              {
                key: 'photos',
                label: t('onDeviceAi.model.photos.label'),
                subtitle: t('onDeviceAi.model.photos.hint', { size: formatSize(projectorBytes) }),
                value: selection.withProjector,
                onValueChange: (value) => onSelectionChange?.({ withProjector: value }),
              },
            ]}
          />
        ) : null}

        {state.kind === 'ready' ? (
          <Text style={textSecondary}>
            {keys.ready
              ? t(keys.ready, { name: DEFAULT_LOCAL_MODEL.displayName })
              : t(
                  model.projectorInstalled
                    ? 'onDeviceAi.model.state.readyWithPhotos'
                    : 'onDeviceAi.model.state.readyText'
                )}
          </Text>
        ) : null}

        {spaceNotice}

        {idle && onCellular ? (
          <Text className="tabular-nums" style={textSecondary}>
            {t('onDeviceAi.model.mobileData', { size: formatSize(downloadTotal) })}
          </Text>
        ) : null}

        {!modelSupportsLanguage(manifest, i18n.language) ? (
          <Text style={textSecondary}>{t(keys.languageNote)}</Text>
        ) : null}

        {transfer ? (
          <View className="gap-2">
            <View
              accessibilityRole="progressbar"
              accessibilityValue={{
                min: 0,
                max: 100,
                now: Math.round(transferPercent),
              }}
              style={{
                height: theme.size['2'],
                borderRadius: theme.borderRadius.full,
                backgroundColor: theme.colors.background.cardElevated,
                overflow: 'hidden',
              }}
            >
              <View
                style={{
                  height: theme.size['2'],
                  width: `${transferPercent}%`,
                  backgroundColor: theme.colors.accent.primary,
                }}
              />
            </View>
            <Text className="tabular-nums" style={textSecondary}>
              {t(PROGRESS_TEXT_KEYS[transfer.kind], {
                received: formatSize(transfer.receivedBytes),
                total: formatSize(transfer.totalBytes),
              })}
            </Text>
          </View>
        ) : null}

        {state.kind === 'verifying' ? (
          <Text style={textSecondary}>{t('onDeviceAi.model.state.verifying')}</Text>
        ) : null}
        {state.kind === 'installing' ? (
          <Text style={textSecondary}>{t('onDeviceAi.model.state.installing')}</Text>
        ) : null}

        {state.kind === 'failed' ? (
          <Text
            accessibilityRole="alert"
            style={{ ...textSecondary, color: theme.colors.status.error }}
          >
            {t(FAILURE_KEYS[state.reason])}
          </Text>
        ) : null}

        {model.updateAvailable && state.kind !== 'downloading' ? (
          <Text style={textSecondary}>{t('onDeviceAi.model.updateAvailable')}</Text>
        ) : null}

        {state.kind === 'downloading' ? (
          <View className="flex-row flex-wrap gap-2">
            <View className="grow basis-[140px]">
              <Button
                label={t('onDeviceAi.model.actions.pause')}
                variant="outline"
                width="full"
                onPress={() => void store.pause()}
              />
            </View>
            <View className="grow basis-[140px]">
              <Button
                label={t('onDeviceAi.model.actions.cancel')}
                variant="outline"
                width="full"
                onPress={() => void store.cancel()}
              />
            </View>
          </View>
        ) : null}

        {state.kind === 'importing' ? (
          <Button
            label={t('onDeviceAi.model.actions.cancel')}
            variant="outline"
            width="full"
            onPress={() => void store.cancel()}
          />
        ) : null}

        {state.kind === 'paused' ? (
          <View className="flex-row flex-wrap gap-2">
            <View className="grow basis-[140px]">
              <Button
                label={t('onDeviceAi.model.actions.resume')}
                variant="accent"
                width="full"
                onPress={() => void store.resume()}
              />
            </View>
            <View className="grow basis-[140px]">
              <Button
                label={t('onDeviceAi.model.actions.cancel')}
                variant="outline"
                width="full"
                onPress={() => void store.cancel()}
              />
            </View>
          </View>
        ) : null}

        {idle && replaceNotice ? <Text style={textSecondary}>{replaceNotice}</Text> : null}

        {idle && smartRouting ? <SmartRoutingCheckbox addOn={smartRouting} /> : null}

        {idle && !hideDownloadButton ? (
          <View className="gap-3">
            <Button
              testID="local-model-download"
              label={t(
                state.kind === 'failed'
                  ? 'onDeviceAi.model.actions.retry'
                  : 'onDeviceAi.model.actions.download',
                { size: formatSize(downloadTotal) }
              )}
              icon={Download}
              variant="accent"
              width="full"
              disabled={!space.enough}
              onPress={() => {
                void store.start(selection);
                smartRouting?.download();
              }}
            />
            {canImport ? (
              <Button
                label={t('onDeviceAi.model.import.button')}
                icon={FileUp}
                variant="outline"
                width="full"
                onPress={() => setImportOpen(true)}
              />
            ) : null}
          </View>
        ) : null}

        {state.kind === 'ready' && model.updateAvailable ? (
          <Button
            label={t('onDeviceAi.model.actions.update')}
            variant="accent"
            width="full"
            onPress={() => void store.start({ withProjector: model.projectorInstalled })}
          />
        ) : null}

        {state.kind === 'ready' && allowDelete ? (
          <TextButton
            label={t(keys.deleteAction)}
            tone="danger"
            onPress={() => setConfirmDelete(true)}
          />
        ) : null}

        <View className="flex-row flex-wrap items-center gap-x-2">
          <Text
            style={{ color: theme.colors.text.tertiary, fontSize: theme.typography.fontSize.xs }}
          >
            {t('onDeviceAi.model.license', { license: manifest.licenseName })}
          </Text>
          <TextButton
            label={t('onDeviceAi.model.readLicense')}
            onPress={() => void Linking.openURL(manifest.licenseUrl)}
          />
        </View>

        {canImport ? (
          <ImportModelSheet
            visible={importOpen}
            onClose={() => setImportOpen(false)}
            manifest={manifest}
            onImport={store.importFiles}
          />
        ) : null}

        <ConfirmationModal
          visible={confirmDelete}
          onClose={() => setConfirmDelete(false)}
          onConfirm={async () => {
            setConfirmDelete(false);
            await (isMain ? deleteLocalModel() : store.remove());
          }}
          title={t(keys.deleteTitle)}
          message={t(deleteMessageKey, { name: DEFAULT_LOCAL_MODEL.displayName })}
          confirmLabel={t(keys.deleteAction)}
          variant="destructive"
        />
      </View>
    </GenericCard>
  );
}
