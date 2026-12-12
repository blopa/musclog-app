import { isRecord } from '@/utils/isRecord';

const isBlank = (value: unknown) => value === undefined || value === null || value === '';

function sameValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b) || (isBlank(a) && isBlank(b))) {
    return true;
  }

  if (a instanceof Date && b instanceof Date) {
    return a.getTime() === b.getTime();
  }

  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, index) => sameValue(item, b[index]));
  }

  if (isRecord(a) && isRecord(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);

    return [...keys].every((key) => sameValue(a[key], b[key]));
  }

  return false;
}

export function isFormDirty(current: unknown, initial: unknown): boolean {
  return !sameValue(current, initial);
}
