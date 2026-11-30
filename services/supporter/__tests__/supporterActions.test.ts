import { SettingsService } from '@/database/services/SettingsService';
import {
  buySupport,
  dismissSupporterNotice,
  getSupporterScreenState,
  refreshSupporterOffers,
  resetSupporterActions,
  restoreSupport,
  setBadgeOnIcon,
} from '@/services/supporter/supporterActions';
import {
  loadSupporterOffers,
  purchaseSupporter,
  restoreSupporter,
} from '@/services/supporter/supporterService';
import { syncAppIconWithTheme } from '@/services/themeAppIcon';
import {
  beginPremiumActivity,
  endPremiumActivity,
  getPremiumActionFailure,
  getPremiumActivity,
} from '@/utils/premium/premiumActivity';

jest.mock('@/services/supporter/supporterService', () => ({
  loadSupporterOffers: jest.fn(),
  purchaseSupporter: jest.fn(),
  restoreSupporter: jest.fn(),
}));

jest.mock('@/services/themeAppIcon', () => ({
  syncAppIconWithTheme: jest.fn(async () => true),
}));

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    getThemePreference: jest.fn(async () => 'kinetic-depth'),
  },
}));

const purchase = jest.mocked(purchaseSupporter);
const restore = jest.mocked(restoreSupporter);
const offers = jest.mocked(loadSupporterOffers);
const icon = jest.mocked(syncAppIconWithTheme);

beforeEach(() => {
  jest.clearAllMocks();
  // The premium activity lock is module-level: release whatever an earlier test left running.
  const running = getPremiumActivity();
  if (running) {
    endPremiumActivity(running.kind, { ok: false, failure: null });
  }
  resetSupporterActions();
  icon.mockResolvedValue(true);
});

describe('icon sync', () => {
  it('moves the icon after a successful purchase', async () => {
    purchase.mockResolvedValueOnce({ ok: true });

    await expect(buySupport('musclog_supporter_small')).resolves.toBe(true);

    expect(icon).toHaveBeenCalledWith('kinetic-depth');
    expect(getSupporterScreenState().notice).toBe('thank_you');
  });

  it('moves the icon after a successful restore', async () => {
    restore.mockResolvedValueOnce({ ok: true });

    await restoreSupport();

    expect(icon).toHaveBeenCalledTimes(1);
    expect(getSupporterScreenState().notice).toBe('restored');
  });

  it('moves the icon when the switch changes', async () => {
    await expect(setBadgeOnIcon(false)).resolves.toBe(true);

    expect(icon).toHaveBeenCalledTimes(1);
  });

  it('never moves the icon after a failure or on refreshing offers', async () => {
    purchase.mockResolvedValueOnce({ ok: false, failure: 'failed' });
    restore.mockResolvedValueOnce({ ok: false, failure: 'nothing_found' });
    offers.mockResolvedValueOnce({ ok: true, offers: [] });

    await buySupport('musclog_supporter_small');
    await restoreSupport();
    await refreshSupporterOffers();

    expect(icon).not.toHaveBeenCalled();
  });

  it('reads the theme preference from settings for the icon', async () => {
    purchase.mockResolvedValueOnce({ ok: true });

    await buySupport('musclog_supporter_medium');

    expect(SettingsService.getThemePreference).toHaveBeenCalled();
  });
});

describe('the shared busy lock', () => {
  it('refuses a purchase while a subscribe is running, and calls nothing', async () => {
    expect(beginPremiumActivity('subscribe')).toBe(true);

    await expect(buySupport('musclog_supporter_small')).resolves.toBe(false);

    expect(purchase).not.toHaveBeenCalled();
    expect(getPremiumActivity()?.kind).toBe('subscribe');
  });

  it('holds the lock while a purchase runs and frees it afterwards', async () => {
    let release: (value: { ok: true }) => void = () => undefined;
    purchase.mockImplementationOnce(() => new Promise((resolve) => (release = resolve)));

    const pending = buySupport('musclog_supporter_small');
    await Promise.resolve();

    expect(getPremiumActivity()?.kind).toBe('supporter');
    expect(beginPremiumActivity('supporterRestore')).toBe(false);

    release({ ok: true });
    await pending;

    expect(getPremiumActivity()).toBeNull();
  });
});

describe('notices', () => {
  it('shows restore_failed for a failed restore', async () => {
    restore.mockResolvedValueOnce({ ok: false, failure: 'failed' });

    await restoreSupport();

    expect(getSupporterScreenState().notice).toBe('restore_failed');
  });

  it('shows nothing for a cancel', async () => {
    purchase.mockResolvedValueOnce({ ok: false, failure: 'cancelled' });

    await buySupport('musclog_supporter_small');

    expect(getSupporterScreenState().notice).toBeNull();
  });

  it('shows the failure for a purchase that failed', async () => {
    purchase.mockResolvedValueOnce({ ok: false, failure: 'network' });

    await buySupport('musclog_supporter_small');

    expect(getSupporterScreenState().notice).toBe('network');
  });

  it('a notice belongs to its screen: dismissing it clears it', async () => {
    purchase.mockResolvedValueOnce({ ok: false, failure: 'pending' });
    await buySupport('musclog_supporter_small');

    dismissSupporterNotice();

    expect(getSupporterScreenState().notice).toBeNull();
  });

  it("a supporter failure never reaches Musclog Iron's failure state", async () => {
    purchase.mockResolvedValueOnce({ ok: false, failure: 'failed' });

    await buySupport('musclog_supporter_small');

    expect(getPremiumActionFailure()).toBeNull();
  });

  it('an Iron failure is also not shown as a supporter notice', async () => {
    beginPremiumActivity('subscribe');
    endPremiumActivity('subscribe', { ok: false, failure: 'network' as never });

    expect(getSupporterScreenState().notice).toBeNull();
  });
});

describe('refreshSupporterOffers', () => {
  it('shares one read between concurrent callers', async () => {
    let release: (value: { ok: true; offers: [] }) => void = () => undefined;
    offers.mockImplementationOnce(() => new Promise((resolve) => (release = resolve)));

    const first = refreshSupporterOffers();
    const second = refreshSupporterOffers();

    expect(first).toBe(second);
    release({ ok: true, offers: [] });
    await first;

    expect(offers).toHaveBeenCalledTimes(1);
    expect(getSupporterScreenState().offer.status).toBe('ready');
  });
});
