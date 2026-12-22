// Do not initialize Sentry or consult the real app's crash-report preference.
export async function captureException(error: unknown) {
  console.error('[Storybook]', error);
}

export async function captureMessage(message: string) {
  console.warn('[Storybook]', message);
}

export function reportMessage(message: string) {
  console.warn('[Storybook]', message);
}

export async function setSentryUser() {}
