import { renewedLivePeriod, reverifySubscription, withRevenueCat } from './billing/periods';
import type { Ctx } from './context';
import { ApiError } from './http';
import { getDevice, latestPeriod } from './identity/devices';
import { verifySessionToken } from './identity/token';
import { findLivePeriod, type PeriodRow } from './ledger';
import { lineagePrefix } from './log';

export type CloudEntitlement =
  | { status: 'active'; lineageKey: string; validUntil: number }
  | { status: 'lapsed' }
  | { status: 'unavailable' };

export const ENTITLEMENT_ROUTE = 'internal/entitlement';

const OUTCOMES = {
  active: { status: 200, code: 'entitlement_active', severity: 'info' },
  lapsed: { status: 403, code: 'subscription_required', severity: 'info' },
  unavailable: { status: 503, code: 'entitlement_unavailable', severity: 'error' },
} as const;

export async function entitlementForSession(ctx: Ctx, token: string): Promise<CloudEntitlement> {
  const now = ctx.deps.now();
  const claims = await verifySessionToken(
    [ctx.env.SESSION_HMAC_KEY, ctx.env.SESSION_HMAC_KEY_PREVIOUS],
    token,
    now
  );
  const device = claims ? await getDevice(ctx.env.DB, claims.rc) : null;
  if (!device || device.status !== 'active') return logged(ctx, { status: 'lapsed' });

  return fromPeriod(
    ctx,
    device.lineage_key,
    async () =>
      (await findLivePeriod(ctx.env.DB, device.rc_id, now)) ??
      (await renewedLivePeriod(ctx, device.rc_id, device.lineage_key, now))
  );
}

export async function entitlementForLineage(
  ctx: Ctx,
  lineageKey: string
): Promise<CloudEntitlement> {
  const now = ctx.deps.now();
  return fromPeriod(ctx, lineageKey, async () => {
    const latest = await latestPeriod(ctx.env.DB, lineageKey);
    if (!latest) return null;
    let isRevenueVerified = true;
    try {
      const verified = await withRevenueCat(() =>
        reverifySubscription(ctx, latest.rc_subscription_id, now)
      );
      if (verified.status !== 'active') return null;
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 403)) throw e;
      isRevenueVerified = false;
    }
    const period = await livePeriodOfLineage(ctx.env.DB, lineageKey, now);
    if (!period && !isRevenueVerified) throw new ApiError(503, 'entitlement_unavailable');
    return period;
  });
}

function livePeriodOfLineage(
  db: D1Database,
  lineageKey: string,
  now: number
): Promise<PeriodRow | null> {
  return db
    .prepare(
      `SELECT * FROM periods WHERE lineage_key = ?1 AND status = 'active'
         AND period_start <= ?2 AND ?2 < period_end
       ORDER BY period_start DESC LIMIT 1`
    )
    .bind(lineageKey, now)
    .first<PeriodRow>();
}

async function fromPeriod(
  ctx: Ctx,
  lineageKey: string,
  findPeriod: () => Promise<PeriodRow | null>
): Promise<CloudEntitlement> {
  try {
    const period = await findPeriod();
    return logged(
      ctx,
      period
        ? { status: 'active', lineageKey, validUntil: period.period_end }
        : { status: 'lapsed' },
      lineageKey
    );
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    return logged(ctx, { status: e.status === 403 ? 'lapsed' : 'unavailable' }, lineageKey);
  }
}

function logged(ctx: Ctx, answer: CloudEntitlement, lineageKey?: string): CloudEntitlement {
  ctx.deps.log.log({
    route: ENTITLEMENT_ROUTE,
    ...OUTCOMES[answer.status],
    lineage_prefix: lineageKey === undefined ? undefined : lineagePrefix(lineageKey),
  });
  return answer;
}
