import {
  getOrCreateDeviceKey,
  loadDeviceKeyInfo,
  resetDeviceKey,
  signWithDeviceKey,
} from '@/services/premium/deviceKeyStore';
import {
  clearPremiumLocalState,
  loadPremiumLocalState,
  savePremiumLocalState,
} from '@/services/premium/premiumLocalState';
import { reportPremiumFailure } from '@/services/premium/premiumTelemetry';
import {
  buyPlan,
  ensureRevenueCatIdentity,
  getConfiguredAppUserId,
  isStoreNetworkError,
  logInTo,
  restorePurchases,
  STORE_ALREADY_PURCHASED,
  STORE_CANCELLED,
  storeErrorCodeOf,
} from '@/services/premium/revenueCat';
import { noteCustomerInfo } from '@/services/supporter/supporterStore';
import { hexToBytes } from '@/utils/premium/deviceKeyCrypto';
import {
  type FetchLike,
  hostedConfig,
  type HostedResult,
  hostedUsage,
} from '@/utils/premium/hostedClient';
import type { PremiumProgress } from '@/utils/premium/premiumActivity';
import {
  enrollDevice,
  enrollWithRetry,
  type FlowDeps,
  type FlowResult,
  mintSession,
  type Signer,
} from '@/utils/premium/premiumFlows';
import type { PremiumFlow, PremiumStage } from '@/utils/premium/premiumReport';
import {
  derivePremiumStatus,
  failureKindOf,
  type HostedConfig,
  isUnanswered,
  parseHostedConfig,
  parseUsage,
  type PremiumActionFailure,
  type PremiumPlan,
  type PremiumResult,
  type PremiumStatus,
  type SessionGrant,
  tokenNeedsRefresh,
  type UsageSnapshot,
} from '@/utils/premium/premiumState';

export function hostedAiBaseUrl(): string | null {
  const url = process.env.EXPO_PUBLIC_HOSTED_AI_BASE_URL;

  if (!url) {
    return null;
  }

  return url.startsWith('https://') || (__DEV__ && url.startsWith('http://')) ? url : null;
}

const platformFetch: FetchLike = (url, init) => fetch(url, init) as ReturnType<FetchLike>;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const signer: Signer = async (purpose, nonce) => {
  const signed = await signWithDeviceKey(purpose, nonce);

  return {
    rcId: signed.rcId,
    publicKey: hexToBytes(signed.publicKeyHex),
    signature: hexToBytes(signed.signatureHex),
  };
};

function flowDeps(baseUrl: string): FlowDeps {
  return { baseUrl, fetch: platformFetch, sign: signer };
}

async function withBaseUrl<T>(
  stage: PremiumStage,
  fn: (baseUrl: string) => Promise<PremiumResult<T>>
): Promise<PremiumResult<T>> {
  const baseUrl = hostedAiBaseUrl();

  if (!baseUrl) {
    reportPremiumFailure(stage, 'not_available');

    return { ok: false, failure: 'not_available' };
  }

  return fn(baseUrl);
}

class SessionState {
  private cached: { rcId: string; grant: SessionGrant } | null = null;
  private inFlight: Promise<PremiumResult<SessionGrant>> | null = null;
  private generation = 0;

  begin(): number {
    return this.generation;
  }

  invalidateToken(): void {
    this.cached = null;
  }

  isCurrent(token: number): boolean {
    return token === this.generation;
  }

  usableGrant(rcId: string, nowMs: number): SessionGrant | null {
    const { cached } = this;

    return cached && cached.rcId === rcId && !tokenNeedsRefresh(cached.grant.expiresAtMs, nowMs)
      ? cached.grant
      : null;
  }

  remember(rcId: string, grant: SessionGrant): void {
    this.cached = { rcId, grant };
  }

  shared(run: () => Promise<PremiumResult<SessionGrant>>): Promise<PremiumResult<SessionGrant>> {
    if (this.inFlight) {
      return this.inFlight;
    }

    const pending = run();

    this.inFlight = pending;

    const clear = () => {
      if (this.inFlight === pending) {
        this.inFlight = null;
      }
    };

    pending.then(clear, clear);

    return pending;
  }

  reset(): void {
    this.generation += 1;
    this.cached = null;
    this.inFlight = null;
  }
}

const session = new SessionState();

async function remember(rcId: string, grant: SessionGrant, startedIn: number): Promise<void> {
  if (!session.isCurrent(startedIn)) {
    return;
  }

  session.remember(rcId, grant);
  await savePremiumLocalState({
    rcId,
    removed: false,
    lastStatus: 'active',
    usedPct: grant.usedPct,
    resetsAt: grant.resetsAt,
    devices: grant.devices,
    plan: grant.plan,
  });
}

async function markRemoved(startedIn: number): Promise<void> {
  if (!session.isCurrent(startedIn)) {
    return;
  }

  session.invalidateToken();
  await savePremiumLocalState({ removed: true });
}

async function markLapsed(startedIn: number): Promise<void> {
  if (!session.isCurrent(startedIn)) {
    return;
  }

  session.invalidateToken();
  await savePremiumLocalState({ lastStatus: 'revoked' });
}

async function noteIdentityFailure(failure: PremiumActionFailure, startedIn: number) {
  if (failure === 'unknown_device') {
    await markRemoved(startedIn);
  } else if (failure === 'subscription_required') {
    await markLapsed(startedIn);
  }
}

async function loadEnrollment() {
  const key = await loadDeviceKeyInfo().catch(() => null);
  const local = await loadPremiumLocalState();

  return { key, local, enrolledHere: key !== null && local.rcId === key.rcId };
}

export async function getPremiumStatus(): Promise<PremiumStatus> {
  const { local, enrolledHere } = await loadEnrollment();

  return derivePremiumStatus({
    enrolledRcId: enrolledHere ? local.rcId : null,
    removed: enrolledHere && local.removed,
    lastStatus: local.lastStatus,
  });
}

/** The plan the Worker last named for this device. */
export async function getPremiumPlan(): Promise<PremiumPlan | null> {
  const { local, enrolledHere } = await loadEnrollment();

  return enrolledHere ? local.plan : null;
}

async function enrollAndRemember(
  rcId: string,
  startedIn: number,
  flow: PremiumFlow,
  enroll: () => Promise<FlowResult<SessionGrant>>
): Promise<PremiumResult<SessionGrant>> {
  const result = await enroll();

  if (!result.ok) {
    reportPremiumFailure('enroll', result.failure, {
      status: result.status,
      flow,
      unanswered: result.unanswered,
    });

    return { ok: false, failure: result.failure };
  }

  await remember(rcId, result.value, startedIn);

  return result;
}

export function enrollThisDevice(): Promise<PremiumResult<SessionGrant>> {
  return withBaseUrl('enroll', async (baseUrl) => {
    const startedIn = session.begin();
    const key = await getOrCreateDeviceKey();

    return enrollAndRemember(key.rcId, startedIn, 'enroll', () => enrollDevice(flowDeps(baseUrl)));
  });
}

type PurchaseStepResult =
  | { rcId: string }
  | { failure: 'network' | 'purchase_cancelled' | 'purchase_failed' | 'restore_failed' };

async function restoreStep(rcId: string): Promise<PurchaseStepResult> {
  try {
    await ensureRevenueCatIdentity(rcId);
    await noteCustomerInfo(await restorePurchases());

    return { rcId };
  } catch (e) {
    const code = storeErrorCodeOf(e);

    if (isStoreNetworkError(code)) {
      return { failure: 'network' };
    }

    reportPremiumFailure('restore', 'restore_failed', { storeErrorCode: code ?? 'none' });

    return { failure: 'restore_failed' };
  }
}

async function purchaseStep(rcId: string, plan: PremiumPlan): Promise<PurchaseStepResult> {
  try {
    await ensureRevenueCatIdentity(rcId);
    const bought = await buyPlan(plan);

    await noteCustomerInfo(bought?.customerInfo);

    return { rcId };
  } catch (e) {
    const code = storeErrorCodeOf(e);

    if (code === STORE_ALREADY_PURCHASED) {
      // The store says this account already owns it: restore under this id and carry on.
      return restoreStep(rcId);
    }

    if ((e as { userCancelled?: boolean }).userCancelled || code === STORE_CANCELLED) {
      return { failure: 'purchase_cancelled' };
    }

    if (isStoreNetworkError(code)) {
      return { failure: 'network' };
    }

    reportPremiumFailure('purchase', 'purchase_failed', { storeErrorCode: code ?? 'none' });

    return { failure: 'purchase_failed' };
  }
}

function buyOrRestoreThenEnroll(
  purchase: PremiumPlan | null,
  onProgress?: (stage: PremiumProgress) => void
): Promise<PremiumResult<SessionGrant>> {
  const step = purchase === null ? 'restore' : 'purchase';

  return withBaseUrl(step, async (baseUrl) => {
    const startedIn = session.begin();

    onProgress?.('store');
    const { rcId } = await getOrCreateDeviceKey();
    const done = await (purchase === null ? restoreStep(rcId) : purchaseStep(rcId, purchase));

    if ('failure' in done) {
      return { ok: false, failure: done.failure };
    }

    return enrollAndRemember(done.rcId, startedIn, step, () =>
      enrollWithRetry({
        ...flowDeps(baseUrl),
        sleep,
        onProgress,
        isBehind: purchase === 'iron' ? (grant) => grant.plan !== 'iron' : undefined,
      })
    );
  });
}

export const purchaseAndEnroll = (
  plan: PremiumPlan,
  onProgress?: (stage: PremiumProgress) => void
) => buyOrRestoreThenEnroll(plan, onProgress);

export const restoreAndEnroll = (onProgress?: (stage: PremiumProgress) => void) =>
  buyOrRestoreThenEnroll(null, onProgress);

/**
 * A change of plan in the store, or a new purchase there, can move this device's subscription: the
 * one it is enrolled with has ended, and enrolling again finds the one that pays now.
 */
async function mintOrReenroll(baseUrl: string): Promise<FlowResult<SessionGrant>> {
  const result = await mintSession(flowDeps(baseUrl));

  if (result.ok || result.failure !== 'subscription_required') {
    return result;
  }

  const enrolled = await enrollDevice(flowDeps(baseUrl));

  return enrolled.ok ? enrolled : result;
}

function mintAndRemember(rcId: string): Promise<PremiumResult<SessionGrant>> {
  return withBaseUrl('session', async (baseUrl) => {
    const startedIn = session.begin();
    const result = await mintOrReenroll(baseUrl);

    if (result.ok) {
      await remember(rcId, result.value, startedIn);

      return result;
    }

    reportPremiumFailure('session', result.failure, {
      status: result.status,
      unanswered: result.unanswered,
    });

    if (session.isCurrent(startedIn)) {
      session.invalidateToken();
    }

    await noteIdentityFailure(result.failure, startedIn);

    return { ok: false, failure: result.failure };
  });
}

export async function getSessionGrant(): Promise<PremiumResult<SessionGrant>> {
  const { key, local, enrolledHere } = await loadEnrollment();

  if (key === null || !enrolledHere) {
    return { ok: false, failure: 'not_enrolled' };
  }

  if (local.removed) {
    return { ok: false, failure: 'unknown_device' };
  }

  const usable = session.usableGrant(key.rcId, Date.now());

  if (usable) {
    return { ok: true, value: usable };
  }

  return session.shared(() => mintAndRemember(key.rcId));
}

type GrantFailure = Extract<PremiumResult<SessionGrant>, { ok: false }>;

/** A token outlives a renewal or a change of plan, so these two refusals are asked again with a new one. */
const STALE_TOKEN_KINDS: ReadonlySet<PremiumActionFailure> = new Set([
  'unauthorized',
  'subscription_required',
]);

async function withSessionToken(
  call: (token: string) => Promise<HostedResult>
): Promise<{ ok: true; result: HostedResult } | { ok: false; grant: GrantFailure }> {
  const grant = await getSessionGrant();

  if (!grant.ok) {
    return { ok: false, grant };
  }

  let result = await call(grant.value.sessionToken);

  if (!result.ok && STALE_TOKEN_KINDS.has(failureKindOf(result))) {
    session.invalidateToken();

    const again = await getSessionGrant();

    if (!again.ok) {
      return { ok: false, grant: again };
    }

    result = await call(again.value.sessionToken);
  }

  return { ok: true, result };
}

export function refreshPremiumUsage(): Promise<PremiumResult<UsageSnapshot>> {
  return withBaseUrl('usage', async (baseUrl) => {
    const startedIn = session.begin();
    const outcome = await withSessionToken((token) => hostedUsage(baseUrl, token, platformFetch));

    if (!outcome.ok) {
      return outcome.grant;
    }

    const { result } = outcome;

    if (!result.ok) {
      const failure = failureKindOf(result);

      reportPremiumFailure('usage', failure, {
        status: result.status,
        unanswered: isUnanswered(result),
      });
      await noteIdentityFailure(failure, startedIn);

      return { ok: false, failure };
    }

    const usage = parseUsage(result.body);

    if (!usage) {
      reportPremiumFailure('usage', 'invalid_response', { status: result.status });

      return { ok: false, failure: 'invalid_response' };
    }

    if (session.isCurrent(startedIn)) {
      await savePremiumLocalState({
        lastStatus: usage.status,
        usedPct: usage.usedPct,
        resetsAt: usage.resetsAt,
        devices: usage.devices,
        plan: usage.plan,
      });
    }

    return { ok: true, value: usage };
  });
}

const CONFIG_CACHE_MS = 5 * 60 * 1000;
const CONFIG_RETRY_DELAY_MS = 800;
const CONFIG_RETRY_KINDS: ReadonlySet<string> = new Set(['unavailable', 'network']);
let cachedConfig: { value: HostedConfig; at: number } | null = null;

export function fetchPremiumConfig(): Promise<PremiumResult<HostedConfig>> {
  return withBaseUrl('config', async (baseUrl) => {
    const now = Date.now();

    if (cachedConfig && now - cachedConfig.at < CONFIG_CACHE_MS) {
      return { ok: true, value: cachedConfig.value };
    }

    let result = await hostedConfig(baseUrl, platformFetch);

    if (!result.ok && CONFIG_RETRY_KINDS.has(failureKindOf(result))) {
      await sleep(CONFIG_RETRY_DELAY_MS);
      result = await hostedConfig(baseUrl, platformFetch);
    }

    if (!result.ok) {
      const failure = failureKindOf(result);

      reportPremiumFailure('config', failure, {
        status: result.status,
        unanswered: isUnanswered(result),
      });

      return { ok: false, failure };
    }

    const config = parseHostedConfig(result.body);

    if (!config) {
      reportPremiumFailure('config', 'invalid_response', { status: result.status });

      return { ok: false, failure: 'invalid_response' };
    }

    cachedConfig = { value: config, at: now };

    return { ok: true, value: config };
  });
}

export function resetPremiumConfigCache(): void {
  cachedConfig = null;
}

export async function resetPremium(): Promise<{ rcId: string; revenueCatSwitched: boolean }> {
  session.reset();
  await clearPremiumLocalState();

  const fresh = await resetDeviceKey();
  let revenueCatSwitched = false;

  if (getConfiguredAppUserId() !== null) {
    try {
      // identified -> identified: RevenueCat documents no merge or transfer (plan A1, G2 step 16).
      await logInTo(fresh.rcId);
      revenueCatSwitched = true;
    } catch {}
  }

  return { rcId: fresh.rcId, revenueCatSwitched };
}
