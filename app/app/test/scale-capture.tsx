import { documentDirectory, makeDirectoryAsync, writeAsStringAsync } from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, Text, TextInput, View } from 'react-native';

import { MasterLayout } from '@/components/MasterLayout';
import { Button } from '@/components/theme/Button';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeepScreenAwake } from '@/hooks/useKeepScreenAwake';
import { createScaleAdapters } from '@/services/scales/adapterRegistry';
import { blePlxScaleRadio } from '@/services/scales/blePlxScaleRadio';
import {
  LiveReadError,
  type LiveReadEvent,
  type LiveReadResult,
  matchAdapter,
  runLiveRead,
} from '@/services/scales/liveSession';
import type { GattSession, ScaleAdapterState, ScaleAdvertisement } from '@/services/scales/types';
import { getAppBuildInfo } from '@/utils/appBuildInfo';
import type { BluetoothAccess } from '@/utils/devices/bluetoothReadiness';
import { createWeighInTracker, type WeighInTracker } from '@/utils/scales/broadcastWeighIn';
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
  parseLiveProfile,
  serializeCaptureFile,
  summarizeCapture,
} from '@/utils/scales/captureLog';
import { filterDevices } from '@/utils/scales/deviceFilter';
import { decodeQnBroadcast, type QnBroadcastFrame } from '@/utils/scales/qnBroadcast';

const CAPTURE_DIRECTORY_NAME = 'scale-capture';
const ADVERTISEMENT_REPEAT_MS = 2000;
const LIST_REFRESH_MS = 500;
const CONNECT_TIMEOUT_MS = 20_000;
const LIVE_CONNECT_TIMEOUT_MS = 15_000;
const LIVE_IDLE_TIMEOUT_MS = 45_000;
const MAX_LISTED_DEVICES = 40;
const QN_COMPANY_ID = 0xffff;

interface BroadcastState {
  phase: 'waiting' | 'measuring' | 'locked';
  weightKg: number | null;
  locked: number[];
}

const INITIAL_BROADCAST: BroadcastState = { phase: 'waiting', weightKg: null, locked: [] };

interface ListedDevice {
  address: string;
  label: string;
  rssi: number | null;
  count: number;
  hasManufacturerData: boolean;
  adapterName: string | null;
}

function broadcastHeadline(
  broadcast: BroadcastState,
  formatDecimal: (value: number, maxFractionDigits: number) => string
): string {
  if (broadcast.weightKg === null) {
    return 'Waiting for the scale';
  }

  if (broadcast.phase === 'locked') {
    return `Locked: ${formatDecimal(broadcast.weightKg, 2)} kg`;
  }

  if (broadcast.phase === 'measuring') {
    return `Measuring: ${formatDecimal(broadcast.weightKg, 2)} kg`;
  }

  return 'Waiting for the scale';
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export default function ScaleCaptureScreen() {
  const [adapters] = useState(() => createScaleAdapters());
  const [label, setLabel] = useState('');
  const [heightText, setHeightText] = useState('');
  const [ageText, setAgeText] = useState('');
  const [weightText, setWeightText] = useState('');
  const [sex, setSex] = useState<'male' | 'female' | null>(null);
  const [reading, setReading] = useState(false);
  const [liveWeightKg, setLiveWeightKg] = useState<number | null>(null);
  const [liveResult, setLiveResult] = useState<LiveReadResult | null>(null);
  const [access, setAccess] = useState<BluetoothAccess | null>(null);
  const [adapter, setAdapter] = useState<ScaleAdapterState | null>(null);
  const [scanning, setScanning] = useState(false);
  const [connected, setConnected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [devices, setDevices] = useState<ListedDevice[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [deviceQuery, setDeviceQuery] = useState('');
  const [eventCount, setEventCount] = useState(0);
  const [status, setStatus] = useState('Nothing captured yet');
  const [savedUri, setSavedUri] = useState<string | null>(null);
  const [isSharingAvailable, setIsSharingAvailable] = useState(false);
  const [broadcast, setBroadcast] = useState<BroadcastState>(INITIAL_BROADCAST);
  const [seenBroadcast, setSeenBroadcast] = useState(false);
  const { formatDecimal } = useFormatAppNumber();

  const selectedRef = useRef<string | null>(null);
  const trackersRef = useRef(new Map<string, WeighInTracker>());
  const startedAtRef = useRef(0);
  const eventsRef = useRef<CapturedEvent[]>([]);
  const lastAdvertisementRef = useRef(new Map<string, CapturedAdvertisement>());
  const listedRef = useRef(new Map<string, ListedDevice>());
  const stopScanRef = useRef<(() => void) | null>(null);
  const sessionRef = useRef<GattSession | null>(null);
  const cleanupRef = useRef<(() => void)[]>([]);
  const latestAdvertisementsRef = useRef(new Map<string, ScaleAdvertisement>());
  const liveAbortRef = useRef<AbortController | null>(null);

  useKeepScreenAwake('scale-capture', scanning || connected !== null || reading);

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
      liveAbortRef.current?.abort();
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

  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  const selectDevice = useCallback((address: string) => {
    trackersRef.current.clear();
    setSeenBroadcast(false);
    setBroadcast(INITIAL_BROADCAST);
    setSelected(address);
  }, []);

  const handleBroadcastFrame = useCallback(
    (address: string, frame: QnBroadcastFrame) => {
      let tracker = trackersRef.current.get(address);
      if (!tracker) {
        tracker = createWeighInTracker();
        trackersRef.current.set(address, tracker);
      }

      const event = tracker.push(frame);
      setSeenBroadcast(true);
      if (event?.kind === 'final') {
        note(address, 'reading', {
          message: 'broadcast-final',
          values: { weightKg: event.weightKg, status: frame.status },
        });
      }

      setBroadcast((current) => {
        if (!event) {
          return current;
        }

        if (event.kind === 'live') {
          return { ...current, phase: 'measuring', weightKg: event.weightKg };
        }

        if (event.kind === 'final') {
          return {
            ...current,
            phase: 'locked',
            weightKg: event.weightKg,
            locked: [...current.locked, event.weightKg],
          };
        }

        return { ...current, phase: 'waiting', weightKg: null };
      });
    },
    [note]
  );

  const startScan = useCallback(() => {
    if (stopScanRef.current) {
      return;
    }

    setScanning(true);
    setStatus('Scanning. Step on the scale or wake it so it advertises.');
    stopScanRef.current = blePlxScaleRadio.scan({
      serviceUuids: null,
      onAdvertisement: (advertisement) => {
        latestAdvertisementsRef.current.set(advertisement.address, advertisement);
        if (
          advertisement.manufacturerData?.companyId === QN_COMPANY_ID &&
          advertisement.address === selectedRef.current
        ) {
          const frame = decodeQnBroadcast(advertisement.manufacturerData.data);
          if (frame) {
            handleBroadcastFrame(advertisement.address, frame);
          }
        }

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
          adapterName: matchAdapter(advertisement, adapters)?.name ?? null,
        });
      },
      onError: (code) => {
        stopScanRef.current = null;
        setScanning(false);
        setStatus(`Scan stopped: ${code}`);
        note('scan', 'error', { message: code });
      },
    });
  }, [adapters, handleBroadcastFrame, note, record]);

  const profile = parseLiveProfile(heightText, ageText, sex, weightText);
  const selectedDevice = devices.find((device) => device.address === selected) ?? null;
  const matchedAdapterName = selectedDevice?.adapterName ?? null;
  const visibleDevices = filterDevices(deviceQuery, devices, selected);
  const filterActive = deviceQuery.trim() !== '';

  const handleLiveEvent = useCallback(
    (address: string, event: LiveReadEvent) => {
      switch (event.kind) {
        case 'info':
          note(address, 'note', { message: event.message });
          return;
        case 'tx':
          note(address, 'write', {
            uuid: event.uuid,
            hex: event.hex,
            withResponse: event.withResponse,
          });
          return;
        case 'rx':
          note(address, 'notify', { uuid: event.uuid, hex: event.hex });
          return;
        case 'live':
          setLiveWeightKg(event.weightKg);
          note(address, 'reading', {
            message: 'live',
            values: { weightKg: event.weightKg, impedanceOhm: event.impedanceOhm },
          });
          return;
      }
    },
    [note]
  );

  const startLiveRead = useCallback(async () => {
    const advertisement = selected ? latestAdvertisementsRef.current.get(selected) : undefined;
    if (!selected || !advertisement || !profile || reading || liveAbortRef.current) {
      return;
    }

    stopScan();
    const address = selected;
    const controller = new AbortController();
    liveAbortRef.current = controller;
    setReading(true);
    setLiveWeightKg(null);
    setLiveResult(null);
    setStatus(`Live read: connecting to ${address}`);
    try {
      const result = await runLiveRead({
        radio: blePlxScaleRadio,
        advertisement,
        adapters,
        profile,
        connectTimeoutMs: LIVE_CONNECT_TIMEOUT_MS,
        idleTimeoutMs: LIVE_IDLE_TIMEOUT_MS,
        signal: controller.signal,
        onEvent: (event) => handleLiveEvent(address, event),
      });
      setLiveResult(result);
      note(address, 'reading', {
        message: 'result',
        values: {
          adapter: result.adapterName,
          weightKg: result.weightKg,
          impedanceOhm: result.impedanceOhm,
          historyCount: result.historyCount,
          ...(profile.lastKnownWeightKg !== undefined
            ? { approxWeightKg: profile.lastKnownWeightKg }
            : {}),
          ...result.metrics,
        },
      });
      setStatus(`Live read finished: ${result.weightKg} kg`);
    } catch (error) {
      const message = error instanceof LiveReadError ? error.reason : describeError(error);
      note(address, 'error', { message: `live read: ${message}` });
      setStatus(`Live read failed: ${message}`);
    } finally {
      liveAbortRef.current = null;
      setReading(false);
      setLiveWeightKg(null);
    }
  }, [adapters, handleLiveEvent, note, profile, reading, selected, stopScan]);

  const cancelLiveRead = useCallback(() => {
    liveAbortRef.current?.abort();
  }, []);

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
              Dev tool. Scan and Connect never write. Live read writes only the protocol frames the
              matched adapter sends, and saves nothing to your data.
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
            <TextInput
              value={deviceQuery}
              onChangeText={setDeviceQuery}
              placeholder="Filter devices: address, name or adapter"
              autoCapitalize="none"
              autoCorrect={false}
              className="rounded-control border border-border-light bg-bg-primary p-3 text-text-primary"
            />
            {filterActive ? (
              <Text className="text-xs text-text-tertiary">
                {visibleDevices.length === 0
                  ? 'No device matches the filter'
                  : `Showing ${visibleDevices.length} of ${devices.length} devices`}
              </Text>
            ) : null}
            {visibleDevices.map((device) => (
              <Button
                key={device.address}
                label={`${device.label} · ${device.rssi ?? '?'} dBm · ${device.count}×${device.hasManufacturerData ? ' · mfr' : ''}${device.adapterName ? ` · ${device.adapterName}` : ''}`}
                variant={selected === device.address ? 'accent' : 'outline'}
                onPress={() => selectDevice(device.address)}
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

          {selected ? (
            <View className="gap-2 rounded-control border border-border-light bg-bg-primary p-3">
              <Text className="text-lg font-semibold text-text-primary">
                Broadcast read (no connection)
              </Text>
              {seenBroadcast ? (
                <Text className="text-2xl font-bold text-text-primary">
                  {broadcastHeadline(broadcast, formatDecimal)}
                </Text>
              ) : (
                <Text className="text-sm text-text-secondary">
                  No QN broadcast frames from this device yet
                </Text>
              )}
              {broadcast.locked.length > 0 ? (
                <Text className="text-sm text-text-primary">
                  Locked readings:{' '}
                  {broadcast.locked.map((kg) => `${formatDecimal(kg, 2)} kg`).join(', ')}
                </Text>
              ) : null}
              <Text className="text-xs text-text-tertiary">
                Keep the scan running, then press or step on the scale. Do not tap Connect:
                connecting stops the scan.
              </Text>
              {scanning ? null : (
                <Button label="Start scan" onPress={startScan} disabled={!accessGranted || busy} />
              )}
            </View>
          ) : null}

          {selected ? (
            <View className="gap-2 rounded-control border border-border-light bg-bg-primary p-3">
              <Text className="text-lg font-semibold text-text-primary">Live read</Text>
              <Text className="text-xs text-text-tertiary">
                Only used for the body-composition estimate shown here. Nothing is saved.
              </Text>
              <TextInput
                value={heightText}
                onChangeText={setHeightText}
                placeholder="Height (cm)"
                keyboardType="number-pad"
                editable={!reading}
                className="rounded-control border border-border-light bg-bg-primary p-3 text-text-primary"
              />
              <TextInput
                value={ageText}
                onChangeText={setAgeText}
                placeholder="Age (years)"
                keyboardType="number-pad"
                editable={!reading}
                className="rounded-control border border-border-light bg-bg-primary p-3 text-text-primary"
              />
              <TextInput
                value={weightText}
                onChangeText={setWeightText}
                placeholder="Approx. weight, kg (optional)"
                keyboardType="decimal-pad"
                editable={!reading}
                className="rounded-control border border-border-light bg-bg-primary p-3 text-text-primary"
              />
              <Text className="text-xs text-text-tertiary">
                Some scales need a rough weight to finish a weigh-in.
              </Text>
              <View className="flex-row flex-wrap gap-2">
                <Button
                  label="Male"
                  variant={sex === 'male' ? 'accent' : 'outline'}
                  onPress={() => setSex('male')}
                  disabled={reading}
                />
                <Button
                  label="Female"
                  variant={sex === 'female' ? 'accent' : 'outline'}
                  onPress={() => setSex('female')}
                  disabled={reading}
                />
              </View>
              <Text className="text-xs text-text-tertiary">
                {matchedAdapterName
                  ? `Adapter: ${matchedAdapterName}`
                  : 'No supported adapter matches this device'}
              </Text>
              <Text className="text-xs text-text-tertiary">
                Live read writes the protocol frames the matched adapter normally sends: for a QN
                scale a time sync and a profile frame (the height, age and sex typed above) for user
                slot 1. Type your real values. Nothing is saved to your data.
              </Text>
              {reading ? (
                <Button label="Cancel live read" variant="outline" onPress={cancelLiveRead} />
              ) : (
                <Button
                  label="Live read (sends the adapter's protocol frames to the scale)"
                  onPress={() => void startLiveRead()}
                  disabled={
                    !matchedAdapterName || !profile || busy || reading || connected !== null
                  }
                />
              )}
              {reading && liveWeightKg !== null ? (
                <Text className="text-sm text-text-primary">Live weight: {liveWeightKg} kg</Text>
              ) : null}
              {liveResult ? (
                <View className="gap-1">
                  <Text className="text-sm text-text-primary">
                    Weight {liveResult.weightKg} kg · impedance {liveResult.impedanceOhm} Ω ·
                    history {liveResult.historyCount}
                  </Text>
                  {Object.entries(liveResult.metrics).map(([key, value]) => (
                    <Text key={key} className="font-mono text-xs text-text-secondary">
                      {key}: {String(value)}
                    </Text>
                  ))}
                </View>
              ) : null}
            </View>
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
