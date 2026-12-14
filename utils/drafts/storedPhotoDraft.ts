import { fromStoredImage, toStoredImage } from '@/utils/drafts/draftImages';
import type { StoredMealPhotoDraft } from '@/utils/drafts/schemas';
import type { MealPhotoDraft } from '@/utils/mealPhotoDraft';

export function toStoredPhotoDraft(draft: MealPhotoDraft): StoredMealPhotoDraft {
  return { ...draft, photos: draft.photos.flatMap((uri) => toStoredImage(uri) ?? []) };
}

export function fromStoredPhotoDraft(saved: StoredMealPhotoDraft): MealPhotoDraft {
  return { ...saved, photos: saved.photos.flatMap((stored) => fromStoredImage(stored) ?? []) };
}
