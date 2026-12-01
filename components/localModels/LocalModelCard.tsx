import NetInfo from '@react-native-community/netinfo';
import { type ReactNode, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { ImportModelSheet } from '@/components/localModels/ImportModelSheet';
import { useLocalModelSpace } from '@/components/localModels/useLocalModelSpace';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { Button } from '@/components/theme/Button';
import { TextButton } from '@/components/theme/TextButton';
import { ToggleInput } from '@/components/theme/ToggleInput';
import { DEFAULT_LOCAL_MODEL } from '@/constants/localModels';
import { useLocalModel } from '@/hooks/useLocalModel';
import { useStorageSizeFormatter } from '@/hooks/useStorageSizeFormatter';
import { useTheme } from '@/hooks/useTheme';
import {
  deleteLocalModel,
  type LocalModelStore,
  localModelStore,
  localRouterStore,
  localTextModelStore,
} from '@/services/localModels/modelStore';
import {
  downloadFraction,
  type LocalModelFailure,
  type LocalModelInstallState,
  type LocalModelSelection,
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

type ProgressKind = 'downloading' | 'paused' | 'importing';

const PROGRESS_TEXT_KEYS: Record<ProgressKind, string> = {
  downloading: 'onDeviceAi.model.state.downloading',
  paused: 'onDeviceAi.model.state.paused',
  importing: 'onDeviceAi.model.state.importing',
};

function progressKind(kind: string): ProgressKind {
  return kind === 'importing' || kind === 'paused' ? kind : 'downloading';
}

function transferProgress(
  state: LocalModelInstallState
): { received: number; total: number } | null {
  if (state.kind === 'downloading' || state.kind === 'paused') {
    return { received: state.receivedBytes, total: state.totalBytes };
  }

  if (state.kind === 'importing') {
    return { received: state.copiedBytes, total: state.totalBytes };
  }

  return null;
}

type CardVariant = 'main' | 'text' | 'router';

const VARIANT_KEYS: Record<
  CardVariant,
  {
    heading: string | null;
    description: string | null;
    deleteAction: string;
    deleteTitle: string;
    deleteMessage: string;
    ready: string | null;
  }
> = {
  main: {
    heading: null,
    description: null,
    deleteAction: 'onDeviceAi.model.actions.delete',
    deleteTitle: 'onDeviceAi.model.delete.title',
    deleteMessage: 'onDeviceAi.model.delete.message',
    ready: null,
  },
  router: {
    heading: 'onDeviceAi.routerModel.heading',
    description: 'onDeviceAi.routerModel.description',
    deleteAction: 'onDeviceAi.routerModel.actions.delete',
    deleteTitle: 'onDeviceAi.routerModel.delete.title',
    deleteMessage: 'onDeviceAi.routerModel.delete.message',
    ready: 'onDeviceAi.routerModel.state.ready',
  },
  text: {
    heading: 'onDeviceAi.textModel.heading',
    description: 'onDeviceAi.textModel.description',
    deleteAction: 'onDeviceAi.textModel.actions.delete',
    deleteTitle: 'onDeviceAi.textModel.delete.title',
    deleteMessage: 'onDeviceAi.textModel.delete.message',
    ready: 'onDeviceAi.textModel.state.ready',
  },
};

type LocalModelCardProps = {
  store?: LocalModelStore;
  variant?: CardVariant;
  selection: LocalModelSelection;
  onSelectionChange?: (selection: LocalModelSelection) => void;
  allowDelete?: boolean;
  hideDownloadButton?: boolean;
};

export function LocalModelCard({
  store = localModelStore,
  variant = 'main',
  selection,
  onSelectionChange,
  allowDelete = false,
  hideDownloadButton = false,
}: LocalModelCardProps) {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const manifest = store.manifest;
  const keys = VARIANT_KEYS[variant];
  const isMain = variant === 'main';
  const model = useLocalModel(store);
  const textModel = useLocalModel(localTextModelStore);
  const routerModel = useLocalModel(localRouterStore);
  const textModelInstalled = isMain && textModel.state.kind !== 'notInstalled';
  const routerInstalled = isMain && routerModel.state.kind !== 'notInstalled';
  let deleteMessageKey = keys.deleteMessage;
  if (routerInstalled) {
    deleteMessageKey = 'onDeviceAi.model.delete.messageWithAddOns';
  } else if (textModelInstalled) {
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
  const transfer = transferProgress(state);
  const progressFraction = transfer ? downloadFraction(transfer.received, transfer.total) : 0;
  const progressText = t(PROGRESS_TEXT_KEYS[progressKind(state.kind)], {
    received: formatSize(transfer?.received ?? 0),
    total: formatSize(transfer?.total ?? 0),
  });
  const total = totalDownloadBytes(manifest, selection);
  const { freeBytes, space } = useLocalModelSpace(store, selection, state.kind);
  const idle = state.kind === 'notInstalled' || state.kind === 'failed';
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
            {t('onDeviceAi.model.mobileData', { size: formatSize(total) })}
          </Text>
        ) : null}

        {!modelSupportsLanguage(manifest, i18n.language) ? (
          <Text style={textSecondary}>{t('onDeviceAi.model.languageNote')}</Text>
        ) : null}

        {state.kind === 'downloading' || state.kind === 'paused' || state.kind === 'importing' ? (
          <View className="gap-2">
            <View
              accessibilityRole="progressbar"
              accessibilityValue={{
                min: 0,
                max: 100,
                now: Math.round(progressFraction * 100),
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
                  width: `${progressFraction * 100}%`,
                  backgroundColor: theme.colors.accent.primary,
                }}
              />
            </View>
            <Text className="tabular-nums" style={textSecondary}>
              {progressText}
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

        {idle && !hideDownloadButton && model.supported ? (
          <View className="flex-row flex-wrap gap-2">
            <View className="grow basis-[140px]">
              <Button
                label={t(
                  state.kind === 'failed'
                    ? 'onDeviceAi.model.actions.retry'
                    : 'onDeviceAi.model.actions.download',
                  { size: formatSize(total) }
                )}
                variant="accent"
                width="full"
                disabled={!space.enough}
                onPress={() => void store.start(selection)}
              />
            </View>
            <View className="grow basis-[140px]">
              <TextButton
                label={t('onDeviceAi.model.import.button')}
                onPress={() => setImportOpen(true)}
              />
            </View>
          </View>
        ) : null}

        {idle && !hideDownloadButton && !model.supported ? (
          <Button
            testID="local-model-download"
            label={t(
              state.kind === 'failed'
                ? 'onDeviceAi.model.actions.retry'
                : 'onDeviceAi.model.actions.download',
              { size: formatSize(total) }
            )}
            variant="accent"
            width="full"
            disabled={!space.enough}
            onPress={() => void store.start(selection)}
          />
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

        {idle && !hideDownloadButton && model.supported ? (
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
