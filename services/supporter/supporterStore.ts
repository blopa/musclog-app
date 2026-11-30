import AsyncStorage from '@react-native-async-storage/async-storage';

import { SUPPORTER_DEVICE_STATE } from '@/constants/misc';
import type { SupporterProductId } from '@/constants/supporter';
import { createListeners } from '@/utils/createListeners';
import {
  applyCustomerInfo,
  parseSupporterRecord,
  shouldBadgeIcon,
  type SupporterCustomerInfo,
  type SupporterRecord,
} from '@/utils/supporter/supporterState';

let snapshot: SupporterRecord | null = null;
const { subscribe, notify } = createListeners();

let queue: Promise<unknown> = Promise.resolve();

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);

  queue = run.catch(() => undefined);

  return run;
}

function publish(next: SupporterRecord): void {
  snapshot = next;
  notify();
}

async function read(): Promise<SupporterRecord | null> {
  try {
    return parseSupporterRecord(await AsyncStorage.getItem(SUPPORTER_DEVICE_STATE));
  } catch {
    return null;
  }
}

export const subscribeSupporterRecord = subscribe;

export function getSupporterRecordSnapshot(): SupporterRecord | null {
  return snapshot;
}

export function loadSupporterRecord(): Promise<SupporterRecord> {
  return enqueue(async () => {
    const record = await read();

    if (record) {
      publish(record);
    }

    return record ?? snapshot ?? parseSupporterRecord(null);
  });
}

export function updateSupporterRecord(
  change: (record: SupporterRecord) => SupporterRecord
): Promise<SupporterRecord> {
  return enqueue(async () => {
    const current = await read();

    if (!current) {
      const next = change(snapshot ?? parseSupporterRecord(null));

      publish(next);

      return next;
    }

    const next = change(current);

    if (next !== current) {
      try {
        await AsyncStorage.setItem(SUPPORTER_DEVICE_STATE, JSON.stringify(next));
      } catch {}
    }

    publish(next);

    return next;
  });
}

export async function noteCustomerInfo(
  info: SupporterCustomerInfo | null | undefined
): Promise<boolean> {
  try {
    if (!info) {
      return (await loadSupporterRecord()).owned;
    }

    return (await updateSupporterRecord((record) => applyCustomerInfo(record, info))).owned;
  } catch {
    return false;
  }
}

export function startPendingPurchase(
  productId: SupporterProductId,
  nowMs: number
): Promise<SupporterRecord> {
  return updateSupporterRecord((record) => ({
    ...record,
    pending: { productId, sinceMs: nowMs, awaitingApproval: false },
  }));
}

export function markPendingAwaitingApproval(): Promise<SupporterRecord> {
  return updateSupporterRecord((record) =>
    record.pending ? { ...record, pending: { ...record.pending, awaitingApproval: true } } : record
  );
}

export function clearPendingPurchase(): Promise<SupporterRecord> {
  return updateSupporterRecord((record) =>
    record.pending ? { ...record, pending: null } : record
  );
}

export function setSupporterIconBadge(iconBadge: boolean): Promise<SupporterRecord> {
  return updateSupporterRecord((record) => ({ ...record, iconBadge }));
}

export async function shouldBadgeAppIcon(): Promise<boolean> {
  return shouldBadgeIcon(await loadSupporterRecord());
}

export function resetSupporterStore(): void {
  snapshot = null;
  queue = Promise.resolve();
  notify();
}
