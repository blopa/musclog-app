import { SUPPORTER_FIXTURE_STATES } from '@/components/supporter/supporterFixtureStates';
import { SUPPORTER_PRODUCT_IDS } from '@/constants/supporter';

describe('SUPPORTER_FIXTURE_STATES', () => {
  const byId = (id: string) => {
    const state = SUPPORTER_FIXTURE_STATES.find((candidate) => candidate.id === id);
    if (!state) {
      throw new Error(`no fixture state ${id}`);
    }

    return state.build();
  };

  it('lists the states in order with exact labels', () => {
    expect(SUPPORTER_FIXTURE_STATES.map((state) => [state.id, state.label])).toEqual([
      ['loading', 'Loading'],
      ['ready', 'Ready'],
      ['long-prices', 'Long Prices'],
      ['owned', 'Thank You'],
      ['pending', 'Pending'],
      ['buying', 'Buying'],
      ['offline', 'Offline'],
      ['not-allowed', 'Not Allowed'],
      ['restore-only', 'Restore Only'],
      ['failed', 'Failed'],
    ]);
  });

  it('gives every state a unique id and label, so every button is unique', () => {
    const labels = SUPPORTER_FIXTURE_STATES.map((state) => `Open Supporter Modal (${state.label})`);
    expect(new Set(labels).size).toBe(labels.length);
    expect(new Set(SUPPORTER_FIXTURE_STATES.map((state) => state.id)).size).toBe(
      SUPPORTER_FIXTURE_STATES.length
    );
  });

  it('builds the states the sheet reads', () => {
    expect(byId('loading')).toMatchObject({ selling: true, offer: { status: 'loading' } });
    expect(byId('loading').record.products).toEqual([]);

    const ready = byId('ready');
    expect(ready.offer.status === 'ready' && ready.offer.offers.map((o) => o.productId)).toEqual([
      ...SUPPORTER_PRODUCT_IDS,
    ]);
    expect(ready.offer.status === 'ready' && ready.offer.offers.map((o) => o.priceString)).toEqual([
      '€1.00',
      '€3.00',
      '€5.00',
    ]);

    expect(byId('owned')).toMatchObject({ notice: 'thank_you' });
    expect(byId('owned').record).toMatchObject({
      owned: true,
      products: [SUPPORTER_PRODUCT_IDS[0]],
      iconBadge: true,
    });

    expect(byId('pending').record.pending).toEqual({
      productId: SUPPORTER_PRODUCT_IDS[1],
      sinceMs: 0,
      awaitingApproval: true,
    });

    expect(byId('buying')).toMatchObject({
      busy: true,
      working: 'purchase',
      buying: SUPPORTER_PRODUCT_IDS[1],
    });

    expect(byId('offline').offer).toEqual({ status: 'error', failure: 'network' });
    expect(byId('not-allowed').offer).toEqual({ status: 'error', failure: 'not_allowed' });
    expect(byId('restore-only')).toMatchObject({
      selling: false,
      offer: { status: 'ready', offers: [] },
    });
    expect(byId('failed').notice).toBe('failed');
  });

  it('gives every build inert actions that resolve, and buy calls nothing', async () => {
    for (const state of SUPPORTER_FIXTURE_STATES) {
      const built = state.build();
      await expect(built.buy(SUPPORTER_PRODUCT_IDS[0])).resolves.toBe(false);
      await expect(built.restore()).resolves.toBe(false);
      await expect(built.setIconBadge(true)).resolves.toBe(false);
      await expect(built.retry()).resolves.toBeUndefined();
    }
  });
});
