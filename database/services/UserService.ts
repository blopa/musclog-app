import { Q } from '@nozbe/watermelondb';
import { randomUUID } from 'expo-crypto';

import { database } from '@/database/database-instance';
import User, {
  type FitnessGoal,
  type Gender,
  type LiftingExperience,
  UserProfileUpdate,
  type WeightGoal,
} from '@/database/models/User';
import { AvatarColor } from '@/types/AvatarColor';
import { AvatarIcon } from '@/types/AvatarIcon';
import {
  clearCurrentUserSyncId,
  getCurrentUserSyncId,
  setCurrentUserSyncId,
} from '@/utils/currentUserStorage';

export class UserService {
  static async getCurrentUser(): Promise<User | null> {
    const storedSyncId = await getCurrentUserSyncId();

    if (storedSyncId) {
      const users = await database
        .get<User>('users')
        .query(Q.where('sync_id', storedSyncId), Q.where('deleted_at', Q.eq(null)))
        .fetch();

      if (users.length > 0) {
        return users[0];
      }

      await clearCurrentUserSyncId();
    }

    const users = await database
      .get<User>('users')
      .query(Q.where('deleted_at', Q.eq(null)))
      .fetch();

    if (users.length === 0) {
      return null;
    }

    const user = users[0];

    await setCurrentUserSyncId(user.syncId);
    return user;
  }

  static async updateUserProfile(data: UserProfileUpdate): Promise<User> {
    const user = await this.getCurrentUser();

    if (!user) {
      throw new Error('No user found. Please initialize user profile first.');
    }

    await user.updateProfile(data);

    return await database.get<User>('users').find(user.id);
  }

  static async initializeUser(initialData: {
    fullName: string;
    dateOfBirth?: number | null;
    gender: Gender;
    fitnessGoal: FitnessGoal;
    weightGoal?: WeightGoal;
    activityLevel: number;
    liftingExperience: LiftingExperience;
    email?: string;
    avatarIcon?: AvatarIcon;
    avatarColor?: AvatarColor;
  }): Promise<User> {
    const existingUser = await this.getCurrentUser();

    if (existingUser) {
      throw new Error('User already exists. Use updateUserProfile instead.');
    }

    const now = Date.now();
    const syncId = randomUUID();

    const user = await database.write(async () => {
      return await database.get<User>('users').create((u) => {
        u.fullName = initialData.fullName;
        u.email = initialData.email ?? '';
        u.dateOfBirth = initialData.dateOfBirth;
        u.gender = initialData.gender;
        u.handedness = 'right';
        u.fitnessGoal = initialData.fitnessGoal;
        u.weightGoal = initialData.weightGoal ?? 'maintain';
        u.activityLevel = initialData.activityLevel;
        u.liftingExperience = initialData.liftingExperience;
        u.avatarIcon = initialData.avatarIcon ?? 'person';
        u.avatarColor = initialData.avatarColor ?? 'blue';
        u.syncId = syncId;
        u.createdAt = now;
        u.updatedAt = now;
      });
    });

    await setCurrentUserSyncId(user.syncId);
    return user;
  }

  static async hasUserProfile(): Promise<boolean> {
    const user = await this.getCurrentUser();
    return user !== null;
  }

  static async ensureSyncId(): Promise<User> {
    const user = await this.getCurrentUser();

    if (!user) {
      throw new Error('No user found. Please initialize user profile first.');
    }

    if (user.syncId) {
      return user;
    }

    const syncId = randomUUID();

    await database.write(async () => {
      await user.update((u) => {
        u.syncId = syncId;
        u.updatedAt = Date.now();
      });
    });

    return await database.get<User>('users').find(user.id);
  }

  static async getSyncId(): Promise<string | null> {
    const user = await this.getCurrentUser();
    if (!user) {
      return null;
    }

    if (!user.syncId) {
      const updatedUser = await this.ensureSyncId();
      return updatedUser.syncId;
    }

    return user.syncId;
  }

  static async linkOAuthAccount(
    provider: 'google' | 'apple' | string,
    accountId: string
  ): Promise<User> {
    const user = await this.getCurrentUser();

    if (!user) {
      throw new Error('No user found. Please initialize user profile first.');
    }

    await database.write(async () => {
      await user.update((u) => {
        u.externalAccountId = accountId;
        u.externalAccountProvider = provider;
        u.updatedAt = Date.now();
      });
    });

    return await database.get<User>('users').find(user.id);
  }

  static async unlinkOAuthAccount(): Promise<User> {
    const user = await this.getCurrentUser();

    if (!user) {
      throw new Error('No user found. Please initialize user profile first.');
    }

    if (!user.externalAccountId) {
      return user;
    }

    await database.write(async () => {
      await user.update((u) => {
        u.externalAccountId = '';
        u.externalAccountProvider = '';
        u.updatedAt = Date.now();
      });
    });

    return await database.get<User>('users').find(user.id);
  }

  static async hasLinkedAccount(): Promise<boolean> {
    const user = await this.getCurrentUser();
    return user !== null && user.externalAccountId !== undefined;
  }
}
