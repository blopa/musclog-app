import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import BleDevice from '@/database/models/BleDevice';
import { sortByLastUsed } from '@/utils/devices/savedDevices';

type DeviceIdentity = { id: string; name: string };

export const SAVED_DEVICE_COLUMNS = ['device_id', 'name', 'nickname', 'last_connected_at'];

export class BleDeviceService {
  static savedQuery() {
    return database.get<BleDevice>('ble_devices').query(Q.where('deleted_at', Q.eq(null)));
  }

  static async getAll(): Promise<BleDevice[]> {
    return sortByLastUsed(await BleDeviceService.savedQuery().fetch());
  }

  static async findByDeviceId(deviceId: string): Promise<BleDevice | null> {
    const results = await database
      .get<BleDevice>('ble_devices')
      .query(Q.where('device_id', deviceId), Q.where('deleted_at', Q.eq(null)))
      .fetch();
    return results[0] ?? null;
  }

  static async save(device: DeviceIdentity): Promise<BleDevice> {
    return database.write(async () => {
      const existing = await BleDeviceService.findByDeviceId(device.id);
      if (existing) {
        return existing;
      }

      const now = Date.now();
      return database.get<BleDevice>('ble_devices').create((record) => {
        record.deviceId = device.id;
        record.name = device.name;
        record.createdAt = now;
        record.updatedAt = now;
      });
    });
  }

  static async markUsed(deviceId: string): Promise<void> {
    await database.write(async (writer) => {
      const record = await BleDeviceService.findByDeviceId(deviceId);
      if (record) {
        await writer.callWriter(() => record.markConnected());
      }
    });
  }

  static async replaceDeviceId(recordId: string, device: DeviceIdentity): Promise<BleDevice> {
    return database.write(async () => {
      const record = await database.get<BleDevice>('ble_devices').find(recordId);
      const now = Date.now();
      await record.update((r) => {
        r.deviceId = device.id;
        r.name = device.name;
        r.lastConnectedAt = now;
        r.updatedAt = now;
      });
      return record;
    });
  }

  static async forget(recordId: string): Promise<void> {
    const record = await database.get<BleDevice>('ble_devices').find(recordId);
    await record.markAsDeleted();
  }
}
