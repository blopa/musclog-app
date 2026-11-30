import type { Page } from '@playwright/test';

export const SETTLE_QUIET_MS = 300;
export const STABLE_TEXT_POLL_MS = 200;
export const STABLE_TEXT_MAX_READS = 50;

export function maskClocks(text: string): string {
  return text.replace(/\d{1,2}:\d{2}(?::\d{2})?/g, '#:##');
}

export type TextReader = {
  evaluate: (read: () => string) => Promise<string>;
  waitForTimeout: (ms: number) => Promise<void>;
};

export async function waitForStableText(page: TextReader | Page): Promise<number> {
  const reader = page as TextReader;
  let previous = '';
  let stableReads = 0;
  let reads = 0;
  while (reads < STABLE_TEXT_MAX_READS && stableReads < 2) {
    const text = maskClocks(await reader.evaluate(() => document.body.innerText).catch(() => ''));
    reads += 1;
    stableReads = text === previous ? stableReads + 1 : 0;
    previous = text;
    await reader.waitForTimeout(STABLE_TEXT_POLL_MS);
  }

  return reads;
}

export async function waitForQuiet(page: Page, quietMs: number, maxMs: number): Promise<void> {
  await page
    .evaluate(
      ({ quiet, max }) =>
        new Promise<void>((resolve) => {
          let quietTimer: ReturnType<typeof setTimeout>;
          const finish = () => {
            observer.disconnect();
            clearTimeout(quietTimer);
            clearTimeout(capTimer);
            resolve();
          };

          const arm = () => {
            clearTimeout(quietTimer);
            quietTimer = setTimeout(finish, quiet);
          };

          const observer = new MutationObserver(arm);
          observer.observe(document.documentElement, {
            subtree: true,
            childList: true,
            attributes: true,
            characterData: true,
          });
          const capTimer = setTimeout(finish, max);
          arm();
        }),
      { quiet: quietMs, max: maxMs }
    )
    .catch(() => undefined);
}
