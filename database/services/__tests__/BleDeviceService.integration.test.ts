import '@/database/services/__tests__/cycleTestSetup';

import { database } from '@/database/database-instance';
import BleDevice from '@/database/models/BleDevice';
import { BleDeviceService } from '@/database/services/BleDeviceService';

const sensor = (id: string) => ({ id, name: `WT901 ${id}` });

const allRows = () => database.get<BleDevice>('ble_devices').query().fetch();

beforeEach(async () => {
  await database.write(() => database.unsafeResetDatabase());
});

describe('BleDeviceService', () => {
  it('keeps one row when the same sensor is saved twice at once', async () => {
    const [first, second] = await Promise.all([
      BleDeviceService.save(sensor('A')),
      BleDeviceService.save(sensor('A')),
    ]);

    expect(second.id).toBe(first.id);
    expect(await allRows()).toHaveLength(1);
  });

  it('stamps last use only for the saved sensor and ignores an unknown one', async () => {
    await BleDeviceService.save(sensor('A'));

    await BleDeviceService.markUsed('unknown');
    expect((await BleDeviceService.findByDeviceId('A'))?.lastConnectedAt).toBeFalsy();

    await BleDeviceService.markUsed('A');
    expect((await BleDeviceService.findByDeviceId('A'))?.lastConnectedAt).toEqual(
      expect.any(Number)
    );
  });

  it('lists the most recently used first and never used sensors last, newest first', async () => {
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'] });
    try {
      jest.setSystemTime(1_000);
      await BleDeviceService.save(sensor('old'));
      jest.setSystemTime(2_000);
      await BleDeviceService.save(sensor('used'));
      jest.setSystemTime(3_000);
      await BleDeviceService.save(sensor('new'));
      await BleDeviceService.markUsed('used');
    } finally {
      jest.useRealTimers();
    }

    expect((await BleDeviceService.getAll()).map((device) => device.deviceId)).toEqual([
      'used',
      'new',
      'old',
    ]);
  });

  it('keeps name and history when a sensor is set up again under a new id', async () => {
    const saved = await BleDeviceService.save(sensor('OLD'));
    await saved.rename('Bar sensor');

    await BleDeviceService.replaceDeviceId(saved.id, sensor('NEW'));

    const replaced = await BleDeviceService.findByDeviceId('NEW');
    expect(replaced?.id).toBe(saved.id);
    expect(replaced?.displayName).toBe('Bar sensor');
    expect(await BleDeviceService.findByDeviceId('OLD')).toBeNull();
  });

  it('forgets a sensor without destroying its row', async () => {
    const saved = await BleDeviceService.save(sensor('A'));

    await BleDeviceService.forget(saved.id);

    expect(await BleDeviceService.getAll()).toEqual([]);
    expect(await allRows()).toHaveLength(1);
  });
});
