import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ZodType } from 'zod';

import { FORM_DRAFT_KEY_PREFIX } from '@/constants/misc';
import { removeDraftPhotos } from '@/utils/drafts/draftImages';
import { readEncryptedJson, writeEncryptedJson } from '@/utils/encryptedJsonStorage';
import { isRecord } from '@/utils/isRecord';

export type DraftKind =
  | 'meal'
  | 'quickMeal'
  | 'food'
  | 'workout'
  | 'exercise'
  | 'cameraMeal'
  | 'generatedMeal'
  | 'mealEstimate';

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

export function readDraft<T>(kind: DraftKind, schema: ZodType<T>): Promise<T | null> {
  return enqueue(kind, async () => {
    const stored = await readEncryptedJson(keyFor(kind));
    if (!isRecord(stored) || stored.v !== 1) {
      return null;
    }

    const parsed = schema.safeParse(stored.data);

    return parsed.success ? parsed.data : null;
  });
}

export function writeDraft(kind: DraftKind, data: unknown): Promise<void> {
  return enqueue(kind, () => writeEncryptedJson(keyFor(kind), { v: 1, data }));
}

export function deleteDraft(kind: DraftKind): Promise<void> {
  return enqueue(kind, async () => {
    await AsyncStorage.removeItem(keyFor(kind));
    await removeDraftPhotos(kind);
  });
}

export async function removeOrphanDraftPhotos(): Promise<void> {
  await Promise.all(
    PHOTO_KINDS.map((kind) =>
      enqueue(kind, async () => {
        if ((await AsyncStorage.getItem(keyFor(kind))) === null) {
          await removeDraftPhotos(kind);
        }
      })
    )
  );
}
