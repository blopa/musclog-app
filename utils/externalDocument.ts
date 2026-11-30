import { isRecord } from '@/utils/isRecord';

export type EnvelopeError = 'notAnObject' | 'wrongSchema' | 'invalidVersion' | 'newerVersion';

export type DocumentParseError = 'empty' | 'tooLarge' | 'notJson' | EnvelopeError;

export type NormalizerError<E extends string> = Exclude<E, 'empty' | 'tooLarge' | 'notJson'>;

export type EnvelopeResult =
  { ok: true; record: Record<string, unknown> } | { ok: false; error: EnvelopeError };

export function readEnvelope(
  raw: unknown,
  { schemaId, major }: { schemaId: string; major: number }
): EnvelopeResult {
  if (!isRecord(raw)) {
    return { ok: false, error: 'notAnObject' };
  }

  if (raw.schema !== schemaId) {
    return { ok: false, error: 'wrongSchema' };
  }

  const version = raw.version;
  if (typeof version !== 'number' || !Number.isFinite(version) || version < 1) {
    return { ok: false, error: 'invalidVersion' };
  }

  if (Math.trunc(version) > major) {
    return { ok: false, error: 'newerVersion' };
  }

  return { ok: true, record: raw };
}

export function trimmedText(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }

  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : undefined;
}
