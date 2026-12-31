import type { Deps } from './deps';
import type { Env } from './env';
import { ApiError } from './http';

export interface Ctx {
  env: Env;
  deps: Deps;
}

const RETRY_AFTER_SECONDS = 30;

export async function limitRate({ env }: Ctx, key: string): Promise<void> {
  if (!env.RATE_LIMITER) {
    if (env.WORKER_ENV === 'local' || env.WORKER_ENV === 'test') {
      return;
    }

    throw new ApiError('unavailable');
  }

  const { success } = await env.RATE_LIMITER.limit({ key });

  if (!success) {
    throw new ApiError('busy', { retry_after: RETRY_AFTER_SECONDS });
  }
}

export function limitRateByAddress(ctx: Ctx, request: Request): Promise<void> {
  return limitRate(ctx, `address:${request.headers.get('cf-connecting-ip') ?? 'unknown'}`);
}
