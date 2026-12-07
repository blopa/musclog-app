import { createLogger } from './logger';

export const LBS_TO_KG = 0.453592;

export const BT_BASE_UUID_SUFFIX = '00001000800000805f9b34fb';

export const bleLog = createLogger('BLE');

export function errMsg(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function normalizeUuid(uuid: string): string {
  const stripped = uuid.replace(/[-{}]/g, '').toLowerCase();
  if (stripped.length === 4) {
    return `0000${stripped}${BT_BASE_UUID_SUFFIX}`;
  }
  if (stripped.length === 8) {
    return `${stripped}${BT_BASE_UUID_SUFFIX}`;
  }

  return stripped;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
