import { isStaticExport } from '@/constants/platform';
import { waitForDbReady } from '@/database/dbReady';
import { captureException } from '@/utils/sentry';

type BootErrorData = Record<string, string | number | boolean | null | undefined>;

export function captureBootException(error: unknown, context: string, data?: BootErrorData): void {
  console.warn(`[${context}]`, error);

  if (isStaticExport) {
    return;
  }

  void captureBootExceptionWhenDbReady(error, context, data);
}

async function captureBootExceptionWhenDbReady(
  error: unknown,
  context: string,
  data?: BootErrorData
): Promise<void> {
  try {
    await waitForDbReady().catch(() => {});

    await captureException(error, {
      captureContext: { tags: { context }, extra: data },
    });
  } catch (sentryError) {
    console.warn('[bootErrorReporting] Failed to capture boot exception', sentryError);
  }
}
