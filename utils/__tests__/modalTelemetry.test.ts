import { dropShape, reportModalEvent } from '../modalTelemetry';
import { reportMessage } from '../sentry';

jest.mock('../sentry', () => ({ reportMessage: jest.fn() }));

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
    jest.mocked(reportMessage).mockClear();
  });

  it('sends one grouped message per event and shape, with tags only', () => {
    reportModalEvent('ios-modal-not-presented', 'alone', { route: 'app/food', others: '1' });

    expect(reportMessage).toHaveBeenCalledWith('ios-modal-not-presented', {
      level: 'warning',
      tags: { route: 'app/food', others: '1', shape: 'alone' },
      fingerprint: ['ios-modal-not-presented', 'alone'],
    });
  });

  it('reports an orphaned modal controller as an error', () => {
    reportModalEvent('ios-modal-orphaned', 'not-healed', { route: 'app/food' });

    expect(reportMessage).toHaveBeenCalledWith('ios-modal-orphaned', {
      level: 'error',
      tags: { route: 'app/food', shape: 'not-healed' },
      fingerprint: ['ios-modal-orphaned', 'not-healed'],
    });
  });

  it('reports each modal that fails once, in the same group', () => {
    const fail = (modal: string) =>
      reportModalEvent('ios-modal-not-presented', 'inside-another', { modal });

    fail('MealPrepModal:FullScreenModal');
    fail('MealPrepModal:FullScreenModal');
    fail('MealPhotoDetailsModal:FullScreenModal');

    expect(reportMessage).toHaveBeenCalledTimes(2);
    expect(reportMessage).toHaveBeenLastCalledWith('ios-modal-not-presented', {
      level: 'warning',
      tags: { modal: 'MealPhotoDetailsModal:FullScreenModal', shape: 'inside-another' },
      fingerprint: ['ios-modal-not-presented', 'inside-another'],
    });
  });

  it('reports each event and shape once per session', () => {
    reportModalEvent('ios-modal-hold-expired', 'nested-still-presented');
    reportModalEvent('ios-modal-hold-expired', 'nested-still-presented');

    expect(reportMessage).toHaveBeenCalledTimes(1);

    reportModalEvent('ios-modal-orphaned', 'healed');
    reportModalEvent('ios-modal-orphaned', 'healed-stacked');

    expect(reportMessage).toHaveBeenCalledTimes(3);
  });
});
