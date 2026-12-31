// Challenge -> sign -> enroll / session, with everything injected (fetch, signer, sleep) so tests
// can run the real Worker handlers through the real signing path (plan 6.1, 13). Pure; relative
// imports only because the Worker's own tests load this file.
import {
  type FetchLike,
  hostedChallenge,
  hostedEnroll,
  type HostedResult,
  hostedSession,
} from './hostedClient';
import {
  failureKindOf,
  isEntitlementLag,
  isUnanswered,
  parseSessionGrant,
  type PremiumFailureKind,
  type SessionGrant,
} from './premiumState';

export type SignedMessage = { rcId: string; publicKey: Uint8Array; signature: Uint8Array };
export type Signer = (purpose: 'enroll' | 'session', nonce: string) => Promise<SignedMessage>;

export type FlowDeps = { baseUrl: string; fetch: FetchLike; sign: Signer };
type FlowFailure = {
  ok: false;
  failure: PremiumFailureKind;
  status: number;
  unanswered?: true;
};

export type FlowResult<T> = { ok: true; value: T } | FlowFailure;

export const ENROLL_RETRY_DELAYS_MS = [2000, 4000, 8000] as const;

function fail(result: HostedResult): FlowFailure {
  const failure: FlowFailure = { ok: false, failure: failureKindOf(result), status: result.status };

  return isUnanswered(result) ? { ...failure, unanswered: true } : failure;
}

async function freshNonce(
  deps: FlowDeps
): Promise<{ ok: true; nonce: string } | ReturnType<typeof fail>> {
  const challenge = await hostedChallenge(deps.baseUrl, deps.fetch);

  if (!challenge.ok) {
    return fail(challenge);
  }

  const nonce = (challenge.body as { nonce?: unknown } | null)?.nonce;

  if (typeof nonce !== 'string' || nonce.length === 0) {
    return { ok: false, failure: 'invalid_response', status: challenge.status };
  }

  return { ok: true, nonce };
}

function grantFrom(result: HostedResult): FlowResult<SessionGrant> {
  if (!result.ok) {
    return fail(result);
  }

  const grant = parseSessionGrant(result.body);

  return grant
    ? { ok: true, value: grant }
    : { ok: false, failure: 'invalid_response', status: result.status };
}

export async function enrollDevice(deps: FlowDeps): Promise<FlowResult<SessionGrant>> {
  const challenge = await freshNonce(deps);

  if (!challenge.ok) {
    return challenge;
  }

  const signed = await deps.sign('enroll', challenge.nonce);

  return grantFrom(
    await hostedEnroll(
      deps.baseUrl,
      {
        rcId: signed.rcId,
        publicKey: signed.publicKey,
        nonce: challenge.nonce,
        signature: signed.signature,
      },
      deps.fetch
    )
  );
}

export async function mintSession(deps: FlowDeps): Promise<FlowResult<SessionGrant>> {
  const challenge = await freshNonce(deps);

  if (!challenge.ok) {
    return challenge;
  }

  const signed = await deps.sign('session', challenge.nonce);

  return grantFrom(
    await hostedSession(
      deps.baseUrl,
      { rcId: signed.rcId, nonce: challenge.nonce, signature: signed.signature },
      deps.fetch
    )
  );
}

/**
 * Enroll right after a purchase or restore. RevenueCat's v2 API can lag, so an entitlement-lag
 * failure is retried (3 times, `ENROLL_RETRY_DELAYS_MS`); any other failure ends it at once. After
 * a change to a bigger plan the lag shows as the old plan still answering, which `isBehind` names:
 * that is retried too, and the last answer stands.
 */
export async function enrollWithRetry(
  deps: FlowDeps & {
    sleep: (ms: number) => Promise<void>;
    delaysMs?: readonly number[];
    onProgress?: (stage: 'confirming') => void;
    isBehind?: (grant: SessionGrant) => boolean;
  }
): Promise<FlowResult<SessionGrant>> {
  const delays = deps.delaysMs ?? ENROLL_RETRY_DELAYS_MS;
  deps.onProgress?.('confirming');
  let result = await enrollDevice(deps);

  for (const delay of delays) {
    const isLagging = result.ok
      ? deps.isBehind?.(result.value) === true
      : isEntitlementLag(result.failure);

    if (!isLagging) {
      return result;
    }

    await deps.sleep(delay);
    deps.onProgress?.('confirming');
    const next = await enrollDevice(deps);

    // A grant already held is not given up for a later failure.
    result = next.ok || !result.ok ? next : result;
  }

  return result;
}
