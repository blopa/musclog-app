import AsyncStorage from '@react-native-async-storage/async-storage';

import { REST_GAME_HIGHSCORE } from '@/constants/misc';
import { createListeners } from '@/utils/createListeners';
import { handleError } from '@/utils/handleError';
import { createSerialQueue } from '@/utils/serialQueue';

let best: number | null = null;
const queue = createSerialQueue();
const { subscribe, notify } = createListeners();

function enqueue(task: () => Promise<void>): Promise<void> {
  return queue.run(async () => {
    try {
      await task();
    } catch (error) {
      void handleError(error, 'restGameHighscore', { showSnackbar: false });
    }
  });
}

function setBest(value: number): void {
  if (value === best) {
    return;
  }

  best = value;
  notify();
}

function parseStored(raw: string | null): number {
  const value = Number(raw);

  return raw !== null && Number.isSafeInteger(value) && value > 0 ? value : 0;
}

async function ensureLoaded(): Promise<number> {
  if (best !== null) {
    return best;
  }

  const stored = parseStored(await AsyncStorage.getItem(REST_GAME_HIGHSCORE));
  setBest(stored);

  return stored;
}

export function loadRestGameHighscore(): Promise<void> {
  return enqueue(async () => {
    await ensureLoaded();
  });
}

export function recordRestGameStreak(streak: number): Promise<void> {
  return enqueue(async () => {
    const current = await ensureLoaded();
    if (streak <= current) {
      return;
    }

    await AsyncStorage.setItem(REST_GAME_HIGHSCORE, String(streak));
    setBest(streak);
  });
}

export function getRestGameHighscore(): number | null {
  return best;
}

export const subscribeRestGameHighscore = subscribe;
