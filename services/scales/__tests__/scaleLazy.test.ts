const mockManagerInstances: { destroy: jest.Mock }[] = [];

jest.mock('react-native-ble-plx', () => {
  class BleManager {
    constructor() {
      Object.assign(this, {
        destroy: jest.fn().mockResolvedValue(undefined),
        state: jest.fn().mockResolvedValue('PoweredOn'),
        onStateChange: jest.fn(() => ({ remove: jest.fn() })),
        startDeviceScan: jest.fn().mockResolvedValue(undefined),
        stopDeviceScan: jest.fn().mockResolvedValue(undefined),
      });
      mockManagerInstances.push(this as unknown as { destroy: jest.Mock });
    }
  }

  return {
    BleError: class BleError extends Error {},
    BleErrorCode: {},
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

jest.mock('buffer', () => jest.requireActual('buffer/'));

import { MANAGER_IDLE_MS } from '@/services/scales/blePlxScaleRadio';
import { createRadioArbiter } from '@/services/devices/radioArbiter';
import * as bluetoothAccess from '@/services/devices/bluetoothAccess';
import type { ScaleListenerEvent } from '@/services/scales/scaleListener';

function freshModules() {
  let modules: {
    blePlxScaleRadio: typeof import('@/services/scales/blePlxScaleRadio').blePlxScaleRadio;
    startScaleListener: typeof import('@/services/scales/scaleListener').startScaleListener;
  } | null = null;

  jest.isolateModules(() => {
    modules = {
      blePlxScaleRadio: require('@/services/scales/blePlxScaleRadio').blePlxScaleRadio,
      startScaleListener: require('@/services/scales/scaleListener').startScaleListener,
    };
    require('@/services/scales/simulatedScaleRadio');
    require('@/services/scales/adapterRegistry');
  });

  if (!modules) {
    throw new Error('modules did not load');
  }

  return modules;
}

async function flush() {
  for (let tick = 0; tick < 10; tick += 1) {
    await Promise.resolve();
  }
}

describe('scale engine is lazy', () => {
  beforeEach(() => {
    mockManagerInstances.length = 0;
    jest.clearAllMocks();
  });

  it('constructs no BleManager when the engine modules are imported', () => {
    jest.isolateModules(() => {
      require('@/services/scales/blePlxScaleRadio');
      require('@/services/scales/scaleListener');
      require('@/services/scales/simulatedScaleRadio');
      require('@/services/scales/adapterRegistry');
    });

    expect(mockManagerInstances).toHaveLength(0);
  });

  it('constructs no BleManager and requests no permission when access is read', async () => {
    const { blePlxScaleRadio } = freshModules();

    await expect(blePlxScaleRadio.readAccess()).resolves.toBe('granted');

    expect(mockManagerInstances).toHaveLength(0);
    expect(bluetoothAccess.requestBluetoothAccess).not.toHaveBeenCalled();
  });

  it('starts blocked without a permission request or a manager when access is denied', async () => {
    const { blePlxScaleRadio, startScaleListener } = freshModules();
    const readAccess = jest
      .spyOn(blePlxScaleRadio, 'readAccess')
      .mockResolvedValue('denied' as never);
    const requestAccess = jest.spyOn(blePlxScaleRadio, 'requestAccess');
    const events: ScaleListenerEvent[] = [];

    startScaleListener({
      radio: blePlxScaleRadio,
      adapters: [],
      addresses: null,
      profile: null,
      onEvent: (event) => events.push(event),
      arbiter: createRadioArbiter(),
    });
    await flush();

    expect(readAccess).toHaveBeenCalled();
    expect(events).toEqual([
      { type: 'blocked', code: 'accessDenied' },
      { type: 'stopped', reason: 'blocked' },
    ]);
    expect(requestAccess).not.toHaveBeenCalled();
    expect(bluetoothAccess.requestBluetoothAccess).not.toHaveBeenCalled();
    expect(mockManagerInstances).toHaveLength(0);
  });

  it('constructs exactly one BleManager when the adapter is read on purpose', async () => {
    jest.useFakeTimers();
    const { blePlxScaleRadio } = freshModules();

    await blePlxScaleRadio.readAdapter();

    expect(mockManagerInstances).toHaveLength(1);

    jest.advanceTimersByTime(MANAGER_IDLE_MS);
    await flush();
    jest.useRealTimers();
  });
});
