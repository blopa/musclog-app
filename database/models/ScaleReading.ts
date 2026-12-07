import { Model } from '@nozbe/watermelondb';
import { field, writer } from '@nozbe/watermelondb/decorators';

import type { ScaleReadingStatus } from '@/utils/scales/types';

export default class ScaleReading extends Model {
  static table = 'scale_readings';

  @field('ble_device_id') declare bleDeviceId: string;
  @field('measured_at') declare measuredAt: number;
  @field('timezone') declare timezone: string;
  @field('payload') declare payload: string;
  @field('memory_key') declare memoryKey: string | null;
  @field('status') declare status: ScaleReadingStatus;
  @field('created_at') declare createdAt: number;
  @field('updated_at') declare updatedAt: number;
  @field('deleted_at') declare deletedAt: number | null;

  @writer
  async markAsDeleted(): Promise<void> {
    await this.update((record) => {
      record.deletedAt = Date.now();
      record.updatedAt = Date.now();
    });
  }
}
