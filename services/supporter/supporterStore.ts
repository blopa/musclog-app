// The one owner of the device-local supporter record: one JSON string in AsyncStorage, with an
// in-memory copy screens subscribe to. It imports no SDK and no database, so Profile can show the
// badge without configuring anything. Never throws to a caller.
//
// The record is not a backup item: it is left out of exports, ignored in incoming backups and kept
// through a reseed and "Delete all data" (`constants/exportImport.ts`, `utils/clearAppData.ts`).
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

// Every read and read-merge-write runs one after another, so two writers cannot drop each other.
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

/** `null` when storage cannot be read, which must never be mistaken for "no support". */
async function read(): Promise<SupporterRecord | null> {
  try {
    return parseSupporterRecord(await AsyncStorage.getItem(SUPPORTER_DEVICE_STATE));
  } catch {
    return null;
  }
}

export const subscribeSupporterRecord = subscribe;

/** The record, or null until it has been read once. */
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

/**
 * Applies `change` to the stored record. `change` returns the same object to write nothing. An
 * unreadable record is left alone (writing over it could erase a badge); a failed write still
 * updates this run's copy.
 */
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
      } catch {
        // Kept in memory; the next answer from the store writes it again.
      }
    }

    publish(next);

    return next;
  });
}

/**
 * The one place support is recorded: any CustomerInfo from a purchase, a restore (Musclog Iron's
 * included), the SDK's update listener or the supporter screen. Resolves whether the person is a
 * supporter afterwards.
 */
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

/** Whether the launcher icon should carry the badge. */
export async function shouldBadgeAppIcon(): Promise<boolean> {
  return shouldBadgeIcon(await loadSupporterRecord());
}

/** Tests only. */
export function resetSupporterStore(): void {
  snapshot = null;
  queue = Promise.resolve();
  notify();
}
