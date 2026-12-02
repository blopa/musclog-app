import { dropShape, reportModalEvent } from '../modalTelemetry';
import { captureMessage } from '../sentry';

jest.mock('../sentry', () => ({ captureMessage: jest.fn().mockResolvedValue(undefined) }));

describe('dropShape', () => {
  it('says alone when no other modal is presented', () => {
    expect(dropShape(false, 0)).toBe('alone');
    expect(dropShape(true, 0)).toBe('alone');
  });

  it('tells a modal beside another from one inside another', () => {
    expect(dropShape(false, 1)).toBe('beside-another');
    expect(dropShape(true, 2)).toBe('inside-another');
  });
});

describe('reportModalEvent', () => {
  beforeEach(() => {
    jest.mocked(captureMessage).mockClear();
  });

  it('sends one grouped message per event and shape, with tags only', () => {
    reportModalEvent('ios-modal-not-presented', 'shape-a', { route: 'app/food', others: '1' });

    expect(captureMessage).toHaveBeenCalledWith('ios-modal-not-presented', {
      level: 'warning',
      tags: { route: 'app/food', others: '1', shape: 'shape-a' },
      fingerprint: ['ios-modal-not-presented', 'shape-a'],
    });
  });

  it('reports an orphaned modal controller as an error', () => {
    reportModalEvent('ios-modal-orphaned', 'shape-e', { route: 'app/food' });

    expect(captureMessage).toHaveBeenCalledWith('ios-modal-orphaned', {
      level: 'error',
      tags: { route: 'app/food', shape: 'shape-e' },
      fingerprint: ['ios-modal-orphaned', 'shape-e'],
    });
  });

  it('reports each event and shape once per session', () => {
    reportModalEvent('ios-modal-hold-expired', 'shape-b');
    reportModalEvent('ios-modal-hold-expired', 'shape-b');

    expect(captureMessage).toHaveBeenCalledTimes(1);

    reportModalEvent('ios-modal-hold-expired', 'shape-c');
    reportModalEvent('ios-modal-not-presented', 'shape-b');

    expect(captureMessage).toHaveBeenCalledTimes(3);
  });

  it('never throws when sending fails', () => {
    jest.mocked(captureMessage).mockRejectedValueOnce(new Error('offline'));

    expect(() => reportModalEvent('ios-modal-not-presented', 'shape-d')).not.toThrow();
  });
});
