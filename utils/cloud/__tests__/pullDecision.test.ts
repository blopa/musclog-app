import { decidePull, type LocalVersion, type PullSituation } from '@/utils/cloud/pullDecision';

const here = 'food/01';
const there = 'meal/soup';

const local = (over: Partial<LocalVersion> = {}): LocalVersion => ({
  updatedAt: 100,
  isGone: false,
  isClean: false,
  ...over,
});

const situation = (over: Partial<PullSituation> = {}): PullSituation => ({
  local: local(),
  pulled: { updated_at: 100 },
  prefer: 'newest',
  document: here,
  knownDocument: here,
  hasLeftKnownDocument: false,
  hasMoreColumns: false,
  ...over,
});

const decision = (apply: boolean, document = here, resend = false, outbid = false) => ({
  write: apply ? 'pulled' : outbid ? 'outbid' : 'nothing',
  document,
  resend,
});

describe('decidePull', () => {
  it('applies a newer pulled row', () => {
    expect(decidePull(situation({ pulled: { updated_at: 200 } }))).toEqual(decision(true));
  });

  it('refuses an older pulled row and sends the local one again', () => {
    expect(decidePull(situation({ pulled: { updated_at: 50 } }))).toEqual(
      decision(false, here, true)
    );
  });

  it('does nothing for equal versions', () => {
    expect(decidePull(situation())).toEqual(decision(false));
  });

  it('takes an equal version that has columns the local one lacks', () => {
    expect(decidePull(situation({ hasMoreColumns: true }))).toEqual(decision(true));
    expect(decidePull(situation({ hasMoreColumns: true, pulled: { updated_at: 50 } }))).toEqual(
      decision(false, here, true)
    );
    expect(decidePull(situation({ hasMoreColumns: true, prefer: 'local' })).write).not.toBe(
      'pulled'
    );
    expect(decidePull(situation({ hasMoreColumns: true, prefer: 'either' })).write).toBe('nothing');
  });

  it('lets a tombstone win over a live row of the same time', () => {
    expect(decidePull(situation({ pulled: { updated_at: 100, gone: 'deleted' } }))).toEqual(
      decision(true)
    );
  });

  it('takes the older server copy over a clean row of the same document', () => {
    const clean = situation({ local: local({ isClean: true }), pulled: { updated_at: 50 } });

    expect(decidePull(clean)).toEqual(decision(true));
  });

  it('does not treat a clean row as the server copy when it comes from another document', () => {
    const clean = situation({
      local: local({ isClean: true }),
      pulled: { updated_at: 50 },
      knownDocument: there,
    });

    expect(decidePull(clean)).toEqual(decision(false, here, true));
  });

  it('applies a newer copy from another document but keeps the known one and resends', () => {
    const moved = situation({ pulled: { updated_at: 200 }, knownDocument: there });

    expect(decidePull(moved)).toEqual(decision(true, there, true));
  });

  it('keeps the known document for an equal copy found in another one', () => {
    expect(decidePull(situation({ knownDocument: there }))).toEqual(decision(false, there, true));
  });

  it('points an older copy in another document at that document so it is retracted', () => {
    const stale = situation({ pulled: { updated_at: 50 }, knownDocument: there });

    expect(decidePull(stale)).toEqual(decision(false, here, true));
  });

  it('moves to the new document once the row left the known one', () => {
    const left = situation({
      pulled: { updated_at: 200 },
      knownDocument: there,
      hasLeftKnownDocument: true,
    });

    expect(decidePull(left)).toEqual(decision(true));
  });

  it('takes the document of a row that was nowhere before', () => {
    expect(decidePull(situation({ knownDocument: '' }))).toEqual(decision(false));
  });

  it('ignores an older tombstone in another document', () => {
    const tombstone = situation({
      pulled: { updated_at: 50, gone: 'deleted' },
      knownDocument: there,
    });

    expect(decidePull(tombstone)).toEqual(decision(false, there));
  });

  it.each([50, 100])('applies the pulled row when it is preferred, even from %d', (updatedAt) => {
    const preferred = situation({ prefer: 'pulled', pulled: { updated_at: updatedAt } });

    expect(decidePull(preferred)).toEqual(decision(true));
  });

  it('outbids a newer pulled row when the local one is preferred', () => {
    const preferred = situation({ prefer: 'local', pulled: { updated_at: 200 } });

    expect(decidePull(preferred)).toEqual(decision(false, here, true, true));
  });

  it('does not resend a preferred local row that the server already has', () => {
    expect(decidePull(situation({ prefer: 'local' }))).toEqual(decision(false));
  });

  it('outbids a tombstone of the same time when the local row is preferred', () => {
    const preferred = situation({ prefer: 'local', pulled: { updated_at: 100, gone: 'deleted' } });

    expect(decidePull(preferred)).toEqual(decision(false, here, true, true));
  });

  it('does not outbid an older pulled row when the local one is preferred', () => {
    const preferred = situation({ prefer: 'local', pulled: { updated_at: 50 } });

    expect(decidePull(preferred)).toEqual(decision(false, here, true));
  });

  it('changes nothing when either copy will do', () => {
    const either = situation({ prefer: 'either', pulled: { updated_at: 200 } });

    expect(decidePull(either)).toEqual(decision(false));
  });
});
