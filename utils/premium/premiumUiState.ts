import { hasHostedAi } from '@/constants/premiumPlans';

import type { HostedSignal } from './hostedSignal';
import type {
  HostedConfig,
  PremiumActionFailure,
  PremiumPlan,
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
  | 'revoked_cloud'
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
  plan: PremiumPlan | null;
  hasCloudPlan: boolean;
  isIronOnlyNotice: boolean;
  canSubscribeIron: boolean;
  canSubscribeCloud: boolean;
  canUpgrade: boolean;
  canDowngrade: boolean;
  canRestore: boolean;
  showUsage: boolean;
  usedPct: number | null;
  resetsAt: string | null;
  devices: { count: number; max: number } | null;
  canUseHosted: boolean;
};

export type PremiumViewInput = {
  status: PremiumStatus | null;
  plan: PremiumPlan | null;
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

export function phaseOf(status: PremiumStatus | null): PremiumPhase {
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

function applySignal(phase: PremiumPhase, input: PremiumViewInput): PremiumPhase {
  if (phase === 'loading') {
    return phase;
  }

  if (input.signal === 'removed') {
    return 'removed';
  }

  if (input.signal === 'exhausted' && phase === 'active' && hasHostedAi(input.plan)) {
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
    return hasHostedAi(input.plan) ? 'revoked' : 'revoked_cloud';
  }

  if (phase === 'exhausted') {
    return 'exhausted';
  }

  if (!hasHostedAi(input.plan)) {
    return null;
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

export type PlanOffer = 'subscribe' | 'change';

const plansOnSale = (config: HostedConfig | null): Record<PremiumPlan, boolean> => ({
  iron: config !== null && config.enabled !== false && config.acceptingNew === true,
  cloud: config?.cloudPlan === true,
});

export function planOffers(
  phase: PremiumPhase,
  plan: PremiumPlan | null,
  config: HostedConfig | null
): Record<PremiumPlan, PlanOffer | null> {
  const onSale = plansOnSale(config);
  const held = phase === 'active' || phase === 'exhausted' ? (plan ?? 'iron') : null;

  const offerOf = (target: PremiumPlan): PlanOffer | null => {
    if (!onSale[target]) {
      return null;
    }

    if (phase === 'not_subscribed' || phase === 'revoked') {
      return 'subscribe';
    }

    return held !== null && held !== target ? 'change' : null;
  };

  return { iron: offerOf('iron'), cloud: offerOf('cloud') };
}

export function buildPremiumViewModel(input: PremiumViewInput): PremiumViewModel {
  const phase = applySignal(phaseOf(input.status), input);
  const { config, plan, usage } = input;
  const usesAi = hasHostedAi(plan);
  const usable = phase === 'active' || phase === 'exhausted';
  const allowance = usable && usesAi ? usage : null;
  const onSale = plansOnSale(config);
  const offers = planOffers(phase, plan, config);

  const notice = phase === 'loading' ? null : noticeOf(input, phase);

  return {
    phase,
    notice,
    plan,
    hasCloudPlan: onSale.cloud || plan === 'cloud',
    isIronOnlyNotice:
      input.lastActionFailure === null &&
      config !== null &&
      !onSale.iron &&
      (notice === 'unavailable' || notice === 'not_accepting'),
    canSubscribeIron: offers.iron === 'subscribe',
    canSubscribeCloud: offers.cloud === 'subscribe',
    canUpgrade: offers.iron === 'change',
    canDowngrade: offers.cloud === 'change',
    canRestore: phase === 'not_subscribed' || phase === 'revoked' || phase === 'removed',
    showUsage: allowance !== null,
    usedPct: allowance?.usedPct ?? null,
    resetsAt: usable ? (usage?.resetsAt ?? null) : null,
    devices: usage !== null ? usage.devices : null,
    canUseHosted: phase === 'active' && usesAi,
  };
}
