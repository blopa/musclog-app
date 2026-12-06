const mockManagerInstances: MockManager[] = [];

interface MockManager {
  destroy: jest.Mock;
  state: jest.Mock;
  onStateChange: jest.Mock;
  startDeviceScan: jest.Mock;
  stopDeviceScan: jest.Mock;
  connectToDevice: jest.Mock;
  cancelDeviceConnection: jest.Mock;
  onDeviceDisconnected: jest.Mock;
  discoverAllServicesAndCharacteristicsForDevice: jest.Mock;
  servicesForDevice: jest.Mock;
  characteristicsForDevice: jest.Mock;
  readCharacteristicForDevice: jest.Mock;
  writeCharacteristicWithResponseForDevice: jest.Mock;
  writeCharacteristicWithoutResponseForDevice: jest.Mock;
  monitorCharacteristicForDevice: jest.Mock;
}

jest.mock('react-native-ble-plx', () => {
  class BleError extends Error {
    errorCode: number;

    constructor(errorCode: number) {
      super(`ble ${errorCode}`);
      this.errorCode = errorCode;
    }
  }

  class BleManager {
    constructor() {
      Object.assign(this, {
        destroy: jest.fn().mockResolvedValue(undefined),
        state: jest.fn().mockResolvedValue('PoweredOn'),
        onStateChange: jest.fn(() => ({ remove: jest.fn() })),
        startDeviceScan: jest.fn().mockResolvedValue(undefined),
        stopDeviceScan: jest.fn().mockResolvedValue(undefined),
        connectToDevice: jest.fn().mockResolvedValue({}),
        cancelDeviceConnection: jest.fn().mockResolvedValue({}),
        onDeviceDisconnected: jest.fn(() => ({ remove: jest.fn() })),
        discoverAllServicesAndCharacteristicsForDevice: jest.fn().mockResolvedValue({}),
        servicesForDevice: jest
          .fn()
          .mockResolvedValue([{ uuid: '0000ffe0-0000-1000-8000-00805f9b34fb' }]),
        characteristicsForDevice: jest
          .fn()
          .mockResolvedValue([{ uuid: '0000ffe1-0000-1000-8000-00805f9b34fb' }]),
        readCharacteristicForDevice: jest.fn().mockResolvedValue({ value: 'AQID' }),
        writeCharacteristicWithResponseForDevice: jest.fn().mockResolvedValue({}),
        writeCharacteristicWithoutResponseForDevice: jest.fn().mockResolvedValue({}),
        monitorCharacteristicForDevice: jest.fn(() => ({ remove: jest.fn() })),
      });
      mockManagerInstances.push(this as unknown as MockManager);
    }
  }

  return {
    BleError,
    BleErrorCode: {
      OperationCancelled: 2,
      OperationTimedOut: 3,
      BluetoothUnsupported: 100,
      BluetoothUnauthorized: 101,
      BluetoothPoweredOff: 102,
      DeviceConnectionFailed: 200,
      DeviceDisconnected: 201,
      DeviceNotFound: 204,
      DeviceNotConnected: 205,
      ServiceNotFound: 302,
      CharacteristicNotifyChangeFailed: 403,
      ScanStartFailed: 600,
      LocationServicesDisabled: 601,
    },
    BleManager,
    ScanMode: { LowLatency: 2 },
    State: {
      Unknown: 'Unknown',
      Resetting: 'Resetting',
      Unsupported: 'Unsupported',
      Unauthorized: 'Unauthorized',
      PoweredOff: 'PoweredOff',
      PoweredOn: 'PoweredOn',
    },
  };
});

jest.mock('@/services/devices/bluetoothAccess', () => ({
  readBluetoothAccess: jest.fn().mockResolvedValue('granted'),
  requestBluetoothAccess: jest.fn().mockResolvedValue('granted'),
}));

import { BleError } from 'react-native-ble-plx';

import {
  advertisementFromDevice,
  createBlePlxScaleRadio,
  MANAGER_IDLE_MS,
} from '@/services/scales/blePlxScaleRadio';
import { ScaleRadioError } from '@/services/scales/radioErrors';

const FFE1 = '0000ffe100001000800000805f9b34fb';

function lastManager(): MockManager {
  return mockManagerInstances[mockManagerInstances.length - 1];
}

async function flush() {
  for (let tick = 0; tick < 10; tick += 1) {
    await Promise.resolve();
  }
}

describe('blePlxScaleRadio', () => {
  beforeEach(() => {
    mockManagerInstances.length = 0;
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('creates no BleManager when the module is imported', () => {
    jest.isolateModules(() => {
      require('@/services/scales/blePlxScaleRadio');
    });

    expect(mockManagerInstances).toHaveLength(0);
  });

  it('creates no BleManager when the radio is built, and only after a first use', async () => {
    const radio = createBlePlxScaleRadio();

    expect(mockManagerInstances).toHaveLength(0);
    expect(radio.isManagerAlive()).toBe(false);

    await radio.readAdapter();

    expect(mockManagerInstances).toHaveLength(1);
    expect(radio.isManagerAlive()).toBe(true);
  });

  it('reads access without touching the manager', async () => {
    const radio = createBlePlxScaleRadio();

    await expect(radio.readAccess()).resolves.toBe('granted');
    await expect(radio.requestAccess()).resolves.toBe('granted');

    expect(mockManagerInstances).toHaveLength(0);
  });

  it('destroys the manager after it has been idle, and not before', async () => {
    const radio = createBlePlxScaleRadio();
    await radio.readAdapter();
    const manager = lastManager();

    jest.advanceTimersByTime(MANAGER_IDLE_MS - 1);
    expect(manager.destroy).not.toHaveBeenCalled();

    jest.advanceTimersByTime(1);
    await flush();

    expect(manager.destroy).toHaveBeenCalledTimes(1);
    expect(radio.isManagerAlive()).toBe(false);
  });

  it('keeps the manager while a scan is running and starts the idle clock when it stops', async () => {
    const radio = createBlePlxScaleRadio();
    const stop = radio.scan({
      serviceUuids: null,
      onAdvertisement: jest.fn(),
      onError: jest.fn(),
    });
    await flush();
    const manager = lastManager();

    jest.advanceTimersByTime(MANAGER_IDLE_MS * 3);
    expect(manager.destroy).not.toHaveBeenCalled();

    stop();
    jest.advanceTimersByTime(MANAGER_IDLE_MS);
    await flush();

    expect(manager.stopDeviceScan).toHaveBeenCalledTimes(1);
    expect(manager.destroy).toHaveBeenCalledTimes(1);
  });

  it('reuses the manager when a new use arrives before the idle time is up', async () => {
    const radio = createBlePlxScaleRadio();
    await radio.readAdapter();
    jest.advanceTimersByTime(MANAGER_IDLE_MS - 1000);
    await radio.readAdapter();
    jest.advanceTimersByTime(MANAGER_IDLE_MS - 1000);

    expect(mockManagerInstances).toHaveLength(1);
    expect(lastManager().destroy).not.toHaveBeenCalled();
  });

  it('builds a new manager after the old one was destroyed', async () => {
    const radio = createBlePlxScaleRadio();
    await radio.readAdapter();
    jest.advanceTimersByTime(MANAGER_IDLE_MS);
    await flush();
    await radio.readAdapter();

    expect(mockManagerInstances).toHaveLength(2);
  });

  it('maps the adapter state', async () => {
    const radio = createBlePlxScaleRadio();
    await radio.readAdapter();
    lastManager().state.mockResolvedValueOnce('PoweredOff');

    await expect(radio.readAdapter()).resolves.toBe('poweredOff');
  });

  it('reports adapter changes and releases the manager when unsubscribed', async () => {
    const radio = createBlePlxScaleRadio();
    const seen: string[] = [];
    const unsubscribe = radio.subscribeAdapter((state) => seen.push(state));
    await flush();
    const manager = lastManager();
    const listener = manager.onStateChange.mock.calls[0][0] as (state: string) => void;
    listener('Resetting');

    expect(seen).toEqual(['resetting']);
    expect(manager.onStateChange.mock.calls[0][1]).toBe(true);

    unsubscribe();
    jest.advanceTimersByTime(MANAGER_IDLE_MS);
    await flush();

    expect(manager.destroy).toHaveBeenCalledTimes(1);
  });

  describe('scan', () => {
    it('hands advertisements over with the manufacturer company id split off', async () => {
      const radio = createBlePlxScaleRadio();
      const onAdvertisement = jest.fn();
      radio.scan({ serviceUuids: ['181b'], onAdvertisement, onError: jest.fn() });
      await flush();
      const manager = lastManager();
      const [uuids, options, listener] = manager.startDeviceScan.mock.calls[0];

      expect(uuids).toEqual(['181b']);
      expect(options).toEqual({ allowDuplicates: true, scanMode: 2 });

      listener(null, {
        id: 'AA:BB:CC:DD:EE:FF',
        name: 'QN-Scale',
        localName: null,
        rssi: -60,
        serviceUUIDs: ['181B'],
        manufacturerData: Buffer.from([0x34, 0x12, 0xaa, 0xbb]).toString('base64'),
        serviceData: { '181B': Buffer.from([1, 2]).toString('base64') },
        rawScanRecord: Buffer.from([2, 1, 6]).toString('base64'),
      });

      expect(onAdvertisement).toHaveBeenCalledTimes(1);
      const advertisement = onAdvertisement.mock.calls[0][0];

      expect(advertisement.address).toBe('AA:BB:CC:DD:EE:FF');
      expect(advertisement.name).toBe('QN-Scale');
      expect(advertisement.localName).toBeNull();
      expect([...advertisement.rawScanRecord]).toEqual([2, 1, 6]);
      expect(advertisement.rssi).toBe(-60);
      expect(advertisement.serviceUuids).toEqual(['0000181b00001000800000805f9b34fb']);
      expect(advertisement.manufacturerData.companyId).toBe(0x1234);
      expect([...advertisement.manufacturerData.data]).toEqual([0xaa, 0xbb]);
      expect(advertisement.serviceData).toHaveLength(1);
      expect(advertisement.serviceData[0].uuid).toBe('0000181b00001000800000805f9b34fb');
      expect([...advertisement.serviceData[0].data]).toEqual([1, 2]);
    });

    it('turns a failed scan into a device error code and stops', async () => {
      const radio = createBlePlxScaleRadio();
      const onError = jest.fn();
      radio.scan({ serviceUuids: null, onAdvertisement: jest.fn(), onError });
      await flush();
      const listener = lastManager().startDeviceScan.mock.calls[0][2];
      listener(new BleError(102 as never, {} as never), null);

      expect(onError).toHaveBeenCalledWith('bluetoothOff');
      expect(lastManager().stopDeviceScan).toHaveBeenCalledTimes(1);
    });

    it('falls back to scanFailed for an error it does not know', async () => {
      const radio = createBlePlxScaleRadio();
      const onError = jest.fn();
      radio.scan({ serviceUuids: null, onAdvertisement: jest.fn(), onError });
      await flush();
      lastManager().startDeviceScan.mock.calls[0][2](new BleError(0 as never, {} as never), null);

      expect(onError).toHaveBeenCalledWith('scanFailed');
    });

    it('reports a rejected scan start', async () => {
      const radio = createBlePlxScaleRadio();
      const onError = jest.fn();
      await radio.readAdapter();
      lastManager().startDeviceScan.mockRejectedValueOnce(new BleError(101 as never, {} as never));
      radio.scan({ serviceUuids: null, onAdvertisement: jest.fn(), onError });
      await flush();

      expect(onError).toHaveBeenCalledWith('accessDenied');
    });

    it('ignores advertisements that arrive after it was stopped, and stops only once', async () => {
      const radio = createBlePlxScaleRadio();
      const onAdvertisement = jest.fn();
      const stop = radio.scan({ serviceUuids: null, onAdvertisement, onError: jest.fn() });
      await flush();
      const manager = lastManager();
      stop();
      stop();
      manager.startDeviceScan.mock.calls[0][2](null, { id: 'x', serviceUUIDs: null });

      expect(onAdvertisement).not.toHaveBeenCalled();
      expect(manager.stopDeviceScan).toHaveBeenCalledTimes(1);
    });

    it('does not start a scan that was stopped before the manager was ready', async () => {
      const radio = createBlePlxScaleRadio();
      const stop = radio.scan({
        serviceUuids: null,
        onAdvertisement: jest.fn(),
        onError: jest.fn(),
      });
      stop();
      await flush();

      expect(
        mockManagerInstances.every((manager) => manager.startDeviceScan.mock.calls.length === 0)
      ).toBe(true);
    });
  });

  describe('advertisementFromDevice', () => {
    it('has no manufacturer data when the advertisement carries fewer than two bytes', () => {
      const advertisement = advertisementFromDevice(
        {
          id: 'x',
          name: null,
          localName: 'Scale',
          rssi: null,
          serviceUUIDs: null,
          manufacturerData: Buffer.from([1]).toString('base64'),
          serviceData: null,
        } as never,
        5
      );

      expect(advertisement.manufacturerData).toBeNull();
      expect(advertisement.localName).toBe('Scale');
      expect(advertisement.rawScanRecord).toBeNull();
      expect(advertisement.serviceUuids).toEqual([]);
      expect(advertisement.serviceData).toEqual([]);
      expect(advertisement.seenAt).toBe(5);
    });
  });

  describe('connect', () => {
    const options = () => ({ timeoutMs: 5000, signal: new AbortController().signal });

    it('opens a session that maps characteristics, reads, writes and subscribes', async () => {
      const radio = createBlePlxScaleRadio();
      const session = await radio.connect('AA:BB', options());
      const manager = lastManager();

      expect(session.characteristics).toEqual([FFE1]);
      expect(manager.connectToDevice.mock.calls[0][0]).toBe('AA:BB');
      expect(manager.connectToDevice.mock.calls[0][1]).toMatchObject({
        autoConnect: false,
        timeout: 5000,
      });

      expect([...(await session.read('FFE1'))]).toEqual([1, 2, 3]);

      await session.write('ffe1', Uint8Array.from([9, 8]), true);
      await session.write('ffe1', Uint8Array.from([7]), false);
      expect(manager.writeCharacteristicWithResponseForDevice.mock.calls[0].slice(0, 3)).toEqual([
        'AA:BB',
        '0000ffe0-0000-1000-8000-00805f9b34fb',
        '0000ffe1-0000-1000-8000-00805f9b34fb',
      ]);
      expect(manager.writeCharacteristicWithResponseForDevice.mock.calls[0][3]).toBe('CQg=');
      expect(manager.writeCharacteristicWithoutResponseForDevice.mock.calls[0][3]).toBe('Bw==');

      const received: number[][] = [];
      const remove = jest.fn();
      manager.monitorCharacteristicForDevice.mockImplementationOnce(
        (_a: string, _s: string, _c: string, listener: (e: unknown, c: unknown) => void) => {
          listener(null, { value: 'AQID' });
          return { remove };
        }
      );
      const unsubscribe = await session.subscribe('ffe1', (bytes) => received.push([...bytes]));

      expect(received).toEqual([[1, 2, 3]]);
      unsubscribe();
      expect(remove).toHaveBeenCalledTimes(1);
    });

    it('rejects a characteristic the device does not have', async () => {
      const radio = createBlePlxScaleRadio();
      const session = await radio.connect('AA:BB', options());

      await expect(session.read('ffe9')).rejects.toMatchObject({ code: 'serviceNotFound' });
    });

    it('tells listeners the link was lost, until it is closed', async () => {
      const radio = createBlePlxScaleRadio();
      const session = await radio.connect('AA:BB', options());
      const lost = jest.fn();
      session.onLost(lost);
      const onDisconnect = lastManager().onDeviceDisconnected.mock.calls[0][1] as () => void;
      onDisconnect();

      expect(lost).toHaveBeenCalledTimes(1);

      await session.close();
      onDisconnect();

      expect(lost).toHaveBeenCalledTimes(1);
    });

    it('hands a failed notification stream to the caller that asked, and not to the link', async () => {
      const radio = createBlePlxScaleRadio();
      const session = await radio.connect('AA:BB', options());
      const lost = jest.fn();
      const failed = jest.fn();
      session.onLost(lost);
      await session.subscribe('ffe1', jest.fn(), failed);
      const listener = lastManager().monitorCharacteristicForDevice.mock.calls[0][3] as (
        error: unknown,
        update: unknown
      ) => void;
      listener(new BleError(2 as never, {} as never), null);
      listener(new BleError(403 as never, {} as never), null);

      expect(failed).toHaveBeenCalledTimes(1);
      expect(failed).toHaveBeenCalledWith('notifyFailed');
      expect(lost).not.toHaveBeenCalled();
    });

    it('treats a failed notification stream as a lost link when nobody listens for it', async () => {
      const radio = createBlePlxScaleRadio();
      const session = await radio.connect('AA:BB', options());
      const lost = jest.fn();
      session.onLost(lost);
      await session.subscribe('ffe1', jest.fn());
      const listener = lastManager().monitorCharacteristicForDevice.mock.calls[0][3] as (
        error: unknown,
        update: unknown
      ) => void;
      listener(new BleError(2 as never, {} as never), null);

      expect(lost).not.toHaveBeenCalled();

      listener(new BleError(403 as never, {} as never), null);

      expect(lost).toHaveBeenCalledTimes(1);
    });

    it('closes the link once, keeps the manager until then and never throws', async () => {
      const radio = createBlePlxScaleRadio();
      const session = await radio.connect('AA:BB', options());
      const manager = lastManager();
      manager.cancelDeviceConnection.mockRejectedValueOnce(new Error('gone'));

      jest.advanceTimersByTime(MANAGER_IDLE_MS * 2);
      expect(manager.destroy).not.toHaveBeenCalled();

      await session.close();
      await session.close();
      jest.advanceTimersByTime(MANAGER_IDLE_MS);
      await flush();

      expect(manager.cancelDeviceConnection).toHaveBeenCalledTimes(1);
      expect(manager.destroy).toHaveBeenCalledTimes(1);
    });

    it('gives up after the timeout, cancels the attempt and frees the manager', async () => {
      const radio = createBlePlxScaleRadio();
      await radio.readAdapter();
      const manager = lastManager();
      manager.connectToDevice.mockReturnValueOnce(new Promise(() => undefined));
      const attempt = radio.connect('AA:BB', options());
      const settled = attempt.catch((error: unknown) => error);
      await flush();
      jest.advanceTimersByTime(5000);
      const error = await settled;

      expect(error).toBeInstanceOf(ScaleRadioError);
      expect((error as ScaleRadioError).code).toBe('connectTimeout');
      expect(manager.cancelDeviceConnection).toHaveBeenCalledWith('AA:BB');

      jest.advanceTimersByTime(MANAGER_IDLE_MS);
      await flush();

      expect(manager.destroy).toHaveBeenCalledTimes(1);
    });

    it('stops at once when the signal is already aborted', async () => {
      const radio = createBlePlxScaleRadio();
      const controller = new AbortController();
      controller.abort();
      await radio.readAdapter();
      lastManager().connectToDevice.mockReturnValueOnce(new Promise(() => undefined));

      await expect(
        radio.connect('AA:BB', { timeoutMs: 5000, signal: controller.signal })
      ).rejects.toMatchObject({ code: 'connectFailed' });
    });

    it('maps a connection failure from the platform to a device error', async () => {
      const radio = createBlePlxScaleRadio();
      await radio.readAdapter();
      lastManager().connectToDevice.mockRejectedValueOnce(new BleError(204 as never, {} as never));

      await expect(radio.connect('AA:BB', options())).rejects.toMatchObject({
        code: 'deviceNotFound',
      });
    });
  });
});
