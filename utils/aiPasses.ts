import { AiCancelledError } from './aiErrors';
import type { CoachAIConfig } from './coachAI';
import { providerPolicyFor } from './providerPolicy';

export async function runSamples<T>(
  config: Pick<CoachAIConfig, 'provider' | 'engine'>,
  count: number,
  run: (index: number) => Promise<T | null | undefined>,
  options: { onDroppedFailure?: (error: unknown) => void } = {}
): Promise<T[]> {
  const total = Math.max(1, Math.floor(count));
  const settled: PromiseSettledResult<T | null | undefined>[] = [];

  if (providerPolicyFor(config).runsSamplesSequentially) {
    for (let index = 0; index < total; index++) {
      try {
        settled.push({ status: 'fulfilled', value: await run(index) });
      } catch (error) {
        if (error instanceof AiCancelledError) {
          throw error;
        }

        settled.push({ status: 'rejected', reason: error });
      }
    }
  } else {
    settled.push(
      ...(await Promise.allSettled(Array.from({ length: total }, (_, index) => run(index))))
    );
  }

  const cancelled = settled.find(
    (result) => result.status === 'rejected' && result.reason instanceof AiCancelledError
  );

  if (cancelled?.status === 'rejected') {
    throw cancelled.reason;
  }

  const answers = settled.flatMap((result) =>
    result.status === 'fulfilled' && result.value != null ? [result.value] : []
  );

  const failures = settled.flatMap((result) =>
    result.status === 'rejected' ? [result.reason as unknown] : []
  );
  if (answers.length === 0 && failures.length > 0) {
    throw failures[0];
  }

  for (const failure of failures) {
    options.onDroppedFailure?.(failure);
  }

  return answers;
}

export type ReviewAndReviseOptions<T> = {
  draft: T;
  rounds: number;
  critique: (current: T, round: number) => Promise<T | null | undefined>;
  accept: (current: T, revised: T) => boolean;
  onError?: (error: unknown) => void;
  isUnchanged?: (current: T, revised: T) => boolean;
};

export function sameValue(a: unknown, b: unknown): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}

export async function reviewAndRevise<T>({
  draft,
  rounds,
  critique,
  accept,
  onError,
  isUnchanged,
}: ReviewAndReviseOptions<T>): Promise<T> {
  let current = draft;

  for (let round = 0; round < rounds; round++) {
    let revised: T | null | undefined;
    try {
      revised = await critique(current, round);
    } catch (error) {
      if (error instanceof AiCancelledError) {
        throw error;
      }

      onError?.(error);
      return current;
    }

    if (revised == null || !accept(current, revised)) {
      return current;
    }

    if (isUnchanged?.(current, revised)) {
      return current;
    }

    current = revised;
  }

  return current;
}
