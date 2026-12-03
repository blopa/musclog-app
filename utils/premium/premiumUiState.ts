import type { HostedSignal } from './hostedSignal';
import type {
  HostedConfig,
  PremiumActionFailure,
  PremiumStatus,
  UsageSnapshot,
} from './premiumState';

export const PREMIUM_WARNING_PCT = 80;

export type PremiumNotice =
  | 'offline'
  | 'purchase_cancelled'
  | 'purchase_failed'
  | 'restore_nothing'
  | 'confirming'
  | 'removed'
  | 'revoked'
  | 'exhausted'
  | 'at_capacity'
  | 'unavailable'
  | 'not_accepting'
  | 'not_available'
  | 'warning80';

export type PremiumPhase =
  'loading' | 'not_subscribed' | 'active' | 'removed' | 'revoked' | 'exhausted';

export type PremiumViewModel = {
  phase: PremiumPhase;
  notice: PremiumNotice | null;
  canSubscribe: boolean;
  canRestore: boolean;
  showUsage: boolean;
  usedPct: number | null;
  resetsAt: string | null;
  devices: { count: number; max: number } | null;
  canUseHosted: boolean;
};

export type PremiumViewInput = {
  status: PremiumStatus | null;
  config: HostedConfig | null;
  configFailure: PremiumActionFailure | null;
  usage: UsageSnapshot | null;
  lastActionFailure: PremiumActionFailure | null;
  signal: HostedSignal | null;
  busy: boolean;
};

const RESTORE_NOTHING_FAILURES: readonly PremiumActionFailure[] = [
  'restore_failed',
  'subscription_required',
];

const ACTION_NOTICES: Partial<Record<PremiumActionFailure, PremiumNotice>> = {
  purchase_cancelled: 'purchase_cancelled',
  purchase_failed: 'purchase_failed',
  network: 'offline',
  unavailable: 'unavailable',
  not_available: 'not_available',
};

function phaseOf(status: PremiumStatus | null): PremiumPhase {
  // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
  switch (status) {
    case null:
      return 'loading';
    case 'active':
      return 'active';
    case 'exhausted':
      return 'exhausted';
    case 'revoked':
      return 'revoked';
    case 'removed':
      return 'removed';
    default:
      return 'not_subscribed';
  }
}

function applySignal(phase: PremiumPhase, signal: HostedSignal | null): PremiumPhase {
  if (phase === 'loading') {
    return phase;
  }

  if (signal === 'removed') {
    return 'removed';
  }

  if (signal === 'exhausted' && phase === 'active') {
    return 'exhausted';
  }

  return phase;
}

function noticeOf(input: PremiumViewInput, phase: PremiumPhase): PremiumNotice | null {
  const { lastActionFailure: failure, config, configFailure, signal, usage } = input;

  // The store has the purchase but RevenueCat has not caught up: not "nothing found".
  if (failure === 'entitlement_unavailable') {
    return 'confirming';
  }

  if (failure && RESTORE_NOTHING_FAILURES.includes(failure)) {
    return 'restore_nothing';
  }

  if (failure && ACTION_NOTICES[failure]) {
    return ACTION_NOTICES[failure] ?? null;
  }

  if (phase === 'not_subscribed') {
    if (config === null && configFailure !== null) {
      return configFailure === 'network' ? 'offline' : 'unavailable';
    }

    if (config?.enabled === false) {
      return 'unavailable';
    }

    if (config !== null && !config.acceptingNew) {
      return 'not_accepting';
    }
  }

  if (phase === 'removed') {
    return 'removed';
  }

  if (phase === 'revoked') {
    return 'revoked';
  }

  if (phase === 'exhausted') {
    return 'exhausted';
  }

  if (signal === 'daily_full') {
    return 'at_capacity';
  }

  if (signal === 'unavailable') {
    return 'unavailable';
  }

  if (phase === 'active' && usage && usage.usedPct >= 100) {
    return 'exhausted';
  }

  if (phase === 'active' && usage && usage.usedPct >= PREMIUM_WARNING_PCT) {
    return 'warning80';
  }

  return null;
}

export function buildPremiumViewModel(input: PremiumViewInput): PremiumViewModel {
  const phase = applySignal(phaseOf(input.status), input.signal);
  const { config, usage } = input;
  const usable = phase === 'active' || phase === 'exhausted';

  return {
    phase,
    notice: phase === 'loading' ? null : noticeOf(input, phase),
    canSubscribe:
      (phase === 'not_subscribed' || phase === 'revoked') &&
      config !== null &&
      config.enabled !== false &&
      config.acceptingNew === true,
    canRestore: phase === 'not_subscribed' || phase === 'removed' || phase === 'revoked',
    showUsage: usage !== null && usable,
    usedPct: usage !== null && usable ? usage.usedPct : null,
    resetsAt: usage !== null && usable ? usage.resetsAt : null,
    devices: usage !== null ? usage.devices : null,
    canUseHosted: phase === 'active',
  };
}
