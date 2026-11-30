import { median } from 'simple-statistics';

export type CombinedExtraction = {
  value: unknown;
  disputed: string[];
};

function closeEnough(a: number, b: number): boolean {
  return Math.abs(a - b) <= Math.max(0.5, 0.05 * Math.max(Math.abs(a), Math.abs(b)));
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeText(value: string): string {
  return value.trim().toLowerCase();
}

function majorityOf(count: number): number {
  return Math.floor(count / 2) + 1;
}

function childPath(path: string, key: string | number): string {
  if (typeof key === 'number') {
    return `${path}[${key}]`;
  }

  return path ? `${path}.${key}` : key;
}

function combineNumbers(values: number[], path: string, arbiter: unknown): CombinedExtraction {
  const most = Math.max(
    ...values.map((value) => values.filter((other) => closeEnough(value, other)).length)
  );
  const middle = median(values);
  const integers = values.every((value) => Number.isInteger(value));
  const agreed = most >= majorityOf(values.length);

  if (!agreed && arbiter !== undefined) {
    return { value: arbiter, disputed: [path] };
  }

  return { value: integers ? Math.round(middle) : middle, disputed: agreed ? [] : [path] };
}

function combineByVote(values: unknown[], path: string, arbiter: unknown): CombinedExtraction {
  const keyOf = (value: unknown) =>
    typeof value === 'string' ? `s:${normalizeText(value)}` : `j:${JSON.stringify(value)}`;
  const counts = new Map<string, number>();
  for (const value of values) {
    counts.set(keyOf(value), (counts.get(keyOf(value)) ?? 0) + 1);
  }

  let winner = values[0];
  let best = 0;
  for (const value of values) {
    const count = counts.get(keyOf(value)) ?? 0;
    if (count > best) {
      best = count;
      winner = value;
    }
  }

  if (best < majorityOf(values.length)) {
    return { value: arbiter !== undefined ? arbiter : winner, disputed: [path] };
  }

  return { value: winner, disputed: [] };
}

const IDENTITY_KEYS = ['date', 'title', 'name', 'productTitle'] as const;

function identityOf(item: unknown): string | null {
  if (!isPlainObject(item)) {
    return null;
  }

  const parts: string[] = [];
  for (const key of IDENTITY_KEYS) {
    const value = item[key];
    if (typeof value === 'string' && value.trim() !== '') {
      parts.push(normalizeText(value));
    }
  }

  return parts.length > 0 ? parts.join('|') : null;
}

function keyByIdentity(list: unknown): Map<string, unknown> | null {
  if (!Array.isArray(list)) {
    return null;
  }

  const byIdentity = new Map<string, unknown>();
  for (const item of list) {
    const identity = identityOf(item);
    if (identity === null || byIdentity.has(identity)) {
      return null;
    }

    byIdentity.set(identity, item);
  }

  return byIdentity;
}

function combineByIdentity(
  values: unknown[][],
  path: string,
  arbiter: unknown
): CombinedExtraction | null {
  const readings: Map<string, unknown>[] = [];
  for (const value of values) {
    const byIdentity = keyByIdentity(value);
    if (byIdentity === null) {
      return null;
    }

    readings.push(byIdentity);
  }

  const order: string[] = [];
  for (const byIdentity of readings) {
    for (const identity of byIdentity.keys()) {
      if (!order.includes(identity)) {
        order.push(identity);
      }
    }
  }

  const needed = majorityOf(values.length);
  const kept = order.filter(
    (identity) => readings.filter((byIdentity) => byIdentity.has(identity)).length >= needed
  );
  const identical = order.every((identity) =>
    readings.every((byIdentity) => byIdentity.has(identity))
  );
  const disputed = identical ? [] : [path];
  const arbiterByIdentity = keyByIdentity(arbiter);
  const combined: unknown[] = [];
  kept.forEach((identity, index) => {
    const item = combineAt(
      readings
        .filter((byIdentity) => byIdentity.has(identity))
        .map((byIdentity) => byIdentity.get(identity)),
      childPath(path, index),
      arbiterByIdentity?.get(identity)
    );
    combined.push(item.value);
    disputed.push(...item.disputed);
  });

  return { value: !identical && Array.isArray(arbiter) ? arbiter : combined, disputed };
}

function combineArrays(values: unknown[][], path: string, arbiter: unknown): CombinedExtraction {
  const aligned = combineByIdentity(values, path, arbiter);
  if (aligned) {
    return aligned;
  }

  const lengthCounts = new Map<number, number>();
  for (const value of values) {
    lengthCounts.set(value.length, (lengthCounts.get(value.length) ?? 0) + 1);
  }

  let length = values[0].length;
  for (const value of values) {
    if ((lengthCounts.get(value.length) ?? 0) > (lengthCounts.get(length) ?? 0)) {
      length = value.length;
    }
  }

  const agreeing = values.filter((value) => value.length === length);
  const lengthsAgree = agreeing.length === values.length;
  const disputed = lengthsAgree ? [] : [path];
  const combined: unknown[] = [];
  for (let index = 0; index < length; index++) {
    const item = combineAt(
      agreeing.map((value) => value[index]),
      childPath(path, index),
      Array.isArray(arbiter) ? arbiter[index] : undefined
    );
    combined.push(item.value);
    disputed.push(...item.disputed);
  }

  return { value: !lengthsAgree && Array.isArray(arbiter) ? arbiter : combined, disputed };
}

function combineObjects(
  values: Record<string, unknown>[],
  path: string,
  arbiter: unknown
): CombinedExtraction {
  const keys: string[] = [];
  for (const value of values) {
    for (const key of Object.keys(value)) {
      if (!keys.includes(key)) {
        keys.push(key);
      }
    }
  }

  const arbiterObject = isPlainObject(arbiter) ? arbiter : null;
  const combined: Record<string, unknown> = {};
  const disputed: string[] = [];
  for (const key of keys) {
    const present = values.filter((value) => key in value && value[key] !== undefined);
    const missingSomewhere = present.length < values.length;
    const settled = arbiterObject ? arbiterObject[key] : undefined;
    if (missingSomewhere) {
      disputed.push(childPath(path, key));
    }

    if (present.length < majorityOf(values.length)) {
      if (settled !== undefined) {
        combined[key] = settled;
      }

      continue;
    }

    const item = combineAt(
      present.map((value) => value[key]),
      childPath(path, key),
      settled
    );
    combined[key] = missingSomewhere && settled !== undefined ? settled : item.value;
    disputed.push(...item.disputed.filter((entry) => !disputed.includes(entry)));
  }

  return { value: combined, disputed };
}

function combineAt(values: unknown[], path: string, arbiter: unknown): CombinedExtraction {
  if (values.length === 1) {
    return { value: values[0], disputed: [] };
  }

  if (values.every((value) => typeof value === 'number' && Number.isFinite(value))) {
    return combineNumbers(values as number[], path, arbiter);
  }

  if (values.every(Array.isArray)) {
    return combineArrays(values as unknown[][], path, arbiter);
  }

  if (values.every(isPlainObject)) {
    return combineObjects(values as Record<string, unknown>[], path, arbiter);
  }

  return combineByVote(values, path, arbiter);
}

export function combineExtractions(
  samples: unknown[],
  options: { arbiter?: unknown } = {}
): CombinedExtraction {
  if (samples.length === 0) {
    return { value: null, disputed: [] };
  }

  const arbiter = options.arbiter === null ? undefined : options.arbiter;

  return combineAt(samples, '', arbiter);
}
