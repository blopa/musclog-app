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

  it('reports a checksum mismatch as an error', () => {
    reportAiEvent('local-model-checksum-mismatch', { model: 'gemma', revision: 'r1' });

    expect(jest.mocked(reportMessage).mock.calls[0][1]).toMatchObject({ level: 'error' });
  });
});
