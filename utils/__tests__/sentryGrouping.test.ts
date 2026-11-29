import type { ErrorEvent } from '@sentry/core';

jest.mock('@sentry/react-native', () => ({ init: jest.fn(), close: jest.fn() }));
jest.mock('expo-application', () => ({ nativeApplicationVersion: '1.0.0' }));
jest.mock('expo-device', () => ({ modelName: 'Test phone' }));
jest.mock('@/constants/platform', () => ({ isStaticExport: false }));

type BeforeSend = (event: ErrorEvent) => ErrorEvent;

function loadBeforeSend(): BeforeSend {
  let beforeSend: BeforeSend | undefined;
  jest.isolateModules(() => {
    /* eslint-disable @typescript-eslint/no-require-imports */
    require('@/sentry-init').initializeSentry();
    beforeSend = require('@sentry/react-native').init.mock.calls[0][0].beforeSend;
    /* eslint-enable @typescript-eslint/no-require-imports */
  });

  return beforeSend!;
}

/** What the SDK builds for `captureMessage`: the message plus a synthetic stack trace. */
function messageEvent(message: string, fingerprint?: string[]): ErrorEvent {
  return {
    type: undefined,
    message,
    exception: { values: [{ value: message, stacktrace: { frames: [] } }] },
    ...(fingerprint ? { fingerprint } : {}),
  };
}

describe('how Sentry groups our messages', () => {
  const beforeSend = loadBeforeSend();

  // `captureMessage` in utils/sentry.ts sends after an await, so every message carries the same
  // stack trace: without a grouping key Sentry files all of them as one issue.
  it('keeps the grouping key a caller set', () => {
    const sent = beforeSend(
      messageEvent('premium-purchase-purchase_failed', ['premium', 'purchase', 'purchase_failed'])
    );

    expect(sent.fingerprint).toEqual(['premium', 'purchase', 'purchase_failed']);
  });

  it('groups a message without one by its text', () => {
    expect(beforeSend(messageEvent('encryption-key-missing')).fingerprint).toEqual([
      'encryption-key-missing',
    ]);
  });

  it('leaves a thrown error to the default grouping', () => {
    const sent = beforeSend({
      type: undefined,
      exception: { values: [{ type: 'Error', value: 'boom' }] },
    });

    expect(sent.fingerprint).toBeUndefined();
  });

  it('takes out of the grouping key what it takes out of a message', () => {
    expect(
      beforeSend(messageEvent('failed for someone@example.com', ['for', 'someone@example.com']))
        .fingerprint
    ).toEqual(['for', '[email]']);
    expect(beforeSend(messageEvent('failed for someone@example.com')).fingerprint).toEqual([
      'failed for [email]',
    ]);
  });
});
