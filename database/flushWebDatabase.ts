import { Platform } from 'react-native';

import { database } from '@/database/database-instance';

type LokiHandle = {
  saveDatabase: (callback: () => void) => void;
  autosaveDisable?: () => void;
  persistenceAdapter?: { operationInProgress?: boolean } | null;
};

type LokiAdapterShape = {
  underlyingAdapter?: { _driver?: { loki?: LokiHandle } };
  _driver?: { loki?: LokiHandle };
};

const IDLE_POLL_MS = 25;
export const WEB_DATABASE_IDLE_TIMEOUT_MS = 10_000;

function webLoki(): LokiHandle | null {
  if (Platform.OS !== 'web') {
    return null;
  }

  const adapter = database.adapter as unknown as LokiAdapterShape | undefined;
  return adapter?.underlyingAdapter?._driver?.loki ?? adapter?._driver?.loki ?? null;
}

export async function flushWebDatabase(): Promise<void> {
  const loki = webLoki();
  if (!loki) {
    return;
  }

  await new Promise<void>((resolve) => {
    loki.saveDatabase(() => resolve());
  });
}

export async function waitForWebDatabaseIdle(
  timeoutMs: number = WEB_DATABASE_IDLE_TIMEOUT_MS
): Promise<void> {
  const loki = webLoki();
  if (!loki) {
    return;
  }

  loki.autosaveDisable?.();

  const deadline = Date.now() + timeoutMs;
  while (loki.persistenceAdapter?.operationInProgress && Date.now() < deadline) {
    await new Promise<void>((resolve) => setTimeout(resolve, IDLE_POLL_MS));
  }
}
