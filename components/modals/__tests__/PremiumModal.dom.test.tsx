import { act, fireEvent, render, screen } from '@testing-library/react';
import { Linking } from 'react-native';

import { PremiumModal } from '@/components/modals/PremiumModal';
import { PREMIUM_NOTICES } from '@/components/premium/premiumNotices';
import { PREMIUM_BENEFITS } from '@/components/premium/PremiumPaywall';
import { PREMIUM_BUSY_KEYS } from '@/components/premium/PremiumStatusLines';
import { useCloudAiBlockedForAge } from '@/hooks/useCloudAiAge';
import { usePremium } from '@/hooks/usePremium';
import { isCloudAvailable } from '@/services/cloud/cloudAvailability';
import {
  beginPremiumActivity,
  endPremiumActivity,
  getPremiumActionFailure,
  resetPremiumActivity,
} from '@/utils/premium/premiumActivity';
import { PREMIUM_PRIVACY_PATH, PREMIUM_TERMS_PATH } from '@/utils/premium/premiumLinks';
import { websitePageUrl } from '@/utils/websiteUrl';
import {
  buildPremiumViewModel,
  type PremiumNotice,
  type PremiumViewInput,
  type PremiumViewModel,
} from '@/utils/premium/premiumUiState';

jest.mock('@/hooks/usePremium', () => ({ usePremium: jest.fn() }));
jest.mock('@/services/cloud/cloudAvailability', () => ({ isCloudAvailable: jest.fn(() => false) }));
jest.mock('@/hooks/useCloudAiAge', () => ({ useCloudAiBlockedForAge: jest.fn(() => false) }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: (n: number) => String(n) }),
}));
jest.mock('@/hooks/useSubModalVisibility', () => {
  const react = require('react');
  return {
    useSubModalVisibility: () => react.useState(false),
    useSubModalState: (_visible: boolean, initial: unknown) => react.useState(initial),
  };
});
const mockShowSnackbar = jest.fn();
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key}:${JSON.stringify(params)}` : key,
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  }),
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({ visible, children, title, footer, overlay }: any) =>
    visible ? (
      <div>
        <h1>{title}</h1>
        {children}
        {footer}
        {overlay}
      </div>
    ) : null,
}));
jest.mock('@/components/modals/ConfirmationModal', () => ({
  ConfirmationModal: ({ visible, onConfirm, confirmLabel, title, message, scrollable }: any) =>
    visible ? (
      <div data-scrollable={scrollable ? 'true' : 'false'}>
        <span>{title}</span>
        <p>{message}</p>
        <button onClick={() => onConfirm()}>{confirmLabel}</button>
      </div>
    ) : null,
}));

const mockUsePremium = usePremium as jest.Mock;

function input(overrides: Partial<PremiumViewInput> = {}): PremiumViewInput {
  return {
    status: 'not_subscribed' as never,
    plan: null,
    config: null,
    configFailure: null,
    usage: null,
    lastActionFailure: null,
    signal: null,
    busy: false,
    ...overrides,
  };
}

function premiumWith(view: PremiumViewModel, extra: Record<string, unknown> = {}) {
  return {
    enabled: true,
    view,
    prices: { iron: null, cloud: null },
    busy: false,
    activity: null,
    useHostedAi: false,
    subscribe: jest.fn(async () => false),
    restore: jest.fn(async () => false),
    refresh: jest.fn(async () => undefined),
    setUseHostedAi: jest.fn(async () => undefined),
    reset: jest.fn(async () => undefined),
    consentNeeded: jest.fn(() => false),
    recordConsent: jest.fn(async () => undefined),
    ...extra,
  };
}

const CONFIG_ON = { enabled: true, acceptingNew: true } as never;

function renderModal() {
  return render(<PremiumModal visible onClose={jest.fn()} />);
}

describe('PremiumModal', () => {
  let openURL: jest.SpyInstance;

  beforeEach(() => {
    mockUsePremium.mockReset();
    openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
  });

  afterEach(() => {
    openURL.mockRestore();
  });

  describe('notices', () => {
    const plainNotices = (Object.keys(PREMIUM_NOTICES) as PremiumNotice[]).filter(
      (notice) => notice !== 'exhausted'
    );

    it.each(plainNotices)('renders the %s notice key', (notice) => {
      mockUsePremium.mockReturnValue(
        premiumWith({
          ...buildPremiumViewModel(input({ status: 'active' as never })),
          notice,
        })
      );

      renderModal();

      expect(screen.getByText(PREMIUM_NOTICES[notice].key)).toBeTruthy();
    });

    it('renders the dated exhausted notice with the renewal date', () => {
      mockUsePremium.mockReturnValue(
        premiumWith({
          ...buildPremiumViewModel(input({ status: 'exhausted' as never })),
          notice: 'exhausted',
          resetsAt: '2026-12-01T00:00:00.000Z',
        })
      );

      renderModal();

      expect(screen.getByText(/premium\.notice\.exhausted:\{"date":"/)).toBeTruthy();
    });

    it('renders the undated exhausted notice when there is no renewal date', () => {
      mockUsePremium.mockReturnValue(
        premiumWith({
          ...buildPremiumViewModel(input({ status: 'exhausted' as never })),
          notice: 'exhausted',
          resetsAt: null,
        })
      );

      renderModal();

      expect(screen.getByText('premium.notice.exhaustedNoDate')).toBeTruthy();
    });
  });

  describe('subscribe and restore', () => {
    it('hides Subscribe when the view cannot subscribe', () => {
      mockUsePremium.mockReturnValue(premiumWith(buildPremiumViewModel(input({ config: null }))));

      renderModal();

      expect(screen.queryByText('premium.subscribe')).toBeNull();
    });

    it('shows Subscribe when the view can subscribe', () => {
      mockUsePremium.mockReturnValue(
        premiumWith(buildPremiumViewModel(input({ config: CONFIG_ON })))
      );

      renderModal();

      expect(screen.getByText('premium.subscribe')).toBeTruthy();
    });

    it('lets a revoked subscription subscribe again and restore', () => {
      mockUsePremium.mockReturnValue(
        premiumWith(buildPremiumViewModel(input({ status: 'revoked' as never, config: CONFIG_ON })))
      );

      renderModal();

      expect(screen.getByText('premium.notice.revoked')).toBeTruthy();
      expect(screen.getByText('premium.subscribe')).toBeTruthy();
      expect(screen.getByText('premium.restore')).toBeTruthy();
    });

    it('shows Restore iff the view can restore', () => {
      mockUsePremium.mockReturnValue(
        premiumWith(buildPremiumViewModel(input({ config: CONFIG_ON })))
      );
      const { unmount } = renderModal();
      expect(screen.getByText('premium.restore')).toBeTruthy();
      unmount();

      mockUsePremium.mockReturnValue(
        premiumWith({ ...buildPremiumViewModel(input({ config: CONFIG_ON })), canRestore: false })
      );
      renderModal();
      expect(screen.queryByText('premium.restore')).toBeNull();
    });

    it('calls subscribe when Subscribe is pressed', () => {
      const premium = premiumWith(buildPremiumViewModel(input({ config: CONFIG_ON })));
      mockUsePremium.mockReturnValue(premium);

      renderModal();
      fireEvent.click(screen.getByText('premium.subscribe'));

      expect(premium.subscribe).toHaveBeenCalledWith('iron');
    });
  });

  describe('hosted AI switch and consent', () => {
    const activeView = buildPremiumViewModel(
      input({
        status: 'active' as never,
        usage: { usedPct: 10, resetsAt: null, devices: { count: 1, max: 3 } } as never,
      })
    );

    it('keeps the switch usable to turn AI off when the period has run out, never to turn it on', () => {
      const exhausted = buildPremiumViewModel(
        input({
          status: 'exhausted' as never,
          usage: { usedPct: 100, resetsAt: null, devices: { count: 1, max: 3 } } as never,
        })
      );

      mockUsePremium.mockReturnValue(premiumWith(exhausted, { useHostedAi: true }));
      const { unmount } = renderModal();
      expect((screen.getByRole('switch') as HTMLInputElement).disabled).toBe(false);
      unmount();

      mockUsePremium.mockReturnValue(premiumWith(exhausted, { useHostedAi: false }));
      renderModal();
      expect((screen.getByRole('switch') as HTMLInputElement).disabled).toBe(true);
    });

    it('opens the consent dialog and does not enable AI until confirmed', async () => {
      const premium = premiumWith(activeView, {
        consentNeeded: jest.fn(() => true),
      });
      mockUsePremium.mockReturnValue(premium);

      renderModal();
      fireEvent.click(screen.getByRole('switch'));

      expect(screen.getByText('premium.consent.title')).toBeTruthy();
      expect(screen.getByText(/premium\.consent\.body\s+ai\.disclaimer\.consent/)).toBeTruthy();
      expect(screen.getByText('premium.consent.title').parentElement?.dataset.scrollable).toBe(
        'true'
      );
      expect(premium.setUseHostedAi).not.toHaveBeenCalled();
      expect(premium.recordConsent).not.toHaveBeenCalled();
    });

    it('offers consent review for enabled AI with stale consent, even after allowance is exhausted', () => {
      const exhausted = buildPremiumViewModel(
        input({
          status: 'exhausted' as never,
          usage: { usedPct: 100, resetsAt: null, devices: { count: 1, max: 3 } } as never,
        })
      );
      const premium = premiumWith(exhausted, {
        useHostedAi: true,
        consentNeeded: jest.fn(() => true),
      });
      mockUsePremium.mockReturnValue(premium);

      renderModal();

      fireEvent.click(screen.getByText('premium.consent.review'));

      expect(screen.getByText('premium.consent.title')).toBeTruthy();
      expect(premium.recordConsent).not.toHaveBeenCalled();
      expect(premium.setUseHostedAi).not.toHaveBeenCalled();
    });

    it('records consent and then enables AI when the consent is confirmed', async () => {
      const calls: string[] = [];
      const premium = premiumWith(activeView, {
        consentNeeded: jest.fn(() => true),
        recordConsent: jest.fn(async () => {
          calls.push('consent');
        }),
        setUseHostedAi: jest.fn(async (on: boolean) => {
          calls.push(`set:${on}`);
        }),
      });
      mockUsePremium.mockReturnValue(premium);

      renderModal();
      fireEvent.click(screen.getByRole('switch'));
      fireEvent.click(screen.getByText('premium.consent.confirm'));

      await Promise.resolve();
      await Promise.resolve();
      expect(calls).toEqual(['consent', 'set:true']);
    });

    it('enables AI directly when consent is already on record', () => {
      const premium = premiumWith(activeView, { consentNeeded: jest.fn(() => false) });
      mockUsePremium.mockReturnValue(premium);

      renderModal();
      fireEvent.click(screen.getByRole('switch'));

      expect(premium.setUseHostedAi).toHaveBeenCalledWith(true);
      expect(screen.queryByText('premium.consent.title')).toBeNull();
    });
  });

  describe('disclosures and links', () => {
    beforeEach(() => {
      mockUsePremium.mockReturnValue(premiumWith(buildPremiumViewModel(input({ config: null }))));
    });

    it('shows the renewal, devices and platforms texts', () => {
      renderModal();

      expect(screen.getByText('premium.renewalDisclosure:{"plan":"premium.title"}')).toBeTruthy();
      expect(screen.getByText('premium.devicesNote')).toBeTruthy();
      expect(screen.getByText('premium.platformsNote')).toBeTruthy();
    });

    it('opens the terms and privacy pages', () => {
      renderModal();

      fireEvent.click(screen.getByText('premium.terms'));
      expect(openURL).toHaveBeenLastCalledWith(websitePageUrl(PREMIUM_TERMS_PATH, 'en-US'));

      fireEvent.click(screen.getByText('premium.privacy'));
      expect(openURL).toHaveBeenLastCalledWith(websitePageUrl(PREMIUM_PRIVACY_PATH, 'en-US'));
    });

    it('opens each AI gateway privacy policy and terms', () => {
      renderModal();

      expect(screen.getByText('common.aiGateways.intro')).toBeTruthy();
      for (const link of [
        ['common.aiGateways.openrouterPrivacy', 'https://openrouter.ai/privacy'],
        ['common.aiGateways.openrouterTerms', 'https://openrouter.ai/terms'],
        ['common.aiGateways.otariPrivacy', 'https://otari.ai/privacy'],
        ['common.aiGateways.otariTerms', 'https://otari.ai/terms'],
      ]) {
        fireEvent.click(screen.getByText(link[0]));
        expect(openURL).toHaveBeenLastCalledWith(link[1]);
      }
    });
  });

  describe('paywall', () => {
    it('shows the headline, every benefit and the comparison when not subscribed', () => {
      mockUsePremium.mockReturnValue(
        premiumWith(buildPremiumViewModel(input({ config: CONFIG_ON })))
      );

      renderModal();

      expect(screen.getByText('premium.paywall.headline')).toBeTruthy();
      for (const { titleKey } of PREMIUM_BENEFITS.filter((benefit) => !benefit.needsCloud)) {
        expect(screen.getByText(titleKey)).toBeTruthy();
      }
      expect(screen.getByText('premium.paywall.compare.title')).toBeTruthy();
    });

    it.each([
      [false, 'premium.paywall.subhead'],
      [true, 'premium.paywall.subheadWithCloud'],
    ])('names Musclog Cloud only in a build that has it (%s)', (available, subhead) => {
      jest.mocked(isCloudAvailable).mockReturnValue(available);
      mockUsePremium.mockReturnValue(
        premiumWith(buildPremiumViewModel(input({ config: CONFIG_ON })))
      );

      renderModal();

      expect(screen.getByText(subhead)).toBeTruthy();
      expect(screen.queryAllByText('premium.paywall.benefits.cloud.title')).toHaveLength(
        available ? 1 : 0
      );
      jest.mocked(isCloudAvailable).mockReturnValue(false);
    });

    it('labels the CTA with the price when the store gave one', () => {
      mockUsePremium.mockReturnValue(
        premiumWith(buildPremiumViewModel(input({ config: CONFIG_ON })), {
          prices: { iron: '$4.99', cloud: null },
        })
      );

      renderModal();

      expect(
        screen.getByText('premium.paywall.cta:' + JSON.stringify({ price: '$4.99' }))
      ).toBeTruthy();
      expect(screen.queryByText('premium.subscribe')).toBeNull();
    });

    it('falls back to the plain Subscribe label with no price', () => {
      mockUsePremium.mockReturnValue(
        premiumWith(buildPremiumViewModel(input({ config: CONFIG_ON })), {
          prices: { iron: null, cloud: null },
        })
      );

      renderModal();

      expect(screen.getByText('premium.subscribe')).toBeTruthy();
    });

    it('shows the reassurance only when it can subscribe', () => {
      mockUsePremium.mockReturnValue(
        premiumWith(buildPremiumViewModel(input({ config: CONFIG_ON })))
      );
      const { unmount } = renderModal();
      expect(screen.getByText('premium.paywall.reassurance')).toBeTruthy();
      unmount();

      mockUsePremium.mockReturnValue(premiumWith(buildPremiumViewModel(input({ config: null }))));
      renderModal();
      expect(screen.queryByText('premium.paywall.reassurance')).toBeNull();
    });

    it('shows Restore alongside Subscribe', () => {
      mockUsePremium.mockReturnValue(
        premiumWith(buildPremiumViewModel(input({ config: CONFIG_ON })))
      );

      renderModal();

      expect(screen.getByText('premium.subscribe')).toBeTruthy();
      expect(screen.getByText('premium.restore')).toBeTruthy();
    });

    it('shows the benefit text and no paywall headline when active', () => {
      mockUsePremium.mockReturnValue(
        premiumWith(buildPremiumViewModel(input({ status: 'active' as never })))
      );

      renderModal();

      expect(screen.getByText('premium.benefit')).toBeTruthy();
      expect(screen.queryByText('premium.paywall.headline')).toBeNull();
    });
  });

  describe('the two plans', () => {
    const BOTH = { enabled: true, acceptingNew: true, cloudPlan: true } as never;
    const USAGE = { usedPct: 0, resetsAt: null, devices: { count: 1, max: 3 } } as never;
    const prices = { prices: { iron: '$4.99', cloud: '$2.99' } };

    function renderBoth(premium: ReturnType<typeof premiumWith>, offerCloud = true) {
      mockUsePremium.mockReturnValue(premium);

      return render(<PremiumModal visible onClose={jest.fn()} offerCloud={offerCloud} />);
    }

    const subscriber = (plan: 'iron' | 'cloud') =>
      buildPremiumViewModel(input({ status: 'active' as never, plan, config: BOTH, usage: USAGE }));

    it('lets the person pick, and buys the plan that is picked', () => {
      const premium = premiumWith(buildPremiumViewModel(input({ config: BOTH })), prices);

      renderBoth(premium);
      expect(screen.getByText('premium.plans.title')).toBeTruthy();
      expect(screen.getByText('premium.paywall.headline')).toBeTruthy();

      fireEvent.click(screen.getByTestId('premium-plan-cloud'));

      expect(screen.getByText('premium.cloudPaywall.headline')).toBeTruthy();
      expect(screen.queryByText('premium.paywall.compare.title')).toBeNull();
      expect(screen.queryByText('common.aiGateways.intro')).toBeNull();
      fireEvent.click(screen.getByText('premium.paywall.cta:{"price":"$2.99"}'));
      expect(premium.subscribe).toHaveBeenCalledWith('cloud');
    });

    it('sells Iron alone where the screen is about the AI', () => {
      renderBoth(premiumWith(buildPremiumViewModel(input({ config: BOTH })), prices), false);

      expect(screen.queryByTestId('premium-plan-cloud')).toBeNull();
      expect(screen.getByText('premium.title')).toBeTruthy();
    });

    it('sells Cloud alone while Iron takes nobody new, without saying so about Iron', () => {
      const view = buildPremiumViewModel(
        input({ config: { ...(BOTH as object), acceptingNew: false } as never })
      );

      renderBoth(premiumWith(view, prices));

      expect(screen.getByText('cloud.title')).toBeTruthy();
      expect(screen.queryByText('premium.notice.not_accepting')).toBeNull();
      expect(screen.getByText('premium.paywall.cta:{"price":"$2.99"}')).toBeTruthy();
    });

    it('shows a Cloud subscriber no AI switch, only the way up to Iron', () => {
      const premium = premiumWith(subscriber('cloud'), prices);

      renderBoth(premium);

      expect(screen.getByText('cloud.title')).toBeTruthy();
      expect(screen.queryByRole('switch')).toBeNull();
      expect(screen.queryByText('premium.downgrade.action')).toBeNull();
      fireEvent.click(screen.getByText('premium.upgrade.actionWithPrice:{"price":"$4.99"}'));
      expect(premium.subscribe).toHaveBeenCalledWith('iron');
    });

    it('asks before moving an Iron subscriber to Cloud, and says when it happens', async () => {
      const premium = premiumWith(subscriber('iron'), {
        ...prices,
        subscribe: jest.fn(async () => true),
      });

      renderBoth(premium);
      fireEvent.click(screen.getByText('premium.downgrade.action'));
      expect(screen.getByText('premium.downgrade.body:{"price":"$2.99"}')).toBeTruthy();
      expect(premium.subscribe).not.toHaveBeenCalled();

      await act(async () => {
        fireEvent.click(screen.getByText('premium.downgrade.confirm'));
      });

      expect(premium.subscribe).toHaveBeenCalledWith('cloud');
      expect(mockShowSnackbar).toHaveBeenCalledWith('success', 'premium.downgrade.done');
    });

    it('asks no AI consent after a restore that wants none', async () => {
      const premium = premiumWith(subscriber('cloud'), { consentNeeded: jest.fn(() => true) });
      beginPremiumActivity('restore');
      endPremiumActivity('restore', { ok: true, asksConsent: false });

      await act(async () => {
        renderBoth(premium);
      });

      expect(screen.queryByText('premium.consent.title')).toBeNull();
    });
  });

  it('offers someone under 18 no way to subscribe or restore, and says why', () => {
    const blocked = useCloudAiBlockedForAge as jest.Mock;
    blocked.mockReturnValue(true);
    mockUsePremium.mockReturnValue(
      premiumWith(
        buildPremiumViewModel(input({ status: 'not_subscribed' as never, config: CONFIG_ON }))
      )
    );

    renderModal();

    expect(screen.getByText('common.ageGate.cloudAi:{"age":18}')).toBeTruthy();
    expect(screen.queryByText('premium.subscribe')).toBeNull();
    expect(screen.queryByText('premium.restore')).toBeNull();
    blocked.mockReturnValue(false);
  });

  it('shows the loading text while the status is unknown', () => {
    mockUsePremium.mockReturnValue(premiumWith(buildPremiumViewModel(input({ status: null }))));

    renderModal();

    expect(screen.getByText('premium.loading')).toBeTruthy();
  });
});

describe('PremiumModal busy feedback', () => {
  const paywall = buildPremiumViewModel(input({ config: CONFIG_ON, busy: true }));
  const activeView = buildPremiumViewModel(
    input({
      status: 'active' as never,
      usage: { usedPct: 10, resetsAt: null, devices: { count: 1, max: 3 } } as never,
    })
  );

  beforeEach(() => {
    mockUsePremium.mockReset();
    resetPremiumActivity();
  });

  it.each([
    ['store', 'subscribe'],
    ['confirming', 'subscribe'],
    ['slow', 'restore'],
  ] as const)('shows the %s stage line in the paywall footer, keeps the buttons', (stage, kind) => {
    mockUsePremium.mockReturnValue(premiumWith(paywall, { busy: true, activity: { kind, stage } }));

    renderModal();

    const line = screen.getByText(PREMIUM_BUSY_KEYS[stage]);
    expect(line.closest('[aria-live]')?.getAttribute('aria-live')).toBe('polite');
    expect(screen.getByText('premium.subscribe')).toBeTruthy();
    expect(
      screen.getByText('premium.restore').closest('[aria-disabled]')?.getAttribute('aria-disabled')
    ).toBe('true');
  });

  it('shows no line when idle', () => {
    mockUsePremium.mockReturnValue(premiumWith(paywall));
    renderModal();

    Object.values(PREMIUM_BUSY_KEYS).forEach((key) => expect(screen.queryByText(key)).toBeNull());
  });

  it('shows a status line and disables the switch and reset while resetting', () => {
    mockUsePremium.mockReturnValue(
      premiumWith(activeView, { busy: true, activity: { kind: 'reset', stage: null } })
    );

    renderModal();

    expect(screen.getByText(PREMIUM_BUSY_KEYS.reset)).toBeTruthy();
    expect((screen.getByRole('switch') as HTMLInputElement).disabled).toBe(true);
    expect(
      (screen.getByText('premium.reset').closest('button') as HTMLButtonElement).disabled
    ).toBe(true);
  });

  it('shows a status line while the AI switch is being saved', () => {
    mockUsePremium.mockReturnValue(
      premiumWith(activeView, { busy: true, activity: { kind: 'toggle', stage: null } })
    );

    renderModal();

    expect(screen.getByText(PREMIUM_BUSY_KEYS.toggle)).toBeTruthy();
  });

  it('asks the consent question on open when a purchase finished while it was closed', async () => {
    beginPremiumActivity('subscribe');
    endPremiumActivity('subscribe', { ok: true, asksConsent: true });
    mockUsePremium.mockReturnValue(premiumWith(activeView, { consentNeeded: jest.fn(() => true) }));

    renderModal();

    expect(await screen.findByText('premium.consent.title')).toBeTruthy();
  });

  it('does not ask again when consent is already on record, and asks only once', async () => {
    beginPremiumActivity('restore');
    endPremiumActivity('restore', { ok: true, asksConsent: true });
    mockUsePremium.mockReturnValue(
      premiumWith(activeView, { consentNeeded: jest.fn(() => false) })
    );

    const { unmount } = renderModal();
    await act(async () => undefined);
    expect(screen.queryByText('premium.consent.title')).toBeNull();
    unmount();

    mockUsePremium.mockReturnValue(premiumWith(activeView, { consentNeeded: jest.fn(() => true) }));
    renderModal();
    await act(async () => undefined);
    expect(screen.queryByText('premium.consent.title')).toBeNull();
  });
});

describe('PremiumModal closing dismisses the last failure', () => {
  it('clears a cancelled-purchase failure when the modal closes, so a reopen shows no stale notice', () => {
    mockUsePremium.mockReturnValue(premiumWith(buildPremiumViewModel(input())));
    beginPremiumActivity('subscribe');
    endPremiumActivity('subscribe', { ok: false, failure: 'purchase_cancelled' });
    expect(getPremiumActionFailure()).toBe('purchase_cancelled');

    const { rerender } = render(<PremiumModal visible onClose={jest.fn()} />);
    rerender(<PremiumModal visible={false} onClose={jest.fn()} />);

    expect(getPremiumActionFailure()).toBeNull();

    rerender(<PremiumModal visible onClose={jest.fn()} />);
    expect(getPremiumActionFailure()).toBeNull();
    expect(screen.queryByText(PREMIUM_NOTICES.purchase_cancelled.key)).toBeNull();
  });
});
