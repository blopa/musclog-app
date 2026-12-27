import { randomUUID } from 'expo-crypto';

import { isRecord } from '@/utils/isRecord';

export type CustomHeader = { name: string; value: string };

export type CustomHeaderDraft = CustomHeader & { id: string };

export function toCustomHeaderDraft({ name, value }: CustomHeader): CustomHeaderDraft {
  return { id: randomUUID(), name, value };
}

export type CustomHeaderProblem = 'name' | 'reserved' | 'repeated' | 'value';

const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const HEADER_VALUE = /^[\x20-\x7e]+$/;

// Set by the HTTP stack itself (RFC 9110); a second value breaks the request.
const RESERVED_NAMES = new Set([
  'accept-encoding',
  'connection',
  'content-encoding',
  'content-length',
  'content-type',
  'expect',
  'host',
  'keep-alive',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
]);

export function cleanCustomHeaders(headers: readonly CustomHeader[]): CustomHeader[] {
  return headers
    .map(({ name, value }) => ({ name: name.trim(), value: value.trim() }))
    .filter(({ name, value }) => name !== '' || value !== '');
}

function problemOf(
  { name, value }: CustomHeader,
  earlierNames: ReadonlySet<string>
): CustomHeaderProblem | null {
  const lower = name.toLowerCase();

  if (!HEADER_NAME.test(name)) {
    return 'name';
  }

  if (RESERVED_NAMES.has(lower)) {
    return 'reserved';
  }

  if (earlierNames.has(lower)) {
    return 'repeated';
  }

  return HEADER_VALUE.test(value) ? null : 'value';
}

export function findCustomHeaderProblem(
  headers: readonly CustomHeader[]
): CustomHeaderProblem | null {
  const names = new Set<string>();

  for (const header of cleanCustomHeaders(headers)) {
    const problem = problemOf(header, names);
    if (problem) {
      return problem;
    }

    names.add(header.name.toLowerCase());
  }

  return null;
}

export function serializeCustomHeaders(headers: readonly CustomHeader[]): string {
  const cleaned = cleanCustomHeaders(headers);

  return cleaned.length ? JSON.stringify(cleaned) : '';
}

export function parseCustomHeaders(stored: string): CustomHeader[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stored);
  } catch {
    return [];
  }

  if (!Array.isArray(parsed)) {
    return [];
  }

  const names = new Set<string>();

  return parsed.filter((entry): entry is CustomHeader => {
    if (!isRecord(entry) || typeof entry.name !== 'string' || typeof entry.value !== 'string') {
      return false;
    }

    if (problemOf({ name: entry.name, value: entry.value }, names) !== null) {
      return false;
    }

    names.add(entry.name.toLowerCase());
    return true;
  });
}

export function customHeadersFetch(
  headers: readonly CustomHeader[] | undefined,
  baseFetch?: typeof fetch
): typeof fetch | undefined {
  if (!headers?.length) {
    return baseFetch;
  }

  return (url, init) => {
    const merged = new Headers(init?.headers);
    for (const { name, value } of headers) {
      merged.set(name, value);
    }

    return (baseFetch ?? fetch)(url, { ...init, headers: merged });
  };
}
