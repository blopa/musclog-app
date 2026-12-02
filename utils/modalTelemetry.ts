import { captureMessage } from './sentry';

export type ModalTelemetryEvent =
  'ios-modal-not-presented' | 'ios-modal-hold-expired' | 'ios-modal-orphaned';

export type ModalDropShape = 'beside-another' | 'inside-another' | 'alone';

const LEVELS: Record<ModalTelemetryEvent, 'warning' | 'error'> = {
  'ios-modal-not-presented': 'warning',
  'ios-modal-hold-expired': 'warning',
  'ios-modal-orphaned': 'error',
};

const reported = new Set<string>();

export function dropShape(nested: boolean, others: number): ModalDropShape {
  if (others === 0) {
    return 'alone';
  }

  return nested ? 'inside-another' : 'beside-another';
}

export function reportModalEvent(
  event: ModalTelemetryEvent,
  shape: string,
  tags: Record<string, string> = {}
): void {
  const key = `${event}:${shape}`;
  if (reported.has(key)) {
    return;
  }

  reported.add(key);

  try {
    void captureMessage(event, {
      level: LEVELS[event],
      tags: { ...tags, shape },
      fingerprint: [event, shape],
    }).catch(() => {});
  } catch {}
}
