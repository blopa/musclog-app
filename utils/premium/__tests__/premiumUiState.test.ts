import type { HostedConfig, PremiumStatus, UsageSnapshot } from '../premiumState';
import {
  buildPremiumViewModel,
  paywallOffer,
  planOffers,
  PREMIUM_WARNING_PCT,
  type PremiumViewInput,
} from '../premiumUiState';

const OPEN: HostedConfig = {
  enabled: true,
  acceptingNew: true,
  visionEnabled: false,
  reasoningEffort: false,
  image: null,
  minAppVersion: null,
  cloudPlan: false,
};

const USAGE: UsageSnapshot = {
  usedPct: 40,
  resetsAt: '2026-12-01T00:00:00Z',
  status: 'active',
  devices: { count: 1, max: 3 },
  plan: 'iron',
};

const base: PremiumViewInput = {
  status: 'not_enrolled',
  plan: null,
  config: OPEN,
  configFailure: null,
  usage: null,
  lastActionFailure: null,
  signal: null,
  busy: false,
};

const view = (over: Partial<PremiumViewInput>) => buildPremiumViewModel({ ...base, ...over });

describe('PREMIUM_WARNING_PCT', () => {
  it('is 80', () => {
    expect(PREMIUM_WARNING_PCT).toBe(80);
  });
});

describe('phase', () => {
  it.each<[PremiumStatus | null, string]>([
    [null, 'loading'],
    ['not_enrolled', 'not_subscribed'],
    ['not_enrolled', 'not_subscribed'],
    ['active', 'active'],
    ['exhausted', 'exhausted'],
    ['revoked', 'revoked'],
    ['removed', 'removed'],
  ])('status %s -> phase %s', (status, phase) => {
    expect(view({ status }).phase).toBe(phase);
  });

  it('a removed or revoked signal moves an active device to that phase', () => {
    expect(view({ status: 'active', signal: 'removed' }).phase).toBe('removed');
    expect(view({ status: 'active', signal: 'exhausted' }).phase).toBe('exhausted');
    expect(view({ status: 'active', signal: 'daily_full' }).phase).toBe('active');
  });
});

describe('planOffers', () => {
  const BOTH = { ...OPEN, cloudPlan: true };

  it.each<[Parameters<typeof planOffers>[0], Parameters<typeof planOffers>[1], object]>([
    ['not_subscribed', 'iron', { iron: 'subscribe', cloud: 'subscribe' }],
    ['revoked', 'cloud', { iron: 'subscribe', cloud: 'subscribe' }],
    ['active', 'iron', { iron: null, cloud: 'change' }],
    ['exhausted', 'cloud', { iron: 'change', cloud: null }],
    ['removed', 'iron', { iron: null, cloud: null }],
    ['loading', 'iron', { iron: null, cloud: null }],
  ])('offers from %s with the %s plan', (phase, plan, offers) => {
    expect(planOffers(phase, plan, BOTH)).toEqual(offers);
  });

  it('offers no plan that is not on sale', () => {
    const noIron = { ...BOTH, acceptingNew: false };

    expect(planOffers('not_subscribed', 'iron', noIron).iron).toBeNull();
    expect(planOffers('active', 'cloud', { ...BOTH, enabled: false }).iron).toBeNull();
    expect(planOffers('not_subscribed', 'iron', OPEN).cloud).toBeNull();
    expect(planOffers('not_subscribed', 'iron', null)).toEqual({ iron: null, cloud: null });
  });
});

describe('Iron subscribe offer', () => {
  it('needs not_subscribed, an enabled accepting config; busy keeps it on screen', () => {
    expect(view({ status: 'not_enrolled' }).offers.iron === 'subscribe').toBe(true);
    expect(view({ status: 'not_enrolled', busy: true }).offers.iron === 'subscribe').toBe(true);
    expect(view({ status: 'active' }).offers.iron === 'subscribe').toBe(false);
    expect(view({ status: 'not_enrolled', config: null }).offers.iron === 'subscribe').toBe(false);
    expect(
      view({ status: 'not_enrolled', config: { ...OPEN, enabled: false } }).offers.iron ===
        'subscribe'
    ).toBe(false);
    expect(
      view({ status: 'not_enrolled', config: { ...OPEN, acceptingNew: false } }).offers.iron ===
        'subscribe'
    ).toBe(false);
  });
});

describe('canRestore', () => {
  it('is offered when not subscribed, removed or revoked, and stays on screen while busy', () => {
    expect(view({ status: 'not_enrolled' }).canRestore).toBe(true);
    expect(view({ status: 'removed' }).canRestore).toBe(true);
    expect(view({ status: 'not_enrolled', busy: true }).canRestore).toBe(true);
    expect(view({ status: 'active' }).canRestore).toBe(false);
    expect(view({ status: 'exhausted' }).canRestore).toBe(false);
    expect(view({ status: 'revoked' }).canRestore).toBe(true);
    expect(view({ status: null }).canRestore).toBe(false);
  });
});

describe('usage and hosted switch', () => {
  it('shows usage only for a known usage on an active or exhausted subscription', () => {
    const active = view({ status: 'active', usage: USAGE });

    expect(active.showUsage).toBe(true);
    expect(active.usedPct).toBe(40);
    expect(active.resetsAt).toBe(USAGE.resetsAt);
    expect(active.devices).toEqual({ count: 1, max: 3 });
    expect(view({ status: 'exhausted', usage: USAGE }).showUsage).toBe(true);
    expect(view({ status: 'revoked', usage: USAGE }).showUsage).toBe(false);
    expect(view({ status: 'active', usage: null }).showUsage).toBe(false);
  });

  it('offers the hosted switch only when active', () => {
    expect(view({ status: 'active' }).canUseHosted).toBe(true);
    expect(view({ status: 'exhausted' }).canUseHosted).toBe(false);
    expect(view({ status: 'not_enrolled' }).canUseHosted).toBe(false);
  });
});

describe('notice', () => {
  const table: [string, Partial<PremiumViewInput>, string | null][] = [
    ['loading has no notice', { status: null }, null],
    ['a clean subscribable state has none', {}, null],
    ['purchase cancelled', { lastActionFailure: 'purchase_cancelled' }, 'purchase_cancelled'],
    ['purchase failed', { lastActionFailure: 'purchase_failed' }, 'purchase_failed'],
    ['restore found nothing', { lastActionFailure: 'restore_failed' }, 'restore_nothing'],
    [
      'subscription not yet visible after restore',
      { lastActionFailure: 'subscription_required' },
      'restore_nothing',
    ],
    [
      'entitlement lag is still confirming',
      { lastActionFailure: 'entitlement_unavailable' },
      'confirming',
    ],
    ['network is offline', { lastActionFailure: 'network' }, 'offline'],
    ['worker unavailable', { lastActionFailure: 'unavailable' }, 'unavailable'],
    ['not available here', { lastActionFailure: 'not_available' }, 'not_available'],
    ['config disabled', { config: { ...OPEN, enabled: false } }, 'unavailable'],
    ['not accepting new', { config: { ...OPEN, acceptingNew: false } }, 'not_accepting'],
    ['config unreachable (network)', { config: null, configFailure: 'network' }, 'offline'],
    ['config unreachable (other)', { config: null, configFailure: 'unavailable' }, 'unavailable'],
    ['removed', { status: 'removed' }, 'removed'],
    ['revoked', { status: 'revoked' }, 'revoked'],
    ['exhausted', { status: 'exhausted', usage: { ...USAGE, usedPct: 100 } }, 'exhausted'],
    ['daily capacity', { status: 'active', signal: 'daily_full' }, 'at_capacity'],
    ['signal unavailable', { status: 'active', signal: 'unavailable' }, 'unavailable'],
    ['signal removed', { status: 'active', signal: 'removed' }, 'removed'],
    ['80 percent used', { status: 'active', usage: { ...USAGE, usedPct: 80 } }, 'warning80'],
    ['99 percent used', { status: 'active', usage: { ...USAGE, usedPct: 99 } }, 'warning80'],
    ['79 percent is quiet', { status: 'active', usage: { ...USAGE, usedPct: 79 } }, null],
    [
      '100 percent is exhausted, not a warning',
      { status: 'active', usage: { ...USAGE, usedPct: 100 } },
      'exhausted',
    ],
    [
      'a purchase failure outranks removal',
      { status: 'removed', lastActionFailure: 'purchase_failed' },
      'purchase_failed',
    ],
    [
      'removed outranks the 80 percent warning',
      { status: 'removed', usage: { ...USAGE, usedPct: 90 } },
      'removed',
    ],
    [
      'config disabled outranks not accepting',
      { config: { ...OPEN, enabled: false, acceptingNew: false } },
      'unavailable',
    ],
    [
      'capacity outranks the 80 percent warning',
      { status: 'active', signal: 'daily_full', usage: { ...USAGE, usedPct: 90 } },
      'at_capacity',
    ],
  ];

  it.each(table)('%s', (_name, over, expected) => {
    expect(view({ ...over }).notice).toBe(expected);
  });
});

describe('a revoked subscription can be bought again', () => {
  it('offers Subscribe when the Worker accepts new subscribers, and still Restore', () => {
    const v = view({ status: 'revoked' });

    expect(v.offers.iron === 'subscribe').toBe(true);
    expect(v.canRestore).toBe(true);
  });
});

describe('the two plans', () => {
  const BOTH: HostedConfig = { ...OPEN, cloudPlan: true };
  const cloud = (over: Partial<PremiumViewInput> = {}) =>
    view({ status: 'active', plan: 'cloud', config: BOTH, usage: USAGE, ...over });

  it('sells both to someone with neither', () => {
    const v = view({ config: BOTH });

    expect([v.offers.iron === 'subscribe', v.offers.cloud === 'subscribe', v.hasCloudPlan]).toEqual(
      [true, true, true]
    );
    expect([v.offers.iron === 'change', v.offers.cloud === 'change']).toEqual([false, false]);
  });

  it('gives the Cloud plan no hosted AI and no allowance, only a way up', () => {
    const v = cloud();

    expect(v.canUseHosted).toBe(false);
    expect([v.showUsage, v.usedPct]).toEqual([false, null]);
    expect([v.offers.iron === 'change', v.offers.cloud === 'change']).toEqual([true, false]);
    expect(v.devices).toEqual(USAGE.devices);
  });

  it('offers Iron a way down where Cloud is sold', () => {
    expect(view({ status: 'active', plan: 'iron', config: BOTH }).offers.cloud === 'change').toBe(
      true
    );
    expect(view({ status: 'active', plan: 'iron' }).offers.cloud === 'change').toBe(false);
  });

  it('says nothing about the hosted AI to a Cloud subscriber', () => {
    expect(cloud({ signal: 'daily_full' }).notice).toBeNull();
    expect(cloud({ signal: 'exhausted' }).phase).toBe('active');
  });

  it('names the plan that ended', () => {
    expect(cloud({ status: 'revoked' }).notice).toBe('revoked_cloud');
    expect(view({ status: 'revoked', plan: 'iron' }).notice).toBe('revoked');
  });

  it('keeps selling Cloud while Iron takes nobody new, and marks that notice as about Iron', () => {
    const v = view({ config: { ...BOTH, enabled: false, acceptingNew: false } });

    expect([v.offers.iron === 'subscribe', v.offers.cloud === 'subscribe']).toEqual([false, true]);
    expect([v.notice, v.isIronOnlyNotice]).toEqual(['unavailable', true]);
    expect(view({ config: BOTH, lastActionFailure: 'unavailable' }).isIronOnlyNotice).toBe(false);
  });
});

describe('paywallOffer', () => {
  const BOTH_PLANS: HostedConfig = { ...OPEN, cloudPlan: true };
  const ironClosed = view({
    config: { ...BOTH_PLANS, enabled: false, acceptingNew: false },
  });

  it('lists the cheaper plan first, and Cloud only where it is offered', () => {
    const v = view({ config: BOTH_PLANS });

    expect(paywallOffer(v, true).plans).toEqual(['cloud', 'iron']);
    expect(paywallOffer(v, false).plans).toEqual(['iron']);
  });

  it('drops a notice about Iron only while Cloud can be bought instead', () => {
    expect(paywallOffer(ironClosed, true)).toEqual({ plans: ['cloud'], notice: null });
    expect(paywallOffer(ironClosed, false)).toEqual({ plans: [], notice: 'unavailable' });
  });
});
