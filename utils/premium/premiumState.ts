// Pure model of what the Premium Worker says (plan sections 6.1, 10, 11). No React Native, no
// storage: relative imports only, because the Worker's own tests load this file too.

// eslint-disable-next-line no-relative-import-paths/no-relative-import-paths -- the Worker's Vitest run cannot resolve the `@/` alias, so this file must stay relative.
import { isRecord } from '../isRecord';
import { IDENTITY_ERROR_CODES } from './workerError';

export const TOKEN_REFRESH_MARGIN_MS = 5 * 60_000;

export const PREMIUM_PERIOD_STATUSES = ['active', 'exhausted', 'revoked'] as const;

export type PremiumPeriodStatus = (typeof PREMIUM_PERIOD_STATUSES)[number];

export const PREMIUM_PLANS = ['iron', 'cloud'] as const;

export type PremiumPlan = (typeof PREMIUM_PLANS)[number];

export const DEFAULT_PLAN: PremiumPlan = 'iron';

export type PlanPrices = Record<PremiumPlan, string | null>;

export const NO_PLAN_PRICES: PlanPrices = { iron: null, cloud: null };

export type PremiumFailureKind =
  | (typeof IDENTITY_ERROR_CODES)[number]
  | 'unavailable'
  | 'network'
  | 'invalid_response'
  | 'unknown';

export type PremiumDevices = { count: number; max: number };

export type SessionGrant = {
  sessionToken: string;
  expiresAtMs: number;
  usedPct: number;
  resetsAt: string;
  devices: PremiumDevices;
  plan: PremiumPlan;
};

export type UsageSnapshot = {
  usedPct: number;
  resetsAt: string;
  status: PremiumPeriodStatus;
  devices: PremiumDevices;
  plan: PremiumPlan;
};

export type HostedConfig = {
  enabled: boolean;
  acceptingNew: boolean;
  visionEnabled: boolean;
  reasoningEffort: boolean;
  cloudPlan: boolean;
  image: {
    maxPx: number;
    maxBytes: number;
    quality: number;
    maxImages: number;
    bodyMaxBytes: number | null;
  } | null;
  minAppVersion: string | null;
};

export type PremiumStatus = 'not_enrolled' | 'removed' | PremiumPeriodStatus;

export function failureKindOf(result: {
  status: number;
  errorCode: string | null;
}): PremiumFailureKind {
  if (result.errorCode === 'network' || result.status === 0) {
    return 'network';
  }

  const code = result.errorCode;

  if (code !== null && (IDENTITY_ERROR_CODES as readonly string[]).includes(code)) {
    return code as PremiumFailureKind;
  }

  return result.status >= 500 ? 'unavailable' : 'unknown';
}

/**
 * An HTTP failure with no Worker error envelope: a proxy, carrier or edge gateway answered instead
 * of the Worker.
 */
export function isUnanswered(result: {
  ok: boolean;
  status: number;
  errorCode: string | null;
}): boolean {
  return (
    !result.ok && result.status > 0 && (result.errorCode === null || result.errorCode === 'unknown')
  );
}

/**
 * Failures worth retrying right after a purchase or restore: RevenueCat's v2 API may not show the
 * new subscription yet. Every other failure is final for that attempt.
 */
export function isEntitlementLag(kind: PremiumFailureKind): boolean {
  return kind === 'subscription_required' || kind === 'entitlement_unavailable';
}

export function parseDevices(value: unknown): PremiumDevices | null {
  if (!isRecord(value)) {
    return null;
  }

  const { count, max } = value;

  if (
    typeof count !== 'number' ||
    typeof max !== 'number' ||
    !Number.isInteger(count) ||
    !Number.isInteger(max) ||
    count < 0 ||
    max < 1 ||
    count > max
  ) {
    return null;
  }

  return { count, max };
}

export function parsePercent(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100
    ? value
    : null;
}

export function parseIsoDate(value: unknown): string | null {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? value : null;
}

/** A Worker that sells one plan names none, and that plan is Iron. */
export function parsePlan(value: unknown): PremiumPlan {
  return PREMIUM_PLANS.find((plan) => plan === value) ?? DEFAULT_PLAN;
}

export function parseSessionGrant(body: unknown): SessionGrant | null {
  if (!isRecord(body) || !isRecord(body.period)) {
    return null;
  }

  const token = body.session_token;
  const expiresAtMs = typeof body.expires_at === 'string' ? Date.parse(body.expires_at) : NaN;
  const usedPct = parsePercent(body.period.used_pct);
  const resetsAt = parseIsoDate(body.period.resets_at);
  const devices = parseDevices(body.devices);

  if (
    typeof token !== 'string' ||
    token.length === 0 ||
    !Number.isFinite(expiresAtMs) ||
    usedPct === null ||
    resetsAt === null ||
    devices === null
  ) {
    return null;
  }

  return {
    sessionToken: token,
    expiresAtMs,
    usedPct,
    resetsAt,
    devices,
    plan: parsePlan(body.plan),
  };
}

export function parseUsage(body: unknown): UsageSnapshot | null {
  if (!isRecord(body)) {
    return null;
  }

  const status = PREMIUM_PERIOD_STATUSES.find((kind) => kind === body.status);
  const usedPct = parsePercent(body.used_pct);
  const resetsAt = parseIsoDate(body.resets_at);
  const devices = parseDevices(body.devices);

  if (status === undefined || usedPct === null || resetsAt === null || devices === null) {
    return null;
  }

  return { usedPct, resetsAt, status, devices, plan: parsePlan(body.plan) };
}

export function parseHostedConfig(body: unknown): HostedConfig | null {
  if (!isRecord(body) || typeof body.enabled !== 'boolean') {
    return null;
  }

  const image = body.image;
  const parsedImage =
    isRecord(image) &&
    typeof image.maxPx === 'number' &&
    typeof image.maxBytes === 'number' &&
    typeof image.quality === 'number'
      ? {
          maxPx: image.maxPx,
          maxBytes: image.maxBytes,
          quality: image.quality / 100,
          maxImages:
            Number.isInteger(image.maxImages) && (image.maxImages as number) >= 1
              ? (image.maxImages as number)
              : 1,
          bodyMaxBytes:
            Number.isInteger(image.bodyMaxBytes) && (image.bodyMaxBytes as number) > 0
              ? (image.bodyMaxBytes as number)
              : null,
        }
      : null;

  return {
    enabled: body.enabled,
    acceptingNew: body.accepting_new === true,
    visionEnabled: body.vision_enabled === true,
    reasoningEffort: body.reasoning_effort === true,
    cloudPlan: body.cloud_plan === true,
    image: parsedImage,
    minAppVersion: typeof body.minAppVersion === 'string' ? body.minAppVersion : null,
  };
}

export function tokenNeedsRefresh(
  expiresAtMs: number,
  nowMs: number,
  marginMs: number = TOKEN_REFRESH_MARGIN_MS
): boolean {
  return nowMs >= expiresAtMs - marginMs;
}

export function derivePremiumStatus(input: {
  enrolledRcId: string | null;
  removed: boolean;
  lastStatus: PremiumPeriodStatus | null;
}): PremiumStatus {
  if (input.removed) {
    return 'removed';
  }

  if (input.enrolledRcId === null) {
    return 'not_enrolled';
  }

  return input.lastStatus ?? 'active';
}

export type PremiumActionFailure =
  | PremiumFailureKind
  | 'not_available'
  | 'not_enrolled'
  | 'purchase_cancelled'
  | 'purchase_failed'
  | 'restore_failed';

export type PremiumResult<T> =
  { ok: true; value: T } | { ok: false; failure: PremiumActionFailure };
