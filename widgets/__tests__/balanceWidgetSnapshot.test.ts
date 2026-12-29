import { INITIAL_WIDGET_PALETTE } from '@/widgets/widgetSnapshot';
import {
  BALANCE_WIDGET_URL,
  type BalanceWidgetEntry,
  type BalanceWidgetSnapshot,
  balanceWidgetTimeline,
  buildBalanceWidgetSnapshot,
  expiredBalanceWidgetSnapshot,
  INITIAL_BALANCE_SNAPSHOT,
} from '@/widgets/balanceWidgetSnapshot';
import { WIDGET_ACTIONS, widgetActionUrl } from '@/constants/widgetDeepLinks';
import type { Translate } from '@/utils/translate';

const translate = ((key: string, options?: Record<string, unknown>) =>
  options ? `${key}:${Object.values(options).join(',')}` : key) as Translate;

const build = (entries: BalanceWidgetEntry[]) =>
  buildBalanceWidgetSnapshot({
    entries,
    palette: INITIAL_WIDGET_PALETTE,
    locale: 'en-US',
    translate,
  });

const scoreEntry: BalanceWidgetEntry = {
  source: 'training',
  reading: { kind: 'score', score: 71.6, bandKey: 'trainingBalance.bands.solid' },
  expiresAt: 5000,
};

const noteEntry: BalanceWidgetEntry = {
  source: 'diet',
  reading: { kind: 'note', noteKey: 'widgets.balance.moreDays' },
  expiresAt: 9000,
};

const readySnapshot = (): BalanceWidgetSnapshot => build([scoreEntry, noteEntry]);

describe('buildBalanceWidgetSnapshot', () => {
  it('shows a score row with its rounded value, band and accessibility label', () => {
    const snapshot = readySnapshot();

    expect(snapshot.state).toBe('ready');
    expect(snapshot.rows[0]).toEqual({
      key: 'training',
      kind: 'score',
      label: 'widgets.balance.training',
      score: '72',
      caption: 'trainingBalance.bands.solid',
      accessibilityLabel:
        'trainingBalance.title: 72 trainingBalance.outOf100:100, trainingBalance.bands.solid',
      tilt: -8,
      expiresAt: 5000,
    });
  });

  it('shows a note row with an empty score and the translated note as caption', () => {
    expect(readySnapshot().rows[1]).toEqual({
      key: 'diet',
      kind: 'note',
      label: 'widgets.balance.diet',
      score: '',
      caption: 'widgets.balance.moreDays',
      accessibilityLabel: 'dietBalance.title: widgets.balance.moreDays',
      tilt: -12,
      expiresAt: 9000,
    });
  });

  it('keeps the neutral title, refresh message and widget url', () => {
    const snapshot = readySnapshot();

    expect(snapshot.title).toBe('Musclog');
    expect(snapshot.refreshMessage).toBe('widgets.refresh');
    expect(snapshot.url).toBe(widgetActionUrl(WIDGET_ACTIONS.BalanceScores));
    expect(snapshot.url).toBe(BALANCE_WIDGET_URL);
    expect(snapshot.palette).toBe(INITIAL_WIDGET_PALETTE);
  });

  it('is private with the tap-to-open message when there are no entries', () => {
    const snapshot = build([]);

    expect(snapshot.state).toBe('private');
    expect(snapshot.rows).toEqual([]);
    expect(snapshot.message).toBe('widgets.balance.tapToOpen');
  });

  it('never serialises a null', () => {
    expect(JSON.stringify(readySnapshot())).not.toContain('null');
    expect(JSON.stringify(build([]))).not.toContain('null');
    expect(JSON.stringify(INITIAL_BALANCE_SNAPSHOT)).not.toContain('null');
  });
});

describe('expiredBalanceWidgetSnapshot', () => {
  it('leaves a private or stale snapshot unchanged', () => {
    const privateSnapshot = build([]);
    const staleSnapshot = INITIAL_BALANCE_SNAPSHOT;

    expect(expiredBalanceWidgetSnapshot(privateSnapshot, 99999)).toBe(privateSnapshot);
    expect(expiredBalanceWidgetSnapshot(staleSnapshot, 99999)).toBe(staleSnapshot);
  });

  it('goes stale with the refresh message when every row has expired', () => {
    const expired = expiredBalanceWidgetSnapshot(readySnapshot(), 9000);

    expect(expired.state).toBe('stale');
    expect(expired.rows).toEqual([]);
    expect(expired.message).toBe('widgets.refresh');
  });

  it('turns only the expired row into a refresh note', () => {
    const snapshot = readySnapshot();
    const expired = expiredBalanceWidgetSnapshot(snapshot, 5000);

    expect(expired.state).toBe('ready');
    expect(expired.rows[0]).toEqual({
      ...snapshot.rows[0],
      kind: 'note',
      score: '',
      caption: 'widgets.refresh',
      accessibilityLabel: 'widgets.balance.training: widgets.refresh',
    });
    expect(expired.rows[1]).toEqual(snapshot.rows[1]);
  });

  it('treats an expiry equal to the time as expired', () => {
    const snapshot = readySnapshot();

    expect(expiredBalanceWidgetSnapshot(snapshot, 5000).rows[0].kind).toBe('note');
    expect(expiredBalanceWidgetSnapshot(snapshot, 4999).rows[0].kind).toBe('score');
  });
});

describe('balanceWidgetTimeline', () => {
  it('starts with an entry at the given date and adds one per unique future expiry, sorted', () => {
    const snapshot = build([
      { ...scoreEntry, expiresAt: 3000 },
      { ...noteEntry, expiresAt: 2000 },
      { ...scoreEntry, source: 'training', expiresAt: 2000 },
      { ...noteEntry, source: 'diet', expiresAt: 4000 },
    ]);
    const timeline = balanceWidgetTimeline(snapshot, new Date(1000));

    expect(timeline.map((entry) => entry.date.getTime())).toEqual([1000, 2000, 3000, 4000]);
    expect(timeline[0].props).toEqual(snapshot);
    expect(timeline[1].props.rows.map((row) => row.kind)).toEqual([
      'score',
      'note',
      'note',
      'note',
    ]);
    expect(timeline[2].props.rows.map((row) => row.kind)).toEqual(['note', 'note', 'note', 'note']);
    expect(timeline[3].props.state).toBe('stale');
  });

  it('adds no entry for expiries that have already passed', () => {
    const timeline = balanceWidgetTimeline(readySnapshot(), new Date(10000));

    expect(timeline.map((entry) => entry.date.getTime())).toEqual([10000]);
  });

  it('gives equal expiries one entry', () => {
    const snapshot = build([
      { ...scoreEntry, expiresAt: 4000 },
      { ...noteEntry, expiresAt: 4000 },
    ]);

    expect(balanceWidgetTimeline(snapshot, new Date(1000))).toHaveLength(2);
  });
});

describe('INITIAL_BALANCE_SNAPSHOT', () => {
  it('is stale with no rows and no null', () => {
    expect(INITIAL_BALANCE_SNAPSHOT.state).toBe('stale');
    expect(INITIAL_BALANCE_SNAPSHOT.rows).toEqual([]);
    expect(JSON.stringify(INITIAL_BALANCE_SNAPSHOT)).not.toContain('null');
  });
});
