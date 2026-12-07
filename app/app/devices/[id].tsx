import * as Clipboard from 'expo-clipboard';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { BluetoothNotice } from '@/components/devices/BluetoothNotice';
import { sensorTitle } from '@/components/devices/deviceCopy';
import { DeviceStatusLabel } from '@/components/devices/DeviceStatusLabel';
import { TroubleshootingTips } from '@/components/devices/SetupResults';
import { useLastUsedLabel } from '@/components/devices/useLastUsedLabel';
import { MasterLayout } from '@/components/MasterLayout';
import { BleDevicePreviewModal } from '@/components/modals/BleDevicePreviewModal';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { Accordion } from '@/components/theme/Accordion';
import { Button } from '@/components/theme/Button';
import { ListGroup } from '@/components/theme/ListGroup';
import { ListRow } from '@/components/theme/ListRow';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { TextButton } from '@/components/theme/TextButton';
import { TextInput } from '@/components/theme/TextInput';
import { deviceSetUpAgainRoute } from '@/constants/devicesRoute';
import { useSnackbar } from '@/context/SnackbarContext';
import type BleDevice from '@/database/models/BleDevice';
import { BleDeviceService } from '@/database/services/BleDeviceService';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSavedDevices } from '@/hooks/useSavedDevices';
import { useSensorLink } from '@/hooks/useSensorLink';
import { useTheme } from '@/hooks/useTheme';
import { connectSensor } from '@/services/devices/sensorActions';
import { sensorLink } from '@/services/devices/sensorLink';
import { systemConfirmsCopy } from '@/utils/clipboardFeedback';
import {
  batteryPercentOf,
  deviceStatus,
  fixableBlockerOf,
  isLinkInProgress,
  isReceiving,
} from '@/utils/devices/linkMachine';
import { handleError } from '@/utils/handleError';

const NAME_MAX_LENGTH = 40;

export default function DeviceScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { devices, isLoading } = useSavedDevices();
  const device = devices.find((entry) => entry.id === id);

  useFocusEffect(useCallback(() => () => sensorLink.release('detail'), []));

  const renderContent = () => {
    if (device) {
      return <DeviceDetail device={device} />;
    }

    return isLoading ? (
      <ActivityIndicator color={theme.colors.accent.primary} />
    ) : (
      <Text className="text-base text-text-secondary">{t('devices.detail.missing')}</Text>
    );
  };

  return (
    <MasterLayout showNavigationMenu={false}>
      <ScreenHeader title={device ? sensorTitle(device, t) : t('devices.title')} />
      <ScrollView keyboardShouldPersistTaps="handled">
        <View className="p-4 pb-10">{renderContent()}</View>
      </ScrollView>
    </MasterLayout>
  );
}

function DeviceDetail({ device }: { device: BleDevice }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { formatNumber } = useFormatAppNumber();
  const { showSnackbar } = useSnackbar();
  const link = useSensorLink();
  const lastUsed = useLastUsedLabel(device.lastConnectedAt);
  const [panel, setPanel] = useState<'rename' | 'forget' | 'preview' | null>(null);
  const [draft, setDraft] = useState('');
  const [openSection, setOpenSection] = useState<'help' | 'technical' | null>(null);

  const isThisDevice = link.deviceId === device.deviceId;
  const status = deviceStatus(link, device.deviceId);
  const isConnectedOrTrying = isThisDevice && isLinkInProgress(link);
  const title = sensorTitle(device, t);
  const batteryPercent = isThisDevice ? batteryPercentOf(link) : null;
  const battery =
    batteryPercent !== null
      ? t('devices.battery', {
          percent: formatNumber(batteryPercent / 100, {
            style: 'percent',
            maximumFractionDigits: 0,
          }),
        })
      : null;
  const blockedBy = isThisDevice ? fixableBlockerOf(link) : null;
  const receiving = isThisDevice ? isReceiving(link) : false;
  const lastProblem = isThisDevice ? link.lastError : null;

  const toggle = (section: 'help' | 'technical') => () =>
    setOpenSection((current) => (current === section ? null : section));

  const connect = () => {
    connectSensor('detail', device.deviceId).catch((error) =>
      handleError(error, 'devices.connect')
    );
  };

  const startRename = () => {
    setDraft(title);
    setPanel('rename');
  };

  const rename = async () => {
    const trimmed = draft.trim();
    try {
      if (trimmed && trimmed !== title) {
        await device.rename(trimmed);
      }

      setPanel(null);
    } catch (error) {
      await handleError(error, 'devices.rename');
    }
  };

  const forget = async () => {
    try {
      if (sensorLink.getSnapshot().deviceId === device.deviceId) {
        sensorLink.disconnect();
      }

      sensorLink.release('detail');
      await BleDeviceService.forget(device.id);
      setPanel(null);
      router.back();
    } catch (error) {
      await handleError(error, 'devices.forget');
    }
  };

  const copyId = () => {
    Clipboard.setStringAsync(device.deviceId)
      .then(() => {
        if (!systemConfirmsCopy()) {
          showSnackbar('success', t('devices.detail.copied'));
        }
      })
      .catch((error) => handleError(error, 'devices.copyId'));
  };

  const closePanel = () => setPanel(null);

  const renderPanel = () => {
    switch (panel) {
      case 'rename':
        return (
          <BottomPopUp
            visible
            onClose={closePanel}
            title={t('devices.detail.rename')}
            footer={
              <Button label={t('devices.detail.save')} width="full" onPress={() => void rename()} />
            }
          >
            <TextInput
              label={t('devices.detail.name')}
              value={draft}
              onChangeText={setDraft}
              maxLength={NAME_MAX_LENGTH}
            />
          </BottomPopUp>
        );
      case 'forget':
        return (
          <ConfirmationModal
            visible
            onClose={closePanel}
            onConfirm={forget}
            title={t('devices.detail.forgetTitle', { name: title })}
            message={t('devices.detail.forgetBody')}
            confirmLabel={t('devices.detail.forgetConfirm')}
            variant="destructive"
          />
        );
      case 'preview':
        return <BleDevicePreviewModal visible onClose={closePanel} />;
      case null:
        return null;
    }
  };

  return (
    <View className="gap-4">
      {blockedBy ? <BluetoothNotice blockedBy={blockedBy} /> : null}
      <View className="gap-3 rounded-card border border-border-light bg-bg-tint p-4">
        <DeviceStatusLabel status={status} receiving={receiving} />
        <Text className="text-sm text-text-secondary">
          {[battery, lastUsed].filter(Boolean).join(' · ')}
        </Text>
        <Button
          label={isConnectedOrTrying ? t('devices.detail.disconnect') : t('devices.detail.connect')}
          variant={isConnectedOrTrying ? 'secondary' : 'accent'}
          width="full"
          onPress={isConnectedOrTrying ? sensorLink.disconnect : connect}
          testID="device-connect"
        />
      </View>

      <ListGroup>
        <ListRow
          variant="grouped"
          title={t('devices.detail.name')}
          value={title}
          onPress={startRename}
        />
        {status === 'ready' ? (
          <ListRow
            variant="grouped"
            title={t('devices.detail.liveData')}
            onPress={() => setPanel('preview')}
          />
        ) : null}
      </ListGroup>

      <View>
        <Accordion
          title={t('devices.detail.troubleshooting')}
          isOpen={openSection === 'help'}
          onToggle={toggle('help')}
        >
          <View className="p-4">
            <TroubleshootingTips />
          </View>
        </Accordion>
        <Accordion
          title={t('devices.detail.technical')}
          isOpen={openSection === 'technical'}
          onToggle={toggle('technical')}
        >
          <View className="gap-3 p-4">
            <TechnicalRow label={t('devices.detail.modelName')} value={device.name} />
            <TechnicalRow label={t('devices.detail.bluetoothId')} value={device.deviceId} />
            <TextButton label={t('devices.detail.copy')} onPress={copyId} />
            <TechnicalRow
              label={t('devices.detail.lastProblem')}
              value={lastProblem ?? t('devices.detail.noProblem')}
            />
            {__DEV__ ? (
              <TextButton
                label={t('devices.detail.repsRecording')}
                onPress={() => router.push('/app/test/reps-recording')}
              />
            ) : null}
          </View>
        </Accordion>
      </View>

      {status === 'notFound' ? (
        <View className="gap-2">
          <Text className="text-sm text-text-secondary">{t('devices.detail.setUpAgainHint')}</Text>
          <Button
            label={t('devices.detail.setUpAgain')}
            variant="secondary"
            width="full"
            onPress={() => router.push(deviceSetUpAgainRoute(device.id))}
          />
        </View>
      ) : null}

      <Button
        label={t('devices.detail.forget')}
        variant="discard"
        width="full"
        onPress={() => setPanel('forget')}
        testID="device-forget"
      />

      {renderPanel()}
    </View>
  );
}

function TechnicalRow({ label, value }: { label: string; value: string }) {
  const theme = useTheme();

  return (
    <View className="flex-row flex-wrap justify-between gap-2">
      <Text className="text-sm text-text-secondary">{label}</Text>
      <Text
        selectable
        className="shrink text-sm font-semibold"
        style={{ color: theme.colors.text.primary }}
      >
        {value}
      </Text>
    </View>
  );
}
