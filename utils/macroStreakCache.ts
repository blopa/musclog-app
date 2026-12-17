import AsyncStorage from '@react-native-async-storage/async-storage';

import { MACRO_STREAK_STATE } from '@/constants/misc';

export async function invalidateMacroStreakCache(): Promise<void> {
  try {
    await AsyncStorage.removeItem(MACRO_STREAK_STATE);
  } catch {}
}
