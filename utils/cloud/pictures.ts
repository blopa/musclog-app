import { isRecord } from '@/utils/isRecord';

import { parseBoundedJson } from './boundedJson';

const PICTURE_KEYS: readonly string[] = ['image', 'mealImageUri', 'imageUri', 'avatar'];
const LOCAL_PICTURE = /^(?:data|file|content|blob|ph|assets-library):/;

const isPicture = (key: string, value: unknown): boolean =>
  typeof value === 'string' &&
  (LOCAL_PICTURE.test(value) || (PICTURE_KEYS.includes(key) && !value.startsWith('https://')));

function parse(text: unknown): Record<string, unknown> | null {
  const value = parseBoundedJson(String(text));
  return isRecord(value) ? value : null;
}

const isOnlyAPicture = ({ type }: Record<string, unknown>): boolean => type === 'image';

export function withoutPictures(text: unknown): unknown {
  const document = parse(text);

  if (!document) {
    return text;
  }

  if (isOnlyAPicture(document)) {
    return null;
  }

  const kept = Object.entries(document).filter(([key, value]) => !isPicture(key, value));
  return kept.length < Object.keys(document).length
    ? JSON.stringify(Object.fromEntries(kept))
    : text;
}

export function withOwnPictures(pulled: unknown, local: unknown): unknown {
  const own = parse(local);

  if (!own) {
    return pulled;
  }

  if (isOnlyAPicture(own)) {
    return pulled ?? local;
  }

  const document = parse(pulled);
  const pictures = Object.entries(own).filter(([key, value]) => isPicture(key, value));
  return document && pictures.length > 0
    ? JSON.stringify({ ...Object.fromEntries(pictures), ...document })
    : pulled;
}
