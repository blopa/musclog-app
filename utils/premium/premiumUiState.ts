import { hasHostedAi } from '@/constants/premiumPlans';

import type { HostedSignal } from './hostedSignal';
import {
  DEFAULT_PLAN,
  type HostedConfig,
  type PremiumActionFailure,
  type PremiumPlan,
  type PremiumStatus,
  type UsageSnapshot,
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
  plan: PremiumPlan;
  hasCloudPlan: boolean;
  isIronOnlyNotice: boolean;
  offers: Record<PremiumPlan, PlanOffer | null>;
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

function applySignal(
  phase: PremiumPhase,
  input: PremiumViewInput,
  plan: PremiumPlan
): PremiumPhase {
  if (phase === 'loading') {
    return phase;
  }

  if (input.signal === 'removed') {
    return 'removed';
  }

  if (input.signal === 'exhausted' && phase === 'active' && hasHostedAi(plan)) {
    return 'exhausted';
  }

  return phase;
}

function noticeOf(
  input: PremiumViewInput,
  phase: PremiumPhase,
  plan: PremiumPlan
): PremiumNotice | null {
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
    return hasHostedAi(plan) ? 'revoked' : 'revoked_cloud';
  }

  if (phase === 'exhausted') {
    return 'exhausted';
  }

  if (!hasHostedAi(plan)) {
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
  plan: PremiumPlan,
  config: HostedConfig | null
): Record<PremiumPlan, PlanOffer | null> {
  const onSale = plansOnSale(config);
  const held = phase === 'active' || phase === 'exhausted' ? plan : null;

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

const PLANS_BY_PRICE: readonly PremiumPlan[] = ['cloud', 'iron'];

export function paywallOffer(
  view: PremiumViewModel,
  offerCloud: boolean
): { plans: PremiumPlan[]; notice: PremiumNotice | null } {
  const plans = PLANS_BY_PRICE.filter(
    (plan) => view.offers[plan] === 'subscribe' && (plan !== 'cloud' || offerCloud)
  );

  return {
    plans,
    notice: plans.includes('cloud') && view.isIronOnlyNotice ? null : view.notice,
  };
}

export function buildPremiumViewModel(input: PremiumViewInput): PremiumViewModel {
  const plan = input.plan ?? DEFAULT_PLAN;
  const phase = applySignal(phaseOf(input.status), input, plan);
  const { config, usage } = input;
  const usesAi = hasHostedAi(plan);
  const usable = phase === 'active' || phase === 'exhausted';
  const allowance = usable && usesAi ? usage : null;
  const onSale = plansOnSale(config);
  const offers = planOffers(phase, plan, config);

  const notice = phase === 'loading' ? null : noticeOf(input, phase, plan);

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
    offers,
    canRestore: phase === 'not_subscribed' || phase === 'revoked' || phase === 'removed',
    showUsage: allowance !== null,
    usedPct: allowance?.usedPct ?? null,
    resetsAt: usable ? (usage?.resetsAt ?? null) : null,
    devices: usage !== null ? usage.devices : null,
    canUseHosted: phase === 'active' && usesAi,
  };
}
