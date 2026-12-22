import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ZodType } from 'zod';

import { FORM_DRAFT_KEY_PREFIX } from '@/constants/misc';
import {
  releaseDraftPhotos,
  removeDraftPhotos,
  snapshotDraftPhotos,
} from '@/utils/drafts/draftImages';
import { readEncryptedJson, writeEncryptedJson } from '@/utils/encryptedJsonStorage';
import { isRecord } from '@/utils/isRecord';

const ALL_KINDS = [
  'meal',
  'quickMeal',
  'food',
  'workout',
  'exercise',
  'cameraMeal',
  'generatedMeal',
  'mealEstimate',
] as const;

export type DraftKind = (typeof ALL_KINDS)[number];

const PHOTO_KINDS = [
  'cameraMeal',
  'generatedMeal',
  'mealEstimate',
] as const satisfies readonly DraftKind[];

export type PhotoDraftKind = (typeof PHOTO_KINDS)[number];

const queues = new Map<DraftKind, Promise<unknown>>();

function enqueue<T>(kind: DraftKind, task: () => Promise<T>): Promise<T> {
  const result = (queues.get(kind) ?? Promise.resolve()).then(task);
  queues.set(
    kind,
    result.then(
      () => undefined,
      () => undefined
    )
  );

  return result;
}

const keyFor = (kind: DraftKind) => `${FORM_DRAFT_KEY_PREFIX}${kind}`;

const DAY_MS = 24 * 60 * 60 * 1000;

function hasPhotos(kind: DraftKind): kind is PhotoDraftKind {
  return PHOTO_KINDS.some((photoKind) => photoKind === kind);
}

export function draftLifetimeMs(kind: DraftKind): number {
  return kind === 'quickMeal' || hasPhotos(kind) ? DAY_MS : 7 * DAY_MS;
}

function snapshot(kind: DraftKind) {
  return hasPhotos(kind) ? snapshotDraftPhotos(kind) : [];
}

// Called inside the kind's queue, so expiration cannot remove a newer write.
async function loadEntry(
  kind: DraftKind,
  photos: string[]
): Promise<{ data: unknown; savedAt: number } | null> {
  const stored = await readEncryptedJson(keyFor(kind));
  if (!isRecord(stored) || stored.v !== 1) {
    return null;
  }

  const savedAt =
    typeof stored.savedAt === 'number' && Number.isFinite(stored.savedAt)
      ? stored.savedAt
      : Date.now();
  if (Date.now() - savedAt >= draftLifetimeMs(kind)) {
    await AsyncStorage.removeItem(keyFor(kind));
    await removeDraftPhotos(kind, photos);
    return null;
  }

  if (stored.savedAt !== savedAt) {
    await writeEncryptedJson(keyFor(kind), { v: 1, data: stored.data, savedAt });
  }

  return { data: stored.data, savedAt };
}

export async function readDraftEntry<T>(
  kind: DraftKind,
  schema: ZodType<T>
): Promise<{ data: T; savedAt: number } | null> {
  const photos = snapshot(kind);
  return enqueue(kind, async () => {
    const entry = await loadEntry(kind, photos);
    if (!entry) {
      return null;
    }

    const parsed = schema.safeParse(entry.data);
    return parsed.success ? { data: parsed.data, savedAt: entry.savedAt } : null;
  });
}

export async function readDraft<T>(kind: DraftKind, schema: ZodType<T>): Promise<T | null> {
  return (await readDraftEntry(kind, schema))?.data ?? null;
}

export function writeDraft(kind: DraftKind, data: unknown): Promise<void> {
  return enqueue(kind, async () => {
    await writeEncryptedJson(keyFor(kind), { v: 1, data, savedAt: Date.now() });
    releaseDraftPhotos(data);
  });
}

export async function deleteDraft(kind: DraftKind): Promise<void> {
  const photos = snapshot(kind);
  return enqueue(kind, async () => {
    await AsyncStorage.removeItem(keyFor(kind));
    await removeDraftPhotos(kind, photos);
  });
}

export async function removeOrphanDraftPhotos(): Promise<void> {
  await Promise.all(
    ALL_KINDS.map(async (kind) => {
      const photos = snapshot(kind);
      await enqueue(kind, async () => {
        const entry = await loadEntry(kind, photos);
        if (hasPhotos(kind) && (entry || (await AsyncStorage.getItem(keyFor(kind))) === null)) {
          await removeDraftPhotos(kind, photos, entry?.data);
        }
      });
    })
  );
}
