import { Q, type Query } from '@nozbe/watermelondb';

import { SETTINGS } from '@/constants/settingDefinitions';
import { database } from '@/database/database-instance';
import type { EquipmentType } from '@/database/models/Exercise';
import type Gym from '@/database/models/Gym';
import { SettingsService } from '@/database/services/SettingsService';
import {
  type GymPlate,
  type GymSnapshot,
  parseEquipment,
  serializeEquipment,
  serializePlates,
  snapshotFromGymRow,
  toStoredGymWeightKg,
} from '@/utils/gym';
import { handleError } from '@/utils/handleError';
import { truncateCodePoints } from '@/utils/truncateCodePoints';
import type { WeightUnitOverride } from '@/utils/unitConversion';

export interface GymInput {
  name: string;
  barWeightKg: number;
  plates: readonly GymPlate[];
  weightIncrementKg: number;
  equipment: readonly EquipmentType[];
  weightUnit: WeightUnitOverride | null;
}

const DEFAULT_GYM_NAME = 'Gym';

function normalizedName(name: string): string {
  return truncateCodePoints(name.trim(), 60) || DEFAULT_GYM_NAME;
}

export class GymService {
  static gymsQuery(): Query<Gym> {
    return database
      .get<Gym>('gyms')
      .query(Q.where('deleted_at', Q.eq(null)), Q.sortBy('created_at', Q.asc));
  }

  static async getGyms(): Promise<GymSnapshot[]> {
    return (await GymService.gymsQuery().fetch()).map(snapshotFromGymRow);
  }

  static async getGymById(id: string): Promise<GymSnapshot | null> {
    try {
      const gym = await database.get<Gym>('gyms').find(id);
      return gym.deletedAt ? null : snapshotFromGymRow(gym);
    } catch {
      return null;
    }
  }

  static async getActiveGym(): Promise<GymSnapshot | null> {
    const id = await SettingsService.get(SETTINGS.activeGymId);
    return id ? await GymService.getGymById(id) : null;
  }

  static async createGym(
    input: GymInput,
    options: { makeActive?: boolean } = {}
  ): Promise<GymSnapshot> {
    const created = await database.write(async () => {
      const now = Date.now();
      return await database.get<Gym>('gyms').create((gym) => {
        applyInput(gym, input);
        gym.createdAt = now;
        gym.updatedAt = now;
      });
    });

    if (options.makeActive) {
      try {
        await SettingsService.set(SETTINGS.activeGymId, created.id);
      } catch (error) {
        handleError(error, 'GymService.createGym.setActiveGym', { showSnackbar: false });
      }
    }

    return snapshotFromGymRow(created);
  }

  static async updateGym(id: string, input: GymInput): Promise<void> {
    await database.write(async () => {
      const gym = await database.get<Gym>('gyms').find(id);
      if (gym.deletedAt) {
        throw new Error('Cannot update a deleted gym');
      }

      await gym.update((record) => {
        applyInput(record, input);
        record.updatedAt = Date.now();
      });
    });
  }

  static async deleteGym(id: string): Promise<void> {
    const gym = await database.get<Gym>('gyms').find(id);
    await gym.markAsDeleted();

    if ((await SettingsService.get(SETTINGS.activeGymId)) === id) {
      await SettingsService.set(SETTINGS.activeGymId, null);
    }
  }

  static async setActiveGym(id: string | null): Promise<void> {
    await SettingsService.set(SETTINGS.activeGymId, id);
  }

  static async removeEquipment(gymId: string, equipment: EquipmentType): Promise<void> {
    await database.write(async () => {
      const gym = await database.get<Gym>('gyms').find(gymId);
      const remaining = parseEquipment(gym.equipmentJson).filter((type) => type !== equipment);
      await gym.update((record) => {
        record.equipmentJson = serializeEquipment(remaining);
        record.updatedAt = Date.now();
      });
    });
  }
}

function applyInput(gym: Gym, input: GymInput) {
  gym.name = normalizedName(input.name);
  gym.barWeightKg = toStoredGymWeightKg(Math.max(0, input.barWeightKg));
  gym.platesJson = serializePlates(input.plates);
  gym.weightIncrementKg = toStoredGymWeightKg(
    input.weightIncrementKg > 0 ? input.weightIncrementKg : 2.5
  );
  gym.equipmentJson = serializeEquipment(input.equipment);
  gym.weightUnit = input.weightUnit ?? undefined;
}
