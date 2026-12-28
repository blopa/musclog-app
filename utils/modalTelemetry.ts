import { reportMessage } from './sentry';

export type ModalDropShape = 'beside-another' | 'inside-another' | 'alone';

type ModalEventShapes = {
  'ios-modal-not-presented': ModalDropShape;
  'ios-modal-hold-expired': 'nested-still-presented';
  'ios-modal-orphaned': 'healed' | 'healed-stacked' | 'not-healed';
};

export type ModalTelemetryEvent = keyof ModalEventShapes;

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

export function reportModalEvent<Event extends ModalTelemetryEvent>(
  event: Event,
  shape: ModalEventShapes[Event],
  tags: Record<string, string> = {}
): void {
  const key = `${event}:${shape}:${tags.modal ?? ''}`;
  if (reported.has(key)) {
    return;
  }

  reported.add(key);

  reportMessage(event, {
    level: LEVELS[event],
    tags: { ...tags, shape },
    fingerprint: [event, shape],
  });
}
