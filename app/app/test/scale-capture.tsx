import { documentDirectory, makeDirectoryAsync, writeAsStringAsync } from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Button } from 'platework/src/components/Button';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, ScrollView, Text, TextInput, View } from 'react-native';

import { NavigationMenu } from '@/components/NavigationMenu';
import { ScreenLayout } from '@/components/ScreenLayout';
import {
  type SaveReadingResult,
  ScaleReadingService,
} from '@/database/services/ScaleReadingService';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeepScreenAwake } from '@/hooks/useKeepScreenAwake';
import { createScaleAdapters } from '@/services/scales/adapterRegistry';
import { blePlxScaleRadio } from '@/services/scales/blePlxScaleRadio';
import type { LiveReadEvent, LiveReadProfile } from '@/services/scales/liveSession';
import { type ScaleListenerEvent, startScaleListener } from '@/services/scales/scaleListener';
import {
  createSimulatedScaleRadio,
  SIMULATED_SCALE_SCENARIOS,
  type SimulatedScaleScenario,
} from '@/services/scales/simulatedScaleRadio';
import type { ScaleAdapterState, ScaleRadio } from '@/services/scales/types';
import { getAppBuildInfo } from '@/utils/appBuildInfo';
import type { BluetoothAccess } from '@/utils/devices/bluetoothReadiness';
import {
  BROADCAST_ADAPTER_NAMES,
  broadcastInputFrom,
  decodeBroadcast,
  recogniseBroadcast,
} from '@/utils/scales/broadcast/decodeBroadcast';
import type { BroadcastFamily } from '@/utils/scales/broadcast/types';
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
import type { BodyFatProfile } from '@/utils/scales/readingPolicy';
import type { WeighInState } from '@/utils/scales/weighInMachine';

const CAPTURE_DIRECTORY_NAME = 'scale-capture';
const ADVERTISEMENT_REPEAT_MS = 2000;
const LIST_REFRESH_MS = 500;
const CONNECT_TIMEOUT_MS = 20_000;
const MAX_LISTED_DEVICES = 40;
const SIMULATED_FAST_TIME_SCALE = 10;
const NO_BODY_FAT_PROFILE: BodyFatProfile = { heightCm: null, birthDate: null, sex: null };

interface ListedDevice {
  address: string;
  label: string;
  rssi: number | null;
  count: number;
  hasManufacturerData: boolean;
  adapterName: string | null;
  broadcast: ListedBroadcast | null;
}

interface ListedBroadcast {
  family: BroadcastFamily;
  weightKg: number | null;
  locked: boolean;
}

interface ShownWeighIn {
  address: string;
  adapter: string;
  state: WeighInState;
}

interface SavedReading {
  id: string;
  status: 'saved' | 'pending';
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function birthDateFromAge(age: number): Date {
  const today = new Date();

  return new Date(today.getFullYear() - age, today.getMonth(), today.getDate());
}

function broadcastFromAdvertisement(
  advertisement: Parameters<typeof broadcastInputFrom>[0]
): ListedBroadcast | null {
  const input = broadcastInputFrom(advertisement);
  const reading = decodeBroadcast(input);
  if (reading) {
    return { family: reading.family, weightKg: reading.weightKg, locked: reading.stable === true };
  }

  const family = recogniseBroadcast(input);
  return family ? { family, weightKg: null, locked: false } : null;
}

function describeBroadcast(
  broadcast: ListedBroadcast,
  formatWeight: (kg: number) => string
): string {
  const name = BROADCAST_ADAPTER_NAMES[broadcast.family];
  const weight =
    broadcast.weightKg === null ? 'no weight yet' : `${formatWeight(broadcast.weightKg)} kg`;

  return `Broadcast: ${name} · ${weight}${broadcast.locked ? ' · locked' : ''}`;
}

function describeSaveResult(result: SaveReadingResult): string {
  switch (result.kind) {
    case 'saved':
      return `Saved ${result.metricIds.length} metric row(s)${
        result.dropped.length > 0
          ? `; left out: ${result.dropped.map((entry) => `${entry.value} (${entry.reason})`).join(', ')}`
          : ''
      }`;
    case 'pending':
      return `Held for review (${result.reason}): nothing saved to your weight rows yet`;
    case 'duplicate':
      return `Not saved: already recorded (${result.of})`;
    case 'rejected':
      return `Not saved: ${result.reason}`;
  }
}

export default function ScaleCaptureScreen() {
  const [adapters] = useState(() => createScaleAdapters());
  const [label, setLabel] = useState('');
  const [heightText, setHeightText] = useState('');
  const [ageText, setAgeText] = useState('');
  const [weightText, setWeightText] = useState('');
  const [sex, setSex] = useState<'male' | 'female' | null>(null);
  const [simulated, setSimulated] = useState(false);
  const [scenario, setScenario] = useState<SimulatedScaleScenario>('qnBroadcast');
  const [fast, setFast] = useState(true);
  const [reading, setReading] = useState(false);
  const [access, setAccess] = useState<BluetoothAccess | null>(null);
  const [adapter, setAdapter] = useState<ScaleAdapterState | null>(null);
  const [listening, setListening] = useState(false);
  const [connected, setConnected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [devices, setDevices] = useState<ListedDevice[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [deviceQuery, setDeviceQuery] = useState('');
  const [eventCount, setEventCount] = useState(0);
  const [status, setStatus] = useState('Nothing captured yet');
  const [savedUri, setSavedUri] = useState<string | null>(null);
  const [isSharingAvailable, setIsSharingAvailable] = useState(false);
  const [weighIns, setWeighIns] = useState<Record<string, ShownWeighIn>>({});
  const [latestAddress, setLatestAddress] = useState<string | null>(null);
  const [finals, setFinals] = useState<number[]>([]);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const [savedReading, setSavedReading] = useState<SavedReading | null>(null);
  const { formatDecimal } = useFormatAppNumber();

  const startedAtRef = useRef(0);
  const eventsRef = useRef<CapturedEvent[]>([]);
  const lastAdvertisementRef = useRef(new Map<string, CapturedAdvertisement>());
  const listedRef = useRef(new Map<string, ListedDevice>());
  const listenerRef = useRef<{ stop: () => void } | null>(null);
  const sessionRef = useRef<Awaited<ReturnType<ScaleRadio['connect']>> | null>(null);
  const cleanupRef = useRef<(() => void)[]>([]);

  useKeepScreenAwake('scale-capture', listening || connected !== null);

  const createRadio = useCallback(
    (): ScaleRadio =>
      simulated
        ? createSimulatedScaleRadio({
            scenario,
            timeScale: fast ? SIMULATED_FAST_TIME_SCALE : 1,
          })
        : blePlxScaleRadio,
    [fast, scenario, simulated]
  );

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

  const stopListening = useCallback(() => {
    listenerRef.current?.stop();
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

    return () => {
      listenerRef.current?.stop();
      for (const cleanup of cleanups.splice(0)) {
        cleanup();
      }

      void sessionRef.current?.close();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void createRadio()
      .readAccess()
      .then((next) => {
        if (!cancelled) {
          setAccess(next);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [createRadio]);

  useEffect(() => {
    if (!listening) {
      return undefined;
    }

    const timer = setInterval(() => {
      setDevices(
        [...listedRef.current.values()]
          .sort(
            (left, right) =>
              Number(right.broadcast !== null) - Number(left.broadcast !== null) ||
              (right.rssi ?? -200) - (left.rssi ?? -200)
          )
          .slice(0, MAX_LISTED_DEVICES)
      );
    }, LIST_REFRESH_MS);

    return () => clearInterval(timer);
  }, [listening]);

  const requestAccess = useCallback(async () => {
    setAccess(await createRadio().requestAccess());
  }, [createRadio]);

  const selfTest = useCallback(async () => {
    setBusy(true);
    const bridgeless = (globalThis as { RN$Bridgeless?: boolean }).RN$Bridgeless === true;
    try {
      const state = await createRadio().readAdapter();
      setAdapter(state);
      note('self-test', 'note', {
        message: `adapter ${state}; simulated ${simulated}; bridgeless ${bridgeless}; ${Platform.OS} ${Platform.Version}`,
      });
      setStatus(`Radio answered: adapter ${state}, bridgeless ${bridgeless}`);
    } catch (error) {
      note('self-test', 'error', {
        message: `radio failed; bridgeless ${bridgeless}; ${describeError(error)}`,
      });
      setStatus(`Radio failed: ${describeError(error)}`);
    } finally {
      setBusy(false);
    }
  }, [createRadio, note, simulated]);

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
          note(address, 'reading', {
            message: 'live',
            values: { weightKg: event.weightKg, impedanceOhm: event.impedanceOhm },
          });
          return;
      }
    },
    [note]
  );

  const handleWeighIn = useCallback(
    (address: string, adapterName: string, state: WeighInState) => {
      setWeighIns((current) => ({
        ...current,
        [address]: { address, adapter: adapterName, state },
      }));
      setLatestAddress(address);
      if (state.kind === 'final') {
        const { reading: final } = state;
        setFinals((current) => [...current, final.weightKg]);
        note(address, 'reading', {
          message: 'final',
          values: {
            adapter: adapterName,
            weightKg: final.weightKg,
            impedanceOhm: final.impedanceOhm,
          },
        });
      } else if (state.kind === 'error') {
        note(address, 'error', { message: `weigh-in: ${state.code}` });
      }
    },
    [note]
  );

  const handleListenerEvent = useCallback(
    (event: ScaleListenerEvent) => {
      switch (event.type) {
        case 'listening':
          setListening(true);
          setStatus('Listening. Step on the scale or wake it so it advertises.');
          return;
        case 'connecting':
          setReading(true);
          setStatus(`Live read: connecting to ${event.address}`);
          note(event.address, 'connect', { message: 'connecting' });
          return;
        case 'blocked':
          setListening(false);
          setStatus(`Not listening: ${event.code}`);
          note('listener', 'error', { message: event.code });
          return;
        case 'advertisement': {
          const captured = advertisementFromScan(
            event.advertisement,
            Date.now() - startedAtRef.current
          );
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
            adapterName: event.adapterName,
            broadcast: broadcastFromAdvertisement(event.advertisement),
          });
          return;
        }

        case 'gatt':
          handleLiveEvent(event.address, event.event);
          return;
        case 'result':
          note(event.address, 'reading', {
            message: 'result',
            values: {
              adapter: event.result.adapterName,
              weightKg: event.result.weightKg,
              impedanceOhm: event.result.impedanceOhm,
              historyCount: event.result.historyCount,
              ...event.result.metrics,
            },
          });
          return;
        case 'weighIn':
          handleWeighIn(event.address, event.adapter, event.state);
          return;
        case 'stopped':
          listenerRef.current = null;
          setListening(false);
          setReading(false);
          setStatus(`Stopped: ${event.reason}`);
          return;
      }
    },
    [handleLiveEvent, handleWeighIn, note, record]
  );

  const startListening = useCallback(
    (addresses: string[] | null, profile: LiveReadProfile | null) => {
      listenerRef.current?.stop();
      listenerRef.current = startScaleListener({
        radio: createRadio(),
        adapters,
        addresses,
        profile,
        onEvent: handleListenerEvent,
      });
    },
    [adapters, createRadio, handleListenerEvent]
  );

  const selectDevice = useCallback((address: string) => {
    setSelected(address);
  }, []);

  const profile = useMemo(
    () => parseLiveProfile(heightText, ageText, sex, weightText),
    [ageText, heightText, sex, weightText]
  );
  const selectedDevice = devices.find((device) => device.address === selected) ?? null;
  const matchedAdapterName = selectedDevice?.adapterName ?? null;
  const visibleDevices = filterDevices(deviceQuery, devices, selected);
  const filterActive = deviceQuery.trim() !== '';
  const shown = weighIns[selected ?? latestAddress ?? ''] ?? null;
  const bodyFatProfile = useMemo<BodyFatProfile>(
    () =>
      profile
        ? { heightCm: profile.heightCm, birthDate: birthDateFromAge(profile.age), sex: profile.sex }
        : NO_BODY_FAT_PROFILE,
    [profile]
  );

  const startLiveRead = useCallback(() => {
    if (!selected || !profile) {
      return;
    }

    setStatus(`Live read: waiting for ${selected} to advertise`);
    startListening([selected], profile);
  }, [profile, selected, startListening]);

  const connectAndLog = useCallback(async () => {
    if (!selected || sessionRef.current) {
      return;
    }

    stopListening();
    setBusy(true);
    setStatus(`Connecting to ${selected}`);
    note(selected, 'connect', { message: 'connecting' });
    try {
      const session = await createRadio().connect(selected, {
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
  }, [createRadio, disconnect, note, selected, stopListening]);

  const saveWeighIn = useCallback(async () => {
    if (!shown || shown.state.kind !== 'final') {
      return;
    }

    setBusy(true);
    try {
      const result = await ScaleReadingService.saveReading({
        scaleDeviceId: shown.address,
        reading: shown.state.reading,
        profile: bodyFatProfile,
      });
      setSaveStatus(describeSaveResult(result));
      setSavedReading(
        result.kind === 'saved' || result.kind === 'pending'
          ? { id: result.readingId, status: result.kind }
          : null
      );
    } catch (error) {
      setSaveStatus(`Could not save: ${describeError(error)}`);
    } finally {
      setBusy(false);
    }
  }, [bodyFatProfile, shown]);

  const undoSave = useCallback(async () => {
    if (!savedReading) {
      return;
    }

    const result = await ScaleReadingService.undo(savedReading.id);
    setSaveStatus(result.undone ? 'Undone: the rows are deleted' : `Not undone: ${result.reason}`);
    if (result.undone) {
      setSavedReading(null);
    }
  }, [savedReading]);

  const confirmPending = useCallback(async () => {
    if (!savedReading) {
      return;
    }

    const result = await ScaleReadingService.confirmPending(savedReading.id);
    setSaveStatus(
      result.confirmed
        ? `Saved ${result.metricIds.length} metric row(s)`
        : `Not saved: ${result.reason}`
    );
    setSavedReading(result.confirmed ? { id: savedReading.id, status: 'saved' } : savedReading);
  }, [savedReading]);

  const dismissPending = useCallback(async () => {
    if (!savedReading) {
      return;
    }

    const dismissed = await ScaleReadingService.dismissPending(savedReading.id);
    setSaveStatus(dismissed ? 'Dismissed: no weight kept' : 'Could not dismiss');
    if (dismissed) {
      setSavedReading(null);
    }
  }, [savedReading]);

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
    setWeighIns({});
    setFinals([]);
    setLatestAddress(null);
    setSaveStatus(null);
    setSavedReading(null);
    setEventCount(0);
    setSavedUri(null);
    setStatus('Cleared');
  }, []);

  const accessGranted = access === 'granted';
  const shownState = shown?.state ?? null;

  return (
    <ScreenLayout bottomBar={<NavigationMenu />}>
      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        <View className="gap-4 p-4">
          <View>
            <Text className="text-2xl font-bold text-text-primary">Scale capture</Text>
            <Text className="text-text-secondary">
              Dev tool. Listening and Connect never write to the scale. Live read writes only the
              protocol frames the matched adapter sends. Save to my data writes real weight rows;
              Undo removes them.
            </Text>
          </View>

          <View className="gap-1 rounded-control border border-border-light bg-bg-primary p-3">
            <Text className="text-xs text-text-tertiary">
              Access: {access ?? '…'} · adapter: {adapter ?? 'not read yet'}
            </Text>
            <Text className="text-xs text-text-tertiary">{eventCount} events captured</Text>
            <Text className="text-sm text-text-primary">{status}</Text>
          </View>

          <View className="gap-2 rounded-control border border-border-light bg-bg-primary p-3">
            <Text className="text-lg font-semibold text-text-primary">Simulated scale</Text>
            <Text className="text-xs text-text-tertiary">
              Replays recorded frames through the same engine, with no Bluetooth. Stop listening
              before you change it.
            </Text>
            <View className="flex-row flex-wrap gap-2">
              <Button
                label={simulated ? 'Simulated: on' : 'Simulated: off'}
                variant={simulated ? 'accent' : 'outline'}
                onPress={() => setSimulated((current) => !current)}
                disabled={listening || connected !== null}
              />
              <Button
                label={fast ? 'Fast replay (10×)' : 'Real time'}
                variant="outline"
                onPress={() => setFast((current) => !current)}
                disabled={!simulated || listening}
              />
            </View>
            {simulated ? (
              <View className="flex-row flex-wrap gap-2">
                {SIMULATED_SCALE_SCENARIOS.map((name) => (
                  <Button
                    key={name}
                    label={name}
                    variant={scenario === name ? 'accent' : 'outline'}
                    onPress={() => setScenario(name)}
                    disabled={listening}
                  />
                ))}
              </View>
            ) : null}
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
            {listening ? (
              <Button label="Stop listening" variant="outline" onPress={stopListening} />
            ) : (
              <Button
                label="Start listening"
                onPress={() => startListening(null, null)}
                disabled={!accessGranted || busy}
              />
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
                label={`${device.label} · ${device.rssi ?? '?'} dBm · ${device.count}×${device.hasManufacturerData ? ' · mfr' : ''}${device.adapterName ? ` · ${device.adapterName}` : ''}${device.broadcast ? ` · ${describeBroadcast(device.broadcast, (kg) => formatDecimal(kg, 2))}` : ''}`}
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

          <View className="gap-2 rounded-control border border-border-light bg-bg-primary p-3">
            <Text className="text-lg font-semibold text-text-primary">Weigh-in</Text>
            {shownState?.kind === 'final' ? (
              <Text className="text-2xl font-bold text-text-primary">
                Final: {formatDecimal(shownState.reading.weightKg, 2)} kg
              </Text>
            ) : null}
            {shownState?.kind === 'live' ? (
              <Text className="text-2xl font-bold text-text-primary">
                Measuring: {formatDecimal(shownState.weightKg, 2)} kg
              </Text>
            ) : null}
            {shownState?.kind === 'error' ? (
              <Text className="text-2xl font-bold text-text-primary">Error: {shownState.code}</Text>
            ) : null}
            {shownState === null || shownState.kind === 'idle' ? (
              <Text className="text-sm text-text-secondary">Waiting for the scale</Text>
            ) : null}
            {shown ? (
              <Text className="text-xs text-text-tertiary">
                {shown.adapter} · {shown.address}
              </Text>
            ) : null}
            {shownState?.kind === 'final' ? (
              <Text className="text-sm text-text-primary">
                Impedance{' '}
                {shownState.reading.impedanceOhm === null
                  ? 'none'
                  : `${shownState.reading.impedanceOhm} Ω`}
                {Object.entries(shownState.reading.composition)
                  .map(([metric, entry]) => ` · ${metric} ${entry.value} (${entry.method})`)
                  .join('')}
              </Text>
            ) : null}
            {finals.length > 0 ? (
              <Text className="text-sm text-text-primary">
                Final readings: {finals.map((kg) => `${formatDecimal(kg, 2)} kg`).join(', ')}
              </Text>
            ) : null}
            <Text className="text-xs text-text-tertiary">
              Keep listening, then press or step on the scale. Do not tap Connect on a broadcast
              scale: connecting stops the scan.
            </Text>
            <View className="flex-row flex-wrap gap-2">
              <Button
                label="Save to my data"
                onPress={() => void saveWeighIn()}
                disabled={busy || shownState?.kind !== 'final'}
              />
              {savedReading?.status === 'saved' ? (
                <Button label="Undo" variant="outline" onPress={() => void undoSave()} />
              ) : null}
              {savedReading?.status === 'pending' ? (
                <>
                  <Button label="Yes, it is me" onPress={() => void confirmPending()} />
                  <Button label="Not me" variant="outline" onPress={() => void dismissPending()} />
                </>
              ) : null}
            </View>
            {saveStatus ? <Text className="text-sm text-text-primary">{saveStatus}</Text> : null}
          </View>

          {selected ? (
            <View className="gap-2 rounded-control border border-border-light bg-bg-primary p-3">
              <Text className="text-lg font-semibold text-text-primary">Live read</Text>
              <Text className="text-xs text-text-tertiary">
                For scales that accept a connection. The values typed here are the profile the scale
                needs for a body-composition estimate, and the profile Save to my data uses.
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
                slot 1. Type your real values.
              </Text>
              {reading ? (
                <Button label="Cancel live read" variant="outline" onPress={stopListening} />
              ) : (
                <Button
                  label="Live read (sends the adapter's protocol frames to the scale)"
                  onPress={startLiveRead}
                  disabled={!matchedAdapterName || !profile || busy || connected !== null}
                />
              )}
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
    </ScreenLayout>
  );
}
