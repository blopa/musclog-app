import { ChevronRight } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { ChevronIndicator } from 'platework/src/components/ChevronIndicator';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, Text, View } from 'react-native';

import {
  DEVICE_STATUS_KEYS,
  type DeviceStatusKind,
  sensorTitle,
} from '@/components/devices/deviceCopy';
import { ANNOUNCED_STATUSES, DeviceStatusIcon } from '@/components/devices/DeviceStatusLabel';
import type BleDevice from '@/database/models/BleDevice';
import { useClock } from '@/hooks/useClock';
import { useStatusAnnouncement } from '@/hooks/useStatusAnnouncement';
import { useTheme } from '@/hooks/useTheme';
import {
  canTurnOnBluetooth,
  connectSensor,
  turnOnBluetooth,
} from '@/services/devices/sensorActions';
import type { DeviceStatus } from '@/utils/devices/linkMachine';
import { handleError } from '@/utils/handleError';

type SessionSensorBarProps = {
  device: BleDevice;
  status: DeviceStatus;
  isRecording: boolean;
  recordingStartedAt: number | null;
  canRecord: boolean;
  onRecord: () => void;
  onStop: () => void;
  onOpenPanel: () => void;
};

type BarAction = {
  label: string;
  accessibilityLabel?: string;
  disabled?: boolean;
  onPress: () => void;
  testID: string;
};

function elapsedLabel(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export function SessionSensorBar({
  device,
  status,
  isRecording,
  recordingStartedAt,
  canRecord,
  onRecord,
  onStop,
  onOpenPanel,
}: SessionSensorBarProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const now = useClock(1000, isRecording);
  const kind: DeviceStatusKind = isRecording ? 'recording' : status;
  const title = sensorTitle(device, t);

  let label = t('common.joinDot', { first: title, second: t(DEVICE_STATUS_KEYS[status]) });
  let hint: string | null = null;
  if (isRecording) {
    label = t('devices.session.recording', {
      time: elapsedLabel(now - (recordingStartedAt ?? now)),
    });
  } else if (status === 'connecting' || status === 'preparing') {
    label = t('devices.session.connecting');
  } else if (status === 'reconnecting') {
    label = t('devices.status.reconnecting');
  } else if (status === 'notFound') {
    label = t('devices.session.notFoundTitle');
    hint = t('devices.session.notFoundHint');
  } else if (status === 'bluetoothOff' || status === 'needsAccess') {
    label = t(DEVICE_STATUS_KEYS[status]);
  }

  const isAnnounced = !isRecording && ANNOUNCED_STATUSES.has(status);
  useStatusAnnouncement(isAnnounced ? label : null);

  const connect = () => {
    connectSensor('workout', device.deviceId).catch((error) =>
      handleError(error, 'devices.connect')
    );
  };

  const action = ((): BarAction | null => {
    if (isRecording) {
      return {
        label: t('devices.session.stop'),
        accessibilityLabel: t('devices.session.stopLabel'),
        onPress: onStop,
        testID: 'session-sensor-stop',
      };
    }

    switch (status) {
      case 'ready':
        return {
          label: t('devices.session.record'),
          accessibilityLabel: t('devices.session.recordLabel'),
          disabled: !canRecord,
          onPress: onRecord,
          testID: 'session-sensor-record',
        };
      case 'notFound':
      case 'couldNotConnect':
        return {
          label: t('devices.session.tryAgain'),
          onPress: connect,
          testID: 'session-sensor-retry',
        };
      case 'off':
      case 'notConnected':
        return {
          label: t('devices.session.connect'),
          onPress: connect,
          testID: 'session-sensor-connect',
        };
      case 'bluetoothOff':
        return canTurnOnBluetooth()
          ? {
              label: t('devices.session.turnOn'),
              onPress: () => {
                turnOnBluetooth().catch((error) => handleError(error, 'devices.turnOnBluetooth'));
              },
              testID: 'session-sensor-turn-on',
            }
          : null;
      case 'needsAccess':
        return {
          label: t('devices.session.openSettings'),
          onPress: () => {
            Linking.openSettings().catch((error) => handleError(error, 'devices.openSettings'));
          },
          testID: 'session-sensor-open-settings',
        };
      case 'connecting':
      case 'preparing':
      case 'reconnecting':
      case 'unsupported':
        return null;
    }
  })();

  return (
    <SkinBox
      className="mb-3 flex-row flex-wrap items-center gap-3 rounded-card border border-border-light bg-bg-tint px-3 py-2"
      testID="session-sensor-bar"
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}. ${t('devices.session.openPanel')}`}
        className="min-h-11 min-w-0 grow basis-[180px] flex-row items-center gap-2 active:opacity-70"
        onPress={onOpenPanel}
      >
        <DeviceStatusIcon status={kind} size={theme.iconSize.md} />
        <View className="min-w-0 flex-1">
          <Text
            accessibilityLiveRegion={isAnnounced ? 'polite' : 'none'}
            className="text-sm font-semibold tabular-nums text-text-primary"
          >
            {label}
          </Text>
          {hint ? <Text className="text-xs text-text-secondary">{hint}</Text> : null}
        </View>
        <ChevronIndicator
          compact
          icon={ChevronRight}
          size={theme.iconSize.sm}
          color={theme.colors.text.tertiary}
        />
      </Pressable>
      {action ? (
        <Button
          label={action.label}
          accessibilityLabel={action.accessibilityLabel}
          disabled={action.disabled}
          variant="secondary"
          size="sm"
          onPress={action.onPress}
          testID={action.testID}
        />
      ) : null}
    </SkinBox>
  );
}
