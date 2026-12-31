import { Inbox } from '../inbox';
import { Outbox } from '../outbox';
import { runSync, type SyncSession } from '../syncRun';

jest.mock('../inbox', () => ({
  Inbox: jest.fn(() => ({ apply: jest.fn(async () => []) })),
}));
jest.mock('../outbox', () => ({ Outbox: jest.fn() }));
jest.mock('../settle', () => ({
  Settlement: jest.fn(() => ({ note: jest.fn(), run: jest.fn(async () => []) })),
}));
jest.mock('../ledger', () => ({ Ledger: jest.fn() }));
jest.mock('../wireIds', () => ({ WireIds: jest.fn() }));
jest.mock('../startOver', () => ({ startOver: jest.fn() }));
jest.mock('@/utils/sentry', () => ({ reportMessage: jest.fn() }));

const RESPONSE = {
  seq: 1,
  more: false,
  documents: [],
  push: 'stored',
  too_large: [],
  documents_left_today: 100,
  assistant_connected: false,
  writes_health: false,
  epoch: '1',
  access_changed_at: 0,
} as const;

const session = (send: SyncSession['send']): SyncSession => ({
  position: { since: 0, hasJoined: false, isRereading: false, epoch: null },
  timeZone: 'Europe/Amsterdam',
  send,
  save: jest.fn(async () => {}),
  onApplied: jest.fn(),
  shouldStop: () => false,
});

describe('a phone that joins', () => {
  it('stops preferring the account once it has caught up', async () => {
    const shipments = [{ documents: [], knownColumns: {} }];
    jest.mocked(Outbox).mockImplementation(
      () =>
        ({
          next: jest.fn(async () => shipments.shift() ?? null),
          settle: jest.fn(),
        }) as never
    );
    const joining: boolean[] = [];
    jest.mocked(Inbox).mockImplementation((_, __, isJoining) => {
      return { apply: jest.fn(async () => (joining.push(isJoining), [])) } as never;
    });

    await runSync(session(jest.fn(async () => ({ ...RESPONSE, documents: [], too_large: [] }))));

    expect(joining).toEqual([true, false]);
  });
});
