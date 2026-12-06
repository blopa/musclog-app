import { documentDirectory, makeDirectoryAsync, writeAsStringAsync } from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, Text, TextInput, View } from 'react-native';

import { MasterLayout } from '@/components/MasterLayout';
import { Button } from '@/components/theme/Button';
import { useKeepScreenAwake } from '@/hooks/useKeepScreenAwake';
import { blePlxScaleRadio } from '@/services/scales/blePlxScaleRadio';
import type { GattSession, ScaleAdapterState } from '@/services/scales/types';
import { getAppBuildInfo } from '@/utils/appBuildInfo';
import type { BluetoothAccess } from '@/utils/devices/bluetoothReadiness';
import {
  advertisementFromScan,
  buildCaptureFile,
  bytesToHex,
  type CapturedAdvertisement,
  type CapturedEvent,
  captureFileName,
  gattEvent,
  type GattEventKind,
  isNewAdvertisementInfo,
  serializeCaptureFile,
  summarizeCapture,
} from '@/utils/scales/captureLog';

const CAPTURE_DIRECTORY_NAME = 'scale-capture';
const ADVERTISEMENT_REPEAT_MS = 2000;
const LIST_REFRESH_MS = 500;
const CONNECT_TIMEOUT_MS = 20_000;
const MAX_LISTED_DEVICES = 40;

interface ListedDevice {
  address: string;
  label: string;
  rssi: number | null;
  count: number;
  hasManufacturerData: boolean;
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export default function ScaleCaptureScreen() {
  const [label, setLabel] = useState('');
  const [access, setAccess] = useState<BluetoothAccess | null>(null);
  const [adapter, setAdapter] = useState<ScaleAdapterState | null>(null);
  const [scanning, setScanning] = useState(false);
  const [connected, setConnected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [devices, setDevices] = useState<ListedDevice[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [eventCount, setEventCount] = useState(0);
  const [status, setStatus] = useState('Nothing captured yet');
  const [savedUri, setSavedUri] = useState<string | null>(null);
  const [isSharingAvailable, setIsSharingAvailable] = useState(false);

  const startedAtRef = useRef(0);
  const eventsRef = useRef<CapturedEvent[]>([]);
  const lastAdvertisementRef = useRef(new Map<string, CapturedAdvertisement>());
  const listedRef = useRef(new Map<string, ListedDevice>());
  const stopScanRef = useRef<(() => void) | null>(null);
  const sessionRef = useRef<GattSession | null>(null);
  const cleanupRef = useRef<(() => void)[]>([]);

  useKeepScreenAwake('scale-capture', scanning || connected !== null);

  const record = useCallback((event: CapturedEvent) => {
    eventsRef.current.push(event);
    setEventCount(eventsRef.current.length);
  }, []);

  const note = useCallback(
    (address: string, kind: GattEventKind, fields: Parameters<typeof gattEvent>[3] = {}) => {
      record(gattEvent(address, Date.now() - startedAtRef.current, kind, fields));
    },
    [record]
  );

  const stopScan = useCallback(() => {
    stopScanRef.current?.();
    stopScanRef.current = null;
    setScanning(false);
  }, []);

  const disconnect = useCallback(async () => {
    for (const cleanup of cleanupRef.current.splice(0)) {
      cleanup();
    }

    const session = sessionRef.current;
    sessionRef.current = null;
    await session?.close();
    setConnected(null);
  }, []);

  useEffect(() => {
    startedAtRef.current = Date.now();
    const cleanups = cleanupRef.current;
    void Sharing.isAvailableAsync().then(setIsSharingAvailable);
    void blePlxScaleRadio.readAccess().then(setAccess);

    return () => {
      stopScanRef.current?.();
      for (const cleanup of cleanups.splice(0)) {
        cleanup();
      }

      void sessionRef.current?.close();
    };
  }, []);

  useEffect(() => {
    if (!scanning) {
      return undefined;
    }

    const timer = setInterval(() => {
      setDevices(
        [...listedRef.current.values()]
          .sort((left, right) => (right.rssi ?? -200) - (left.rssi ?? -200))
          .slice(0, MAX_LISTED_DEVICES)
      );
    }, LIST_REFRESH_MS);

    return () => clearInterval(timer);
  }, [scanning]);

  const requestAccess = useCallback(async () => {
    setAccess(await blePlxScaleRadio.requestAccess());
  }, []);

  const selfTest = useCallback(async () => {
    setBusy(true);
    const bridgeless = (globalThis as { RN$Bridgeless?: boolean }).RN$Bridgeless === true;
    try {
      const state = await blePlxScaleRadio.readAdapter();
      setAdapter(state);
      note('self-test', 'note', {
        message: `ble-plx BleManager answered; adapter ${state}; bridgeless ${bridgeless}; ${Platform.OS} ${Platform.Version}`,
      });
      setStatus(`ble-plx works: adapter ${state}, bridgeless ${bridgeless}`);
    } catch (error) {
      note('self-test', 'error', {
        message: `ble-plx BleManager failed; bridgeless ${bridgeless}; ${describeError(error)}`,
      });
      setStatus(`ble-plx failed: ${describeError(error)}`);
    } finally {
      setBusy(false);
    }
  }, [note]);

  const startScan = useCallback(() => {
    if (stopScanRef.current) {
      return;
    }

    setScanning(true);
    setStatus('Scanning. Step on the scale or wake it so it advertises.');
    stopScanRef.current = blePlxScaleRadio.scan({
      serviceUuids: null,
      onAdvertisement: (advertisement) => {
        const captured = advertisementFromScan(advertisement, Date.now() - startedAtRef.current);
        const previous = lastAdvertisementRef.current.get(captured.address);
        if (isNewAdvertisementInfo(previous, captured, ADVERTISEMENT_REPEAT_MS)) {
          lastAdvertisementRef.current.set(captured.address, captured);
          record(captured);
        }

        const known = listedRef.current.get(captured.address);
        listedRef.current.set(captured.address, {
          address: captured.address,
          label: captured.localName ?? captured.name ?? '(no name)',
          rssi: captured.rssi,
          count: (known?.count ?? 0) + 1,
          hasManufacturerData: captured.manufacturerData !== null,
        });
      },
      onError: (code) => {
        stopScanRef.current = null;
        setScanning(false);
        setStatus(`Scan stopped: ${code}`);
        note('scan', 'error', { message: code });
      },
    });
  }, [note, record]);

  const connectAndLog = useCallback(async () => {
    if (!selected || sessionRef.current) {
      return;
    }

    stopScan();
    setBusy(true);
    setStatus(`Connecting to ${selected}`);
    note(selected, 'connect', { message: 'connecting' });
    try {
      const session = await blePlxScaleRadio.connect(selected, {
        timeoutMs: CONNECT_TIMEOUT_MS,
        signal: new AbortController().signal,
      });
      sessionRef.current = session;
      setConnected(selected);
      note(selected, 'connect', { message: 'connected' });
      cleanupRef.current.push(
        session.onLost(() => {
          note(selected, 'disconnect', { message: 'link lost' });
          setStatus('The scale dropped the link');
          void disconnect();
        })
      );

      for (const uuid of session.characteristics) {
        note(selected, 'characteristic', { uuid });
      }

      for (const uuid of session.characteristics) {
        try {
          note(selected, 'read', { uuid, hex: bytesToHex(await session.read(uuid)) });
        } catch (error) {
          note(selected, 'error', { uuid, message: `read: ${describeError(error)}` });
        }
      }

      for (const uuid of session.characteristics) {
        try {
          const unsubscribe = await session.subscribe(
            uuid,
            (bytes) => note(selected, 'notify', { uuid, hex: bytesToHex(bytes) }),
            (code) => note(selected, 'error', { uuid, message: `notify: ${code}` })
          );
          cleanupRef.current.push(unsubscribe);
        } catch (error) {
          note(selected, 'error', { uuid, message: `subscribe: ${describeError(error)}` });
        }
      }

      setStatus('Connected and listening. Step on the scale, then Save.');
    } catch (error) {
      note(selected, 'error', { message: `connect: ${describeError(error)}` });
      setStatus(`Could not connect: ${describeError(error)}`);
    } finally {
      setBusy(false);
    }
  }, [disconnect, note, selected, stopScan]);

  const save = useCallback(async () => {
    const baseDirectory = documentDirectory;
    if (!baseDirectory) {
      setStatus('No documents directory on this device');
      return;
    }

    setBusy(true);
    try {
      const buildInfo = getAppBuildInfo();
      const file = buildCaptureFile(
        {
          platform: buildInfo.platform,
          osVersion: buildInfo.osVersion,
          appVersion: buildInfo.appVersion,
          startedAt: startedAtRef.current,
          label: label.trim() === '' ? null : label.trim(),
        },
        eventsRef.current
      );
      const directory = `${baseDirectory}${CAPTURE_DIRECTORY_NAME}/`;
      await makeDirectoryAsync(directory, { intermediates: true });
      const uri = `${directory}${captureFileName(startedAtRef.current)}`;
      await writeAsStringAsync(uri, serializeCaptureFile(file));
      setSavedUri(uri);
      const summary = summarizeCapture(file);
      setStatus(
        `Saved ${summary.advertisements} advertisements and ${summary.gattEvents} GATT events from ${summary.addresses} devices`
      );
    } catch (error) {
      setStatus(`Could not save: ${describeError(error)}`);
    } finally {
      setBusy(false);
    }
  }, [label]);

  const share = useCallback(async () => {
    if (!savedUri) {
      return;
    }

    try {
      await Sharing.shareAsync(savedUri, { mimeType: 'application/json' });
    } catch (error) {
      setStatus(`Could not share: ${describeError(error)}`);
    }
  }, [savedUri]);

  const clear = useCallback(() => {
    eventsRef.current = [];
    lastAdvertisementRef.current.clear();
    listedRef.current.clear();
    startedAtRef.current = Date.now();
    setDevices([]);
    setEventCount(0);
    setSavedUri(null);
    setStatus('Cleared');
  }, []);

  const accessGranted = access === 'granted';

  return (
    <MasterLayout>
      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        <View className="gap-4 p-4">
          <View>
            <Text className="text-2xl font-bold text-text-primary">Scale capture</Text>
            <Text className="text-text-secondary">
              Dev tool. It scans, reads and subscribes. It never writes to a device.
            </Text>
          </View>

          <View className="gap-1 rounded-control border border-border-light bg-bg-primary p-3">
            <Text className="text-xs text-text-tertiary">
              Access: {access ?? '…'} · adapter: {adapter ?? 'not read yet'}
            </Text>
            <Text className="text-xs text-text-tertiary">{eventCount} events captured</Text>
            <Text className="text-sm text-text-primary">{status}</Text>
          </View>

          <TextInput
            value={label}
            onChangeText={setLabel}
            placeholder="Label, e.g. Renpho on Pixel, or InBody on iPhone"
            autoCapitalize="none"
            className="rounded-control border border-border-light bg-bg-primary p-3 text-text-primary"
          />

          <View className="flex-row flex-wrap gap-2">
            {accessGranted ? null : <Button label="Allow Bluetooth" onPress={requestAccess} />}
            <Button label="Self-test" variant="outline" onPress={selfTest} disabled={busy} />
            {scanning ? (
              <Button label="Stop scan" variant="outline" onPress={stopScan} />
            ) : (
              <Button label="Start scan" onPress={startScan} disabled={!accessGranted || busy} />
            )}
          </View>

          <View className="gap-2">
            <Text className="text-lg font-semibold text-text-primary">
              Nearby ({devices.length})
            </Text>
            {devices.map((device) => (
              <Button
                key={device.address}
                label={`${device.label} · ${device.rssi ?? '?'} dBm · ${device.count}×${device.hasManufacturerData ? ' · mfr' : ''}`}
                variant={selected === device.address ? 'accent' : 'outline'}
                onPress={() => setSelected(device.address)}
              />
            ))}
          </View>

          <View className="flex-row flex-wrap gap-2">
            {connected ? (
              <Button label="Disconnect" variant="outline" onPress={() => void disconnect()} />
            ) : (
              <Button
                label="Connect and log GATT"
                onPress={() => void connectAndLog()}
                disabled={!selected || busy}
              />
            )}
          </View>
          {selected ? (
            <Text className="text-xs text-text-tertiary">Selected: {selected}</Text>
          ) : null}

          <View className="flex-row flex-wrap gap-2">
            <Button
              label="Save file"
              onPress={() => void save()}
              disabled={busy || eventCount === 0}
            />
            <Button
              label="Share file"
              variant="outline"
              onPress={() => void share()}
              disabled={!savedUri || !isSharingAvailable}
            />
            <Button label="Clear" variant="outline" onPress={clear} />
          </View>
          {savedUri ? <Text className="text-xs text-text-tertiary">{savedUri}</Text> : null}
        </View>
      </ScrollView>
    </MasterLayout>
  );
}
