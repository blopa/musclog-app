import './premiumServiceMocks';
import './premiumServiceHarness';
import { rc } from './premiumServiceMocks';
import { harness, jsonResponse, grantBody, workerFetch, requestsTo } from './premiumServiceHarness';
import {
  enrollThisDevice,
  getHostedGrant,
  getPremiumPlan,
  purchaseAndEnroll,
} from '@/services/premium/premiumService';

describe('the two plans', () => {
  it('buys the Cloud plan and takes the Cloud grant as it comes', async () => {
    harness.fetchMock = workerFetch({
      'POST /v1/enroll': () => jsonResponse(200, { ...grantBody(0), plan: 'cloud' }),
    });
    global.fetch = harness.fetchMock as unknown as typeof fetch;

    const result = await purchaseAndEnroll('cloud');

    expect(rc.buyPlan).toHaveBeenCalledWith('cloud');
    expect(result.ok && result.value.plan).toBe('cloud');
    expect(requestsTo('/v1/enroll')).toHaveLength(1);
    expect(await getPremiumPlan()).toBe('cloud');
  });

  it('asks again after buying Iron while the Worker still answers Cloud', async () => {
    let attempts = 0;
    harness.fetchMock = workerFetch({
      'POST /v1/enroll': () => {
        attempts += 1;

        return jsonResponse(200, { ...grantBody(), plan: attempts < 2 ? 'cloud' : 'iron' });
      },
    });
    global.fetch = harness.fetchMock as unknown as typeof fetch;

    const result = await purchaseAndEnroll('iron');

    expect(result.ok && result.value.plan).toBe('iron');
    expect(requestsTo('/v1/enroll')).toHaveLength(2);
  });

  it('knows no plan on a device that never enrolled', async () => {
    expect(await getPremiumPlan()).toBeNull();
  });

  it.each([
    ['iron', { ok: true }],
    ['cloud', { ok: false, failure: 'subscription_required' }],
  ])('answers a hosted AI grant for the %s plan with %j', async (plan, expected) => {
    harness.fetchMock = workerFetch({
      'POST /v1/enroll': () => jsonResponse(200, { ...grantBody(), plan }),
    });
    global.fetch = harness.fetchMock as unknown as typeof fetch;
    await enrollThisDevice();

    expect(await getHostedGrant()).toMatchObject(expected);
  });
});
