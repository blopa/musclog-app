import { useIsFocused, useRouter } from 'expo-router';
import { Ban, Bluetooth, BluetoothOff, CircleAlert, CircleCheck, Lock } from 'lucide-react-native';
import { useCallback, useEffect, useEffectEvent, useReducer, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Linking, Platform, Text, View } from 'react-native';

import {
  ACCESS_BLOCKED_COPY,
  ACCESS_COPY,
  DEVICE_ERROR_COPY,
  sensorTitle,
} from '@/components/devices/deviceCopy';
import { SetupMessage } from '@/components/devices/SetupMessage';
import { SetupPrepare } from '@/components/devices/SetupPrepare';
import { SetupResults, TroubleshootingTips } from '@/components/devices/SetupResults';
import { TiltCheck } from '@/components/devices/TiltCheck';
import { Button } from '@/components/theme/Button';
import { TextButton } from '@/components/theme/TextButton';
import { TextInput } from '@/components/theme/TextInput';
import type BleDevice from '@/database/models/BleDevice';
import { BleDeviceService } from '@/database/services/BleDeviceService';
import { canStartScan, useDeviceDiscovery } from '@/hooks/useDeviceDiscovery';
import { useIsAppActive } from '@/hooks/useIsAppActive';
import { useSavedDevices } from '@/hooks/useSavedDevices';
import { useSensorLink } from '@/hooks/useSensorLink';
import { useTheme } from '@/hooks/useTheme';
import { canTurnOnBluetooth, turnOnBluetooth } from '@/services/devices/sensorActions';
import { sensorLink } from '@/services/devices/sensorLink';
import { getSensorTransport } from '@/services/devices/transport';
import { accessCopyVariant, bluetoothReadiness } from '@/utils/devices/bluetoothReadiness';
import { DEVICE_ERROR_CATEGORY } from '@/utils/devices/deviceErrors';
import { type DiscoveredDevice, rankDiscovered } from '@/utils/devices/discovery';
import { deviceStatus } from '@/utils/devices/linkMachine';
import { INITIAL_SETUP_STATE, setupReducer, showOtherAppHint } from '@/utils/devices/setupFlow';
import { handleError } from '@/utils/handleError';
import { reportMessage } from '@/utils/sentry';

const NAME_MAX_LENGTH = 40;

export function SetupFlow({ replaceId }: { replaceId?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const isFocused = useIsFocused();
  const isAppActive = useIsAppActive();
  const { devices: saved } = useSavedDevices();
  const link = useSensorLink();
  const [state, dispatch] = useReducer(setupReducer, INITIAL_SETUP_STATE);
  const [savedRecord, setSavedRecord] = useState<BleDevice | null>(null);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [throttled, setThrottled] = useState(false);
  const { view, round } = state;
  const isSearching = view.step === 'searching' && !view.ended;

  const checkReadiness = useCallback((fromAction: boolean) => {
    const check = async () => {
      const transport = getSensorTransport();
      const access = await transport.readAccess();
      const adapter = access === 'granted' ? transport.readAdapter() : 'unknown';
      dispatch({
        type: 'readiness',
        readiness: bluetoothReadiness(adapter, access),
        fromAction,
      });
    };

    check().catch((error) => handleError(error, 'devices.readiness'));
  }, []);

  const watchesAdapter = view.step === 'bluetoothOff' || view.step === 'searching';
  const watchesReturn = watchesAdapter || view.step === 'access';

  useEffect(() => {
    if (watchesAdapter) {
      return getSensorTransport().subscribeAdapter(() => checkReadiness(false));
    }
  }, [watchesAdapter, checkReadiness]);

  useEffect(() => {
    if (watchesReturn && isAppActive) {
      checkReadiness(false);
    }
  }, [watchesReturn, isAppActive, checkReadiness]);

  const { devices: found, showTips } = useDeviceDiscovery({
    active: isSearching && isFocused && isAppActive,
    round,
    onEnded: () => dispatch({ type: 'searchEnded' }),
    onError: (code) => dispatch({ type: 'scanError', code }),
  });

  const linkedDeviceId =
    view.step === 'connecting' || view.step === 'tilt' ? view.device.id : null;

  useEffect(() => {
    if (!linkedDeviceId) {
      return;
    }

    const unsubscribe = sensorLink.subscribe(() => {
      const snapshot = sensorLink.getSnapshot();
      dispatch({
        type: 'link',
        status: deviceStatus(snapshot, linkedDeviceId),
        failure: snapshot.failure,
      });
    });
    sensorLink.connect('setup', linkedDeviceId);

    return unsubscribe;
  }, [linkedDeviceId]);

  const reportAbandoned = useEffectEvent(() => {
    if (view.step !== 'prepare' && view.step !== 'done') {
      reportMessage('device-setup-abandoned', {
        level: 'info',
        tags: { step: view.step, platform: Platform.OS },
      });
    }
  });

  useEffect(
    () => () => {
      reportAbandoned();
      sensorLink.release('setup');
    },
    []
  );

  const searchAgain = () => {
    if (!canStartScan()) {
      setThrottled(true);
      return;
    }

    setThrottled(false);
    sensorLink.release('setup');
    dispatch({ type: 'searchAgain' });
  };

  const reject = () => {
    sensorLink.release('setup');
    dispatch({ type: 'reject' });
  };

  const requestAccess = () => {
    getSensorTransport()
      .requestAccess()
      .then(() => checkReadiness(true))
      .catch((error) => handleError(error, 'devices.requestAccess'));
  };

  const openSettings = () => {
    Linking.openSettings().catch((error) => handleError(error, 'devices.openSettings'));
  };

  const enableBluetooth = () => {
    turnOnBluetooth().catch((error) => handleError(error, 'devices.turnOnBluetooth'));
  };

  const save = async () => {
    if (view.step !== 'tilt' || saving) {
      return;
    }

    setSaving(true);
    try {
      const identity = { id: view.device.id, name: view.device.advertisedName };
      const record = replaceId
        ? await BleDeviceService.replaceDeviceId(replaceId, identity)
        : await BleDeviceService.save(identity);
      setSavedRecord(record);
      setName(sensorTitle(record, t));
      dispatch({ type: 'confirm' });
    } catch (error) {
      await handleError(error, 'devices.save', {
        snackbarMessage: t('devices.setup.saveFailed'),
      });
    } finally {
      setSaving(false);
    }
  };

  const finish = async () => {
    const trimmed = name.trim();
    try {
      if (savedRecord && trimmed && trimmed !== sensorTitle(savedRecord, t)) {
        await savedRecord.rename(trimmed);
      }

      router.back();
    } catch (error) {
      await handleError(error, 'devices.rename');
    }
  };

  const pick = (device: DiscoveredDevice) => {
    dispatch({
      type: 'pick',
      device: { id: device.id, advertisedName: device.advertisedName },
    });
  };

  switch (view.step) {
    case 'prepare':
      return <SetupPrepare onContinue={() => checkReadiness(true)} />;

    case 'access': {
      const copy = view.blocked
        ? ACCESS_BLOCKED_COPY
        : ACCESS_COPY[accessCopyVariant(Platform.OS, Platform.Version)];

      return (
        <SetupMessage
          icon={view.blocked ? Lock : Bluetooth}
          title={t(copy.titleKey)}
          body={t(copy.bodyKey)}
        >
          <Button
            label={
              view.blocked ? t('devices.access.openSettings') : t('devices.access.allow')
            }
            width="full"
            onPress={view.blocked ? openSettings : requestAccess}
            testID="device-setup-allow"
          />
        </SetupMessage>
      );
    }

    case 'bluetoothOff': {
      const canTurnOn = canTurnOnBluetooth();

      return (
        <SetupMessage
          icon={BluetoothOff}
          title={t('devices.bluetoothOff.title')}
          body={
            canTurnOn
              ? t('devices.bluetoothOff.bodySetup')
              : `${t('devices.bluetoothOff.bodySetup')} ${t('devices.bluetoothOff.iosHint')}`
          }
        >
          {canTurnOn ? (
            <Button
              label={t('devices.bluetoothOff.turnOn')}
              width="full"
              onPress={enableBluetooth}
            />
          ) : null}
        </SetupMessage>
      );
    }

    case 'unsupported':
      return <SetupMessage icon={Ban} title={t('devices.unsupported')} />;

    case 'searching': {
      const savedIds = new Set(
        saved.filter((record) => record.id !== replaceId).map((record) => record.deviceId)
      );
      const ranked = rankDiscovered(found, savedIds);
      const alreadyAddedNames = ranked.alreadyAdded.map((device) => {
        const record = saved.find((entry) => entry.deviceId === device.id);
        return `${sensorTitle(record ?? {}, t)} (${device.advertisedName})`;
      });

      return (
        <SetupResults
          ranked={ranked}
          alreadyAddedNames={alreadyAddedNames}
          ended={view.ended}
          error={view.error}
          showTips={showTips}
          throttled={throttled}
          onPick={pick}
          onSearchAgain={searchAgain}
        />
      );
    }

    case 'connecting': {
      const isPreparing = deviceStatus(link, view.device.id) === 'preparing';

      return (
        <View accessibilityLiveRegion="polite" className="items-center gap-4 py-12">
          <ActivityIndicator size="large" color={theme.colors.accent.primary} />
          <Text className="text-center text-lg font-semibold text-text-primary">
            {isPreparing
              ? t('devices.setup.preparing')
              : t('devices.setup.connectingTo', { name: view.device.advertisedName })}
          </Text>
        </View>
      );
    }

    case 'tilt':
      return (
        <TiltCheck
          advertisedName={view.device.advertisedName}
          saving={saving}
          onConfirm={() => void save()}
          onReject={reject}
        />
      );

    case 'failed': {
      const category = DEVICE_ERROR_CATEGORY[view.code];
      const copy = DEVICE_ERROR_COPY[view.code];

      return (
        <SetupMessage icon={CircleAlert} title={t(copy.titleKey)} body={t(copy.bodyKey)}>
          {category === 'retry' ? (
            <>
              {showOtherAppHint(state) ? (
                <Text className="text-base text-text-secondary">
                  {t('devices.setup.otherAppHint')}
                </Text>
              ) : null}
              <TroubleshootingTips />
              <Button
                label={t('devices.setup.tryAgain')}
                width="full"
                onPress={() => dispatch({ type: 'retry' })}
              />
            </>
          ) : null}
          <TextButton
            label={t('devices.setup.reject')}
            tone="muted"
            align="center"
            onPress={reject}
          />
        </SetupMessage>
      );
    }

    case 'done':
      return (
        <SetupMessage
          icon={CircleCheck}
          title={t('devices.setup.doneTitle')}
          body={t('devices.setup.doneBody')}
        >
          <TextInput
            label={t('devices.setup.nameLabel')}
            value={name}
            onChangeText={setName}
            maxLength={NAME_MAX_LENGTH}
          />
          <Button
            label={t('devices.setup.done')}
            width="full"
            onPress={() => void finish()}
            testID="device-setup-done"
          />
        </SetupMessage>
      );
  }
}
