import { act, fireEvent, render, screen } from '@testing-library/react';
import { useIsCramped } from 'platework/src/hooks/useIsCramped';

import { CloudSettingsModal } from '@/components/modals/CloudSettingsModal';
import { useCloudAccount, useCloudStatus } from '@/hooks/useCloudAccount';
import { useCloudAiBlockedForAge } from '@/hooks/useCloudAiAge';
import { useCloudState, useIsCloudSyncing } from '@/hooks/useCloudState';
import { usePremium } from '@/hooks/usePremium';
import {
  agreeToCloudConsent,
  deleteCloudAccount,
  openConnectWindow,
  removeCloudPhone,
  removeSignInMethod,
  signInToCloud,
} from '@/services/cloud/cloudAccount';
import { CloudError } from '@/services/cloud/cloudClient';
import { type CloudState, NEW_CLOUD_STATE, saveCloudState } from '@/services/cloud/cloudState';
import type { CloudAccount } from '@/utils/cloud/apiContract';

jest.mock('@/hooks/useCloudAccount', () => ({
  useCloudAccount: jest.fn(),
  useCloudStatus: jest.fn(),
}));
jest.mock('@/hooks/useCloudState', () => ({
  useCloudState: jest.fn(),
  useIsCloudSyncing: jest.fn(),
}));
jest.mock('@/hooks/useCloudAiAge', () => ({ useCloudAiBlockedForAge: jest.fn() }));
jest.mock('@/hooks/usePremium', () => ({ usePremium: jest.fn() }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/services/cloud/cloudAccount', () => ({
  addSignInMethod: jest.fn(),
  agreeToCloudConsent: jest.fn(),
  assistantAddress: () => 'https://cloud.example/mcp',
  connectPhone: jest.fn(),
  deleteCloudAccount: jest.fn(),
  disconnectAssistant: jest.fn(),
  openConnectWindow: jest.fn(),
  removeCloudPhone: jest.fn(),
  removeSignInMethod: jest.fn(),
  signInToCloud: jest.fn(),
}));
jest.mock('@/services/cloud/cloudState', () => ({
  NEW_CLOUD_STATE: {
    since: 0,
    hasJoined: false,
    lastSyncedAt: null,
    push: 'stored',
    hasLapsed: false,
    isAssistantConnected: false,
    writesHealth: false,
    accessChangedAt: 0,
    accessSeenAt: 0,
    consentVersion: 1,
    requiredConsentVersion: 1,
  },
  needsCloudConsent: ({ consentVersion }: CloudState) => consentVersion < 1,
  needsCloudUpdate: ({ requiredConsentVersion }: CloudState) => requiredConsentVersion > 1,
  hasNewAccess: ({ accessChangedAt, accessSeenAt }: CloudState) => accessChangedAt > accessSeenAt,
  saveCloudState: jest.fn(async () => undefined),
}));
jest.mock('@/services/cloud/cloudSync', () => ({ syncNow: jest.fn() }));
jest.mock('@/services/cloud/leaveCloud', () => ({ leaveCloud: jest.fn() }));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: jest.fn() }),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));
jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn(async () => undefined) }),
}));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key}:${JSON.stringify(params)}` : key,
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  }),
}));
const mockScrollTo = jest.fn();
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({ visible, children, footer, scrollViewRef }: any) => {
    scrollViewRef.current = { scrollTo: mockScrollTo };

    return visible ? (
      <div>
        {children}
        {footer}
      </div>
    ) : null;
  },
}));
jest.mock('@/components/modals/PremiumModal', () => ({ PremiumModal: () => null }));
jest.mock('@/components/modals/ConfirmationModal', () => ({
  ConfirmationModal: ({ visible, onClose, onConfirm, title, confirmLabel, cancelLabel }: any) =>
    visible ? (
      <div role="dialog">
        <span>{title}</span>
        <button
          onClick={async () => {
            await onConfirm();
            onClose();
          }}
        >
          {confirmLabel}
        </button>
        <button onClick={onClose}>{cancelLabel}</button>
      </div>
    ) : null,
}));
jest.mock('platework/src/hooks/useIsCramped', () => ({ useIsCramped: jest.fn(() => false) }));
jest.mock('platework/src/components/Button', () => ({
  Button: ({ label, onPress, disabled }: any) => (
    <button disabled={disabled} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('platework/src/components/TextButton', () => ({
  TextButton: ({ label, accessibilityLabel, onPress, disabled }: any) => (
    <button aria-label={accessibilityLabel} disabled={disabled} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('platework/src/components/InfoCard', () => ({
  InfoCard: ({ label, message }: any) => (
    <div role="alert">
      <span>{label}</span>
      <p>{message}</p>
    </div>
  ),
}));
jest.mock('platework/src/components/ListGroup', () => ({
  ListGroup: ({ title, children }: any) => (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  ),
}));
jest.mock('platework/src/components/ListRow', () => ({
  ListRow: ({ title, subtitle, trailing }: any) => (
    <div>
      <span>{title}</span>
      <span>{subtitle}</span>
      {trailing}
    </div>
  ),
}));
jest.mock('platework/src/skin/SkinBox', () => ({
  SkinBox: ({ children }: any) => <div>{children}</div>,
}));

const ACCOUNT: CloudAccount = {
  sign_in_methods: [
    { id: 'google', removable: false },
    { id: 'apple', removable: true },
  ],
  phones: [
    {
      id: 'this-phone',
      label: 'Pixel 9',
      last_seen_day: '2026-12-30',
      is_this_phone: true,
      writes_health: true,
    },
    {
      id: 'other-phone',
      label: 'iPhone 15',
      last_seen_day: '2026-12-29',
      is_this_phone: false,
      writes_health: false,
    },
  ],
  assistants: [{ id: 'claude', name: 'Claude', connected_at: 0, scopes: [] }],
  subscription: 'active',
  deleted_on: null,
};

const SYNCED: CloudState = { ...NEW_CLOUD_STATE, hasJoined: true, lastSyncedAt: 1_700_000_000_000 };

function setUp({
  state = null as CloudState | null,
  account = ACCOUNT,
  phase = 'active',
  isUnderAge = false,
  accepting = true,
} = {}) {
  jest.mocked(useCloudState).mockReturnValue(state);
  jest.mocked(useCloudAiBlockedForAge).mockReturnValue(isUnderAge);
  jest
    .mocked(usePremium)
    .mockReturnValue({ view: { phase, offers: { iron: null, cloud: null } } } as never);
  jest.mocked(useCloudStatus).mockReturnValue({ data: { accepting, providers: [] } } as never);
  const show = (data: CloudAccount) =>
    jest.mocked(useCloudAccount).mockReturnValue({ data, isLoading: false, error: null } as never);

  show(account);

  const { rerender } = render(<CloudSettingsModal visible onClose={jest.fn()} />);

  return {
    receive: (next: CloudAccount) => {
      show(next);
      rerender(<CloudSettingsModal visible onClose={jest.fn()} />);
    },
  };
}

const press = async (name: string) => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
  });
};

describe('CloudSettingsModal', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    jest.mocked(useIsCloudSyncing).mockReturnValue(false);
    jest.mocked(signInToCloud).mockResolvedValue(null);
  });

  describe('while off', () => {
    it('offers Musclog Iron instead of turning on without it', () => {
      setUp({ phase: 'not_subscribed' });

      expect(screen.getByText('cloud.intro.getIron')).toBeTruthy();
      expect(screen.queryByText('cloud.intro.cta')).toBeNull();
    });

    it('lets a phone without Iron sign in to an account that has it', async () => {
      setUp({ phase: 'not_subscribed' });

      await press('cloud.intro.signIn');

      expect(signInToCloud).not.toHaveBeenCalled();

      await press('cloud.consent.confirm');

      expect(signInToCloud).toHaveBeenCalledTimes(1);
    });

    it('asks for consent before anything is sent and sends it after agreeing', async () => {
      setUp();

      await press('cloud.intro.cta');

      expect(screen.getByRole('dialog').textContent).toContain('cloud.consent.title');
      expect(signInToCloud).not.toHaveBeenCalled();

      await press('cloud.consent.confirm');

      expect(signInToCloud).toHaveBeenCalledTimes(1);
    });

    it('goes back to the top, where a failed sign-in is explained', async () => {
      setUp({ phase: 'not_subscribed' });

      await press('cloud.intro.signIn');
      expect(mockScrollTo).not.toHaveBeenCalled();

      await press('cloud.consent.confirm');
      expect(mockScrollTo).toHaveBeenCalledWith({ y: 0, animated: false });
    });

    it('sends nothing when consent is declined', async () => {
      setUp();

      await press('cloud.intro.cta');
      await press('cloud.consent.cancel');

      expect(screen.queryByRole('dialog')).toBeNull();
      expect(signInToCloud).not.toHaveBeenCalled();
    });

    it('tells someone under 18 why it cannot be turned on', () => {
      setUp({ isUnderAge: true });

      expect(screen.getByRole('alert').textContent).toContain('common.ageGate.cloudAi');
      expect(screen.queryByRole('button')).toBeNull();
    });

    it('says there is no room when no new accounts are accepted', () => {
      setUp({ accepting: false });

      expect(screen.getByText('cloud.intro.noRoom')).toBeTruthy();
    });
  });

  describe('while on', () => {
    it('shows the last sync, the phones and the assistants', () => {
      setUp({ state: SYNCED });

      expect(screen.getByText('cloud.status.upToDate')).toBeTruthy();
      expect(screen.getByText(/^cloud\.status\.lastSynced:/)).toBeTruthy();
      expect(screen.getByText('Pixel 9')).toBeTruthy();
      expect(screen.getByText('iPhone 15')).toBeTruthy();
      expect(screen.getByText('Claude')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'cloud.assistants.connect' })).toBeTruthy();
      expect(screen.getAllByText('cloud.phones.remove')).toHaveLength(1);
      expect(
        screen.queryByRole('button', { name: 'cloud.phones.removeLabel:{"phone":"Pixel 9"}' })
      ).toBeNull();
    });

    it('stops to ask again when the notice changed', async () => {
      setUp({ state: { ...SYNCED, consentVersion: 0 } });

      expect(screen.getByRole('alert').textContent).toContain('cloud.consentUpdate.title');

      await press('cloud.consentUpdate.cta');

      expect(agreeToCloudConsent).not.toHaveBeenCalled();

      await press('cloud.consent.confirm');

      expect(agreeToCloudConsent).toHaveBeenCalledTimes(1);
      expect(signInToCloud).not.toHaveBeenCalled();
    });

    it('asks for an update instead of syncing when the notice is newer than the app', () => {
      setUp({ state: { ...SYNCED, requiredConsentVersion: 2 } });

      expect(screen.getByRole('alert').textContent).toContain('cloud.appUpdate.title');
      expect(screen.queryByText('cloud.status.upToDate')).toBeNull();
      expect(screen.queryByRole('button', { name: 'cloud.consentUpdate.cta' })).toBeNull();
    });

    it('removes another phone only after asking', async () => {
      setUp({ state: SYNCED });

      await press('cloud.phones.removeLabel:{"phone":"iPhone 15"}');

      expect(removeCloudPhone).not.toHaveBeenCalled();

      await press('cloud.phones.remove');

      expect(removeCloudPhone).toHaveBeenCalledWith('other-phone');
    });

    it.each([
      ['beside', false],
      ['under', true],
    ])('puts the button of a row %s its text when cramped is %s', async (_, isCramped) => {
      jest.mocked(useIsCramped).mockReturnValue(isCramped);
      setUp({ state: SYNCED });
      const button = screen.getByRole('button', {
        name: 'cloud.phones.removeLabel:{"phone":"iPhone 15"}',
      });

      expect(screen.getByText('iPhone 15').parentElement?.contains(button)).toBe(!isCramped);

      fireEvent.click(button);

      expect(screen.getByRole('dialog')).toBeTruthy();
    });

    it('removes only a sign-in method that was added later, after asking', async () => {
      setUp({ state: SYNCED });

      expect(
        screen.queryByRole('button', { name: 'cloud.signIn.removeLabel:{"provider":"Google"}' })
      ).toBeNull();

      await press('cloud.signIn.removeLabel:{"provider":"Apple"}');
      expect(removeSignInMethod).not.toHaveBeenCalled();

      await press('cloud.signIn.remove');
      expect(removeSignInMethod).toHaveBeenCalledWith('apple');
    });

    it('tells about new access until the person has seen it', async () => {
      setUp({ state: { ...SYNCED, accessChangedAt: 2000, accessSeenAt: 1000 } });

      expect(screen.getByRole('alert').textContent).toContain('cloud.access.title');

      await press('cloud.access.dismiss');

      expect(saveCloudState).toHaveBeenCalledWith({ accessSeenAt: 2000 });
    });

    it('says nothing about access already seen', () => {
      setUp({ state: { ...SYNCED, accessChangedAt: 2000, accessSeenAt: 2000 } });

      expect(screen.queryByText('cloud.access.title')).toBeNull();
    });

    it('deletes the account only after asking', async () => {
      setUp({ state: SYNCED });

      await press('cloud.delete.action');

      expect(deleteCloudAccount).not.toHaveBeenCalled();

      await press('cloud.delete.confirm');

      expect(deleteCloudAccount).toHaveBeenCalledTimes(1);
    });

    it('shows how to connect only after opening the connection on the server', async () => {
      setUp({ state: SYNCED });

      expect(screen.queryByText('https://cloud.example/mcp')).toBeNull();

      await press('cloud.assistants.connect');

      expect(openConnectWindow).toHaveBeenCalledTimes(1);
      expect(openConnectWindow).toHaveBeenCalledWith('');
      expect(screen.getByText('cloud.assistants.howTo:{"count":10}')).toBeTruthy();
      expect(screen.getByText('https://cloud.example/mcp')).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'cloud.assistants.connect' })).toBeNull();
    });

    it('closes the instructions once an app has connected', async () => {
      const { receive } = setUp({ state: SYNCED });
      await press('cloud.assistants.connect');

      receive({
        ...ACCOUNT,
        assistants: [
          ...ACCOUNT.assistants,
          { id: 'new', name: 'Open WebUI', connected_at: 1, scopes: [] },
        ],
      });

      expect(screen.queryByText('https://cloud.example/mcp')).toBeNull();
      expect(screen.getByRole('button', { name: 'cloud.assistants.connect' })).toBeTruthy();
    });

    it('keeps the instructions closed when the app that connected is removed again', async () => {
      const { receive } = setUp({ state: SYNCED });
      await press('cloud.assistants.connect');
      receive({
        ...ACCOUNT,
        assistants: [
          ...ACCOUNT.assistants,
          { id: 'new', name: 'Open WebUI', connected_at: 1, scopes: [] },
        ],
      });

      receive({ ...ACCOUNT });

      expect(screen.queryByText('https://cloud.example/mcp')).toBeNull();
      expect(screen.getByRole('button', { name: 'cloud.assistants.connect' })).toBeTruthy();
    });

    it('closes the instructions when the ten minutes are over', async () => {
      jest.useFakeTimers();

      try {
        setUp({ state: SYNCED });
        await press('cloud.assistants.connect');

        await act(async () => {
          jest.advanceTimersByTime(10 * 60 * 1000);
        });

        expect(screen.queryByText('https://cloud.example/mcp')).toBeNull();
        expect(screen.getByRole('button', { name: 'cloud.assistants.connect' })).toBeTruthy();
      } finally {
        jest.useRealTimers();
      }
    });

    it('keeps the instructions shut when the connection could not be opened', async () => {
      jest.mocked(openConnectWindow).mockRejectedValue(new CloudError('offline'));
      setUp({ state: SYNCED });

      await press('cloud.assistants.connect');

      expect(screen.getByRole('alert').textContent).toContain('cloud.errors.offline');
      expect(screen.queryByText('https://cloud.example/mcp')).toBeNull();
    });

    it('offers no new connection while the notice is out of date', () => {
      setUp({ state: { ...SYNCED, consentVersion: 0 } });

      expect(screen.queryByRole('button', { name: 'cloud.assistants.connect' })).toBeNull();
    });

    it('hides syncing and assistant instructions once Iron has ended', () => {
      setUp({ state: { ...SYNCED, hasLapsed: true }, account: { ...ACCOUNT, assistants: [] } });

      expect(screen.queryByText('cloud.status.syncNow')).toBeNull();
      expect(screen.queryByText('cloud.status.upToDate')).toBeNull();
      expect(screen.queryByText('cloud.assistants.title')).toBeNull();
      expect(screen.queryByRole('button', { name: 'cloud.assistants.connect' })).toBeNull();
      expect(screen.getByText('cloud.status.lapsed')).toBeTruthy();
    });

    it('does not claim to be up to date while uploads are paused', () => {
      setUp({ state: { ...SYNCED, push: 'paused' } });

      expect(screen.getByText('cloud.status.paused')).toBeTruthy();
      expect(screen.queryByText('cloud.status.upToDate')).toBeNull();
    });

    it('warns when an action fails', async () => {
      jest.mocked(removeCloudPhone).mockRejectedValue(new CloudError('offline'));
      setUp({ state: SYNCED });

      await press('cloud.phones.removeLabel:{"phone":"iPhone 15"}');
      await press('cloud.phones.remove');

      expect(screen.getByRole('alert').textContent).toContain('cloud.errors.offline');
      expect(mockScrollTo).toHaveBeenCalledWith({ y: 0, animated: false });
    });
  });
});
