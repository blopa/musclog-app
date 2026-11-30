export async function yieldToUi(): Promise<void> {
  await new Promise<void>((resolve) => setTimeout(resolve, 1));
}

function waitForIdlePaint(): Promise<void> {
  return new Promise<void>((resolve) => {
    const ric = globalThis.requestIdleCallback;
    if (typeof ric === 'function') {
      ric(() => resolve(), { timeout: 150 });
    } else {
      setTimeout(resolve, 0);
    }
  });
}

export async function flushLoadingPaint(): Promise<void> {
  await yieldToUi();
  await waitForIdlePaint();
}
