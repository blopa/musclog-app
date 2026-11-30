import AsyncStorage from '@react-native-async-storage/async-storage';

import { CURRENT_USER_SYNC_ID } from '@/constants/misc';

export async function getCurrentUserSyncId(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(CURRENT_USER_SYNC_ID);
  } catch (error) {
    console.error('Error getting current user sync id from storage:', error);
    return null;
  }
}

export async function setCurrentUserSyncId(syncId: string): Promise<void> {
  try {
    await AsyncStorage.setItem(CURRENT_USER_SYNC_ID, syncId);
  } catch (error) {
    console.error('Error setting current user sync id in storage:', error);
    throw error;
  }
}

export async function clearCurrentUserSyncId(): Promise<void> {
  try {
    await AsyncStorage.removeItem(CURRENT_USER_SYNC_ID);
  } catch (error) {
    console.error('Error clearing current user sync id from storage:', error);
    throw error;
  }
}
