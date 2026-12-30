import { prompts, promptText } from './promptText';

export type MealObservationItem = {
  name: string;
  portion: string;
  preparation?: string;
  confidence: 'high' | 'medium' | 'low';
};

export type MealObservation = {
  mealCount: number;
  scene: string;
  setting: string;
  container: string;
  containerSize: string;
  items: MealObservationItem[];
  scaleCues: string[];
  addedFats: string[];
  extras: string[];
  uncertain: string[];
};

const MAX_TEXT_LENGTH = 120;
const MAX_SCENE_LENGTH = 300;
const MAX_ITEMS = 20;
const MAX_OTHER = 10;
const MAX_MEAL_COUNT = 10;

const cleanText = (value: unknown, max = MAX_TEXT_LENGTH): string =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';

/** The model writes "unknown" when it cannot tell; that is no note at all. */
const cleanNote = (value: unknown, max = MAX_TEXT_LENGTH): string => {
  const text = cleanText(value, max);

  return /^(unknown|n\/a|none|not sure|unclear)\.?$/i.test(text) ? '' : text;
};

const readList = (value: unknown): string[] => {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((entry) => cleanText(entry))
    .filter((text) => text.length > 0)
    .slice(0, MAX_OTHER);
};

const readMealCount = (value: unknown): number => {
  const number = typeof value === 'string' ? Number(value.trim()) : value;

  if (typeof number !== 'number' || !Number.isFinite(number)) {
    return 1;
  }

  return Math.min(MAX_MEAL_COUNT, Math.max(1, Math.round(number)));
};

const readItem = (value: unknown): MealObservationItem | null => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }

  const raw = value as Record<string, unknown>;
  const name = cleanText(raw.name);

  if (!name) {
    return null;
  }

  const preparation = cleanText(raw.preparation);
  const confidence =
    raw.confidence === 'high' || raw.confidence === 'low' || raw.confidence === 'medium'
      ? raw.confidence
      : 'medium';

  return {
    name,
    portion: cleanText(raw.portion),
    ...(preparation ? { preparation } : {}),
    confidence,
  };
};

export function parseMealObservation(value: unknown): MealObservation | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }

  const raw = value as Record<string, unknown>;
  const items = (Array.isArray(raw.items) ? raw.items : [])
    .map(readItem)
    .filter((item): item is MealObservationItem => item !== null)
    .slice(0, MAX_ITEMS);

  if (items.length === 0) {
    return null;
  }

  return {
    mealCount: readMealCount(raw.mealCount),
    scene: cleanNote(raw.scene, MAX_SCENE_LENGTH),
    setting: cleanNote(raw.setting),
    container: cleanNote(raw.container),
    containerSize: cleanNote(raw.containerSize),
    items,
    scaleCues: readList(raw.scaleCues),
    addedFats: readList(raw.addedFats),
    extras: readList(raw.extras),
    uncertain: readList(raw.uncertain),
  };
}

const safe = (text: string): string => text.replace(/[<>]/g, ' ').replace(/\s+/g, ' ').trim();

/** The block appended to the recipe request. No angle brackets: model output sits between word markers. */
export function formatMealObservation(obs: MealObservation): string {
  const text = prompts.mealReview.observation.notes;
  const lines = [promptText(text.intro)];

  if (obs.scene) {
    lines.push(promptText(text.scene, { scene: safe(obs.scene) }));
  }

  if (obs.setting) {
    lines.push(promptText(text.setting, { setting: safe(obs.setting) }));
  }

  if (obs.container && obs.containerSize) {
    lines.push(
      promptText(text.containerWithSize, {
        container: safe(obs.container),
        size: safe(obs.containerSize),
      })
    );
  } else if (obs.container) {
    lines.push(promptText(text.container, { container: safe(obs.container) }));
  } else if (obs.containerSize) {
    lines.push(promptText(text.containerSize, { size: safe(obs.containerSize) }));
  }

  if (obs.mealCount > 1) {
    lines.push(promptText(text.mealCount, { count: obs.mealCount }));
  }

  for (const item of obs.items) {
    const details = [
      safe(item.portion),
      item.preparation ? safe(item.preparation) : '',
      promptText(text.confidence, { level: item.confidence }),
    ].filter((part) => part.length > 0);

    lines.push(`- ${safe(item.name)}: ${details.join(', ')}`);
  }

  for (const section of ['scaleCues', 'addedFats', 'extras', 'uncertain'] as const) {
    if (obs[section].length > 0) {
      lines.push(promptText(text[section], { items: obs[section].map(safe).join('; ') }));
    }
  }

  lines.push(text.end);

  return lines.join('\n');
}
