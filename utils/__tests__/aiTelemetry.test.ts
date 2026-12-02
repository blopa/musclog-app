import { aiTelemetryTags, reportAiEvent } from '../aiTelemetry';
import { reportMessage } from '../sentry';

jest.mock('../sentry', () => ({ reportMessage: jest.fn() }));

describe('aiTelemetryTags', () => {
  it('stringifies values and leaves out the unset ones', () => {
    expect(
      aiTelemetryTags({ provider: 'local', attempts: 2, repaired: true, engine: undefined })
    ).toEqual({
      provider: 'local',
      attempts: '2',
      repaired: 'true',
    });
  });
});

describe('reportAiEvent', () => {
  beforeEach(() => {
    jest.mocked(reportMessage).mockClear();
  });

  it('sends one grouped message per event, provider and operation, with tags only', () => {
    reportAiEvent('ai-structured-reply-unusable', {
      provider: 'on-device',
      operation: 'estimateNutritionFromPhoto',
      engine: 'gguf',
    });

    expect(reportMessage).toHaveBeenCalledWith('ai-structured-reply-unusable', {
      level: 'warning',
      tags: { provider: 'on-device', operation: 'estimateNutritionFromPhoto', engine: 'gguf' },
      fingerprint: ['ai-structured-reply-unusable', 'on-device', 'estimateNutritionFromPhoto'],
    });
  });

  it('reports a rewritten copied chat reply as information, grouped by provider and operation', () => {
    reportAiEvent('ai-chat-reply-copied', { provider: 'on-device', operation: 'sendCoachMessage' });

    expect(reportMessage).toHaveBeenCalledWith('ai-chat-reply-copied', {
      level: 'info',
      tags: { provider: 'on-device', operation: 'sendCoachMessage' },
      fingerprint: ['ai-chat-reply-copied', 'on-device', 'sendCoachMessage'],
    });
  });

  it('reports a checksum mismatch as an error', () => {
    reportAiEvent('local-model-checksum-mismatch', { model: 'gemma', revision: 'r1' });

    expect(jest.mocked(reportMessage).mock.calls[0][1]).toMatchObject({ level: 'error' });
  });
});
