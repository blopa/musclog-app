export type LlmRequestOptions = { signal: AbortSignal; headers?: Record<string, string> };

export type LlmRequest<T> = (
  signal: AbortSignal,
  touch: () => void,
  options: LlmRequestOptions
) => Promise<T>;

export type RetryState = { attempt: number; timeoutRetried: boolean };

export type RetryDecision =
  { error: unknown } | { delayMs: number; log: string; spends: 'attempt' | 'timeout' };
