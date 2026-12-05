import AsyncStorage from '@react-native-async-storage/async-storage';

import { REST_GAME_HIGHSCORE } from '@/constants/misc';
import { handleError } from '@/utils/handleError';

let best: number | null = null;
let queue: Promise<void> = Promise.resolve();
const listeners = new Set<() => void>();

function enqueue(task: () => Promise<void>): Promise<void> {
  const run = queue.then(async () => {
    try {
      await task();
    } catch (error) {
      void handleError(error, 'restGameHighscore', { showSnackbar: false });
    }
  });
  queue = run;

  return run;
}

function setBest(value: number): void {
  if (value === best) {
    return;
  }

  best = value;
  for (const listener of listeners) {
    listener();
  }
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

export function subscribeRestGameHighscore(listener: () => void): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}
