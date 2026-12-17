import { reportMessage } from './sentry';

export type AiTelemetryEvent =
  | 'ai-structured-reply-unusable'
  | 'ai-structured-reply-repaired'
  | 'ai-structured-reply-truncated'
  | 'local-model-checksum-mismatch'
  | 'local-model-projector-failed'
  | 'ai-meal-look-unusable'
  | 'ai-meal-estimate-empty'
  | 'ai-meal-items-unusable'
  | 'voice-command-unusable'
  | 'voice-router-mismatch';

const LEVELS: Record<AiTelemetryEvent, 'warning' | 'info' | 'error'> = {
  'ai-structured-reply-unusable': 'warning',
  'ai-structured-reply-repaired': 'info',
  'ai-structured-reply-truncated': 'warning',
  'local-model-checksum-mismatch': 'error',
  'local-model-projector-failed': 'error',
  'ai-meal-look-unusable': 'warning',
  'ai-meal-estimate-empty': 'warning',
  'ai-meal-items-unusable': 'warning',
  'voice-command-unusable': 'warning',
  'voice-router-mismatch': 'error',
};

export type AiTelemetryTags = Record<string, string | number | boolean | undefined>;

export function aiTelemetryTags(tags: AiTelemetryTags): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(tags)) {
    if (value !== undefined) {
      out[key] = String(value);
    }
  }

  return out;
}

export function reportAiEvent(event: AiTelemetryEvent, tags: AiTelemetryTags = {}): void {
  const clean = aiTelemetryTags(tags);

  reportMessage(event, {
    level: LEVELS[event],
    tags: clean,
    fingerprint: [event, clean.provider ?? '', clean.operation ?? ''],
  });
}
