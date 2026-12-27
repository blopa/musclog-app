import OpenAI from 'openai';

import { isAiConnectionError } from '../aiErrors';
import { trackMeal } from '../coachMealEstimate';
import { handleError } from '../handleError';

const mockSendOnDeviceStructured = jest.fn();

jest.mock('../onDeviceAi', () => ({
  sendOnDeviceMessage: jest.fn(),
  sendOnDeviceStructured: (...args: unknown[]) => mockSendOnDeviceStructured(...args),
}));

jest.mock('../gemini', () => ({
  configureBasicGenAI: jest.fn(),
  buildGeminiGenerationConfig: jest.fn(() => ({})),
  extractGeminiText: jest.fn(() => ({ text: '', thoughtOnly: false })),
}));

jest.mock('../handleError', () => ({ handleError: jest.fn() }));

jest.mock('@/database/services/DebugDumpService', () => ({
  DebugDumpService: { logJsonEvent: jest.fn() },
}));

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    get: jest.fn(async (setting: { type: string }) =>
      setting.type === 'send_foundation_foods_to_llm' ? false : 'off'
    ),
  },
}));

const mockHandleError = handleError as jest.Mock;

function statusError(status: number, message: string) {
  return Object.assign(new Error(message), { status });
}

describe('coachAI error reporting', () => {
  beforeEach(() => {
    mockSendOnDeviceStructured.mockReset();
    mockHandleError.mockReset();
  });

  it('does not send a provider rate limit (429) to Sentry', async () => {
    mockSendOnDeviceStructured.mockRejectedValueOnce(statusError(429, '429 status code (no body)'));

    const result = await trackMeal({ provider: 'on-device' } as never, 'rice');

    expect(result).toBeNull();
    expect(mockHandleError).toHaveBeenCalled();
    for (const [, , options] of mockHandleError.mock.calls) {
      expect(options).toEqual({ sendToSentry: false });
    }
  });

  it('does not send an exhausted quota to Sentry', async () => {
    mockSendOnDeviceStructured.mockRejectedValueOnce(
      Object.assign(new Error('You exceeded your current quota'), {
        code: 'insufficient_quota',
      })
    );

    await trackMeal({ provider: 'on-device' } as never, 'rice');

    expect(mockHandleError).toHaveBeenCalled();
    for (const [, , options] of mockHandleError.mock.calls) {
      expect(options).toEqual({ sendToSentry: false });
    }
  });

  it.each([
    ['an OpenAI SDK connection error', new OpenAI.APIConnectionError({ message: undefined })],
    ['an OpenAI SDK connection timeout', new OpenAI.APIConnectionTimeoutError()],
    [
      'a raw expo/fetch failure',
      new Error(
        'fetch failed: java.io.IOException: unexpected end of stream on https://gateway.ai.cloudflare.com/...'
      ),
    ],
    ['a raw React Native fetch failure', new TypeError('Network request failed')],
  ])('does not send %s to Sentry', async (_label, error) => {
    mockSendOnDeviceStructured.mockRejectedValueOnce(error);

    const result = await trackMeal({ provider: 'on-device' } as never, 'rice');

    expect(result).toBeNull();
    expect(mockHandleError).toHaveBeenCalled();
    for (const [, , options] of mockHandleError.mock.calls) {
      expect(options).toEqual({ sendToSentry: false });
    }
  });

  it('does not classify HTTP errors as connection errors', () => {
    expect(isAiConnectionError(statusError(500, 'internal error'))).toBe(false);
    expect(isAiConnectionError(new Error('Something about a fetch failed later'))).toBe(false);
  });

  it('still sends a genuine failure to Sentry', async () => {
    mockSendOnDeviceStructured.mockRejectedValueOnce(statusError(500, 'internal error'));

    await trackMeal({ provider: 'on-device' } as never, 'rice');

    expect(mockHandleError).toHaveBeenCalledWith(
      expect.any(Error),
      'coachAI.generateStructured[trackMeal]',
      { sendToSentry: true, tags: { ai_http_status: '500' } }
    );
  });

  it.each([
    [502, 'Bad Gateway', 'UNKNOWN'],
    [503, 'overloaded', 'UNAVAILABLE'],
    [504, 'deadline expired', 'DEADLINE_EXCEEDED'],
    [529, 'overloaded', undefined],
  ])('does not send a provider outage (%s) to Sentry', async (status, message, rpcStatus) => {
    const body = rpcStatus
      ? `{"error":{"code":${status},"message":"${message}","status":"${rpcStatus}"}}`
      : message;
    mockSendOnDeviceStructured.mockRejectedValueOnce(
      Object.assign(new Error(body), { status, name: 'ApiError' })
    );

    const result = await trackMeal({ provider: 'on-device' } as never, 'rice');

    expect(result).toBeNull();
    expect(mockHandleError).toHaveBeenCalled();
    for (const [, , options] of mockHandleError.mock.calls) {
      expect(options).toEqual({ sendToSentry: false });
    }
  });

  it('sends a Gemini 500 with its HTTP and RPC status but not its message', async () => {
    mockSendOnDeviceStructured.mockRejectedValueOnce(
      Object.assign(
        new Error('{"error":{"code":500,"message":"context too long","status":"INTERNAL"}}'),
        { status: 500, name: 'ApiError' }
      )
    );

    await trackMeal({ provider: 'on-device' } as never, 'rice');

    expect(mockHandleError).toHaveBeenCalledWith(
      expect.any(Error),
      'coachAI.generateStructured[trackMeal]',
      { sendToSentry: true, tags: { ai_http_status: '500', ai_api_status: 'INTERNAL' } }
    );
    for (const [, , options] of mockHandleError.mock.calls) {
      for (const value of Object.values(options.tags ?? {})) {
        expect(String(value)).not.toContain('too long');
      }
    }
  });

  it('sends a rejected request (400 INVALID_ARGUMENT) to Sentry', async () => {
    mockSendOnDeviceStructured.mockRejectedValueOnce(
      Object.assign(
        new Error('{"error":{"code":400,"message":"bad schema","status":"INVALID_ARGUMENT"}}'),
        { status: 400, name: 'ApiError' }
      )
    );

    await trackMeal({ provider: 'on-device' } as never, 'rice');

    expect(mockHandleError).toHaveBeenCalledWith(
      expect.any(Error),
      'coachAI.generateStructured[trackMeal]',
      { sendToSentry: true, tags: { ai_http_status: '400', ai_api_status: 'INVALID_ARGUMENT' } }
    );
  });
});
