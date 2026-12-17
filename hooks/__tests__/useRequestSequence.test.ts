import { createRequestSequence, isStaleRequest } from '../useRequestSequence';

describe('createRequestSequence', () => {
  it('lets only the newest initial request stay current', () => {
    const sequence = createRequestSequence();
    const first = sequence.startInitial();
    const second = sequence.startInitial();

    expect(first.isCurrent()).toBe(false);
    expect(second.isCurrent()).toBe(true);
  });

  it('throws a stale error from ensure and check once superseded', () => {
    const sequence = createRequestSequence();
    const ticket = sequence.startInitial();
    sequence.cancel();

    let caught: unknown;
    try {
      ticket.ensure('value');
    } catch (error) {
      caught = error;
    }

    expect(isStaleRequest(caught)).toBe(true);
    expect(() => ticket.check()).toThrow();
  });

  it('returns the value from ensure while current', () => {
    const sequence = createRequestSequence();
    const ticket = sequence.startInitial();

    expect(ticket.ensure(42)).toBe(42);
  });

  it('refuses a second load-more and any load-more during the initial load', () => {
    const sequence = createRequestSequence();
    const initial = sequence.startInitial();

    expect(sequence.startMore()).toBeNull();

    initial.done();
    const more = sequence.startMore();

    expect(more).not.toBeNull();
    expect(sequence.startMore()).toBeNull();

    more?.done();

    expect(sequence.startMore()).not.toBeNull();
  });

  it('drops an in-flight load-more when a new initial load starts', () => {
    const sequence = createRequestSequence();
    sequence.startInitial().done();
    const more = sequence.startMore();
    sequence.startInitial().done();

    expect(more?.isCurrent()).toBe(false);
    expect(sequence.startMore()).not.toBeNull();
  });

  it('ignores done() from a superseded ticket', () => {
    const sequence = createRequestSequence();
    const stale = sequence.startInitial();
    sequence.startInitial();
    stale.done();

    expect(sequence.startMore()).toBeNull();
  });

  it('resets the offset on a new initial load and clears flags on cancel', () => {
    const sequence = createRequestSequence();
    sequence.startInitial().done();
    sequence.setOffset(40);

    expect(sequence.offset()).toBe(40);

    sequence.startInitial();

    expect(sequence.offset()).toBe(0);

    sequence.cancel();

    expect(sequence.startMore()).not.toBeNull();
  });
});
