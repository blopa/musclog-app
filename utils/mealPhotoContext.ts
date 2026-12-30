import type { AddedFat, MealOrigin, MealPhotoDraft } from './mealPhotoDraft';
import { prompts, promptText } from './promptText';

export type MealPhotoContext = {
  description: string;
  tags: string[];
  name?: string;
  origin?: MealOrigin | null;
  addedFat?: AddedFat | null;
};

export function mealPhotoContextFromDraft(draft: MealPhotoDraft): MealPhotoContext {
  return {
    description: draft.description.trim(),
    tags: draft.tags,
    name: draft.name.trim(),
    origin: draft.origin,
    addedFat: draft.addedFat,
  };
}

export function formatMealPhotoContext(
  context: MealPhotoContext | null | undefined
): string | undefined {
  if (!context) {
    return undefined;
  }

  const originLines: Record<MealOrigin, string> = prompts.mealPhoto.origins;
  const fatLines: Record<AddedFat, string> = prompts.mealPhoto.addedFats;
  const lines: string[] = [];
  const name = context.name?.trim();
  const description = context.description?.trim();
  if (name) {
    lines.push(promptText(prompts.mealPhoto.context.name, { name }));
  }

  if (description) {
    lines.push(promptText(prompts.mealPhoto.context.description, { description }));
  }

  if (context.origin) {
    lines.push(
      promptText(prompts.mealPhoto.context.origin, { origin: originLines[context.origin] })
    );
  }

  if (context.addedFat) {
    lines.push(
      promptText(prompts.mealPhoto.context.addedFat, { addedFat: fatLines[context.addedFat] })
    );
  }

  if (context.tags.length > 0) {
    lines.push(promptText(prompts.mealPhoto.context.tags, { tags: context.tags.join(', ') }));
  }

  return lines.length > 0 ? lines.join('\n') : undefined;
}
