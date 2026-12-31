import { describe, expect, it } from 'vitest';

import { DAY_MS, newCloud, rowsIn } from './fakes/app';

const MINUTE_MS = 60_000;

const onlyAccount = async () => (await rowsIn('accounts'))[0];

async function linked() {
  const cloud = newCloud();
  const phone = await cloud.linkPhone('ana');

  return { cloud, phone };
}

async function lapsed() {
  const { cloud, phone } = await linked();
  cloud.iron.lapse('lineage-ana');
  cloud.advance(31 * DAY_MS);
  await cloud.maintain();

  return { cloud, phone };
}

describe('maintenance', () => {
  it('clears expired tickets only', async () => {
    const cloud = newCloud();
    cloud.iron.subscribe('lineage-ana');
    await cloud.startSignIn('lineage-ana');
    cloud.advance(10 * MINUTE_MS);
    const { url } = await cloud.startSignIn('lineage-ana');
    cloud.advance(5 * MINUTE_MS);

    await cloud.maintain();

    expect(await rowsIn('tickets')).toHaveLength(1);
    expect((await cloud.fetch(url)).status).toBe(200);
  });

  it('does not ask Iron about a subscription that has not ended', async () => {
    const { cloud } = await linked();
    cloud.advance(29 * DAY_MS);

    await cloud.maintain();

    expect(cloud.iron.calls.checkLineage).toBe(0);
  });

  it('asks once about an ended subscription and keeps a renewed one', async () => {
    const { cloud } = await linked();
    cloud.advance(31 * DAY_MS);
    cloud.iron.subscribe('lineage-ana');

    await cloud.maintain();
    await cloud.maintain();

    expect(cloud.iron.calls.checkLineage).toBe(1);
    expect(await onlyAccount()).toMatchObject({
      lapsed_at: null,
      entitled_until: cloud.now() + 30 * DAY_MS,
    });
  });

  it('marks an ended subscription that was not renewed as lapsed', async () => {
    const { cloud } = await lapsed();

    expect(cloud.iron.calls.checkLineage).toBe(1);
    expect(await onlyAccount()).toMatchObject({ lapsed_at: cloud.now() });
  });

  it('keeps an account 29 days after it lapsed', async () => {
    const { cloud } = await lapsed();
    cloud.advance(29 * DAY_MS);

    await cloud.maintain();

    expect(await rowsIn('accounts')).toHaveLength(1);
  });

  it('deletes an account once it has been lapsed for more than 30 days', async () => {
    const { cloud } = await lapsed();
    cloud.advance(30 * DAY_MS + 1);

    await cloud.maintain();

    expect(await rowsIn('accounts')).toEqual([]);
    expect(await rowsIn('identities')).toEqual([]);
    expect(await rowsIn('phones')).toEqual([]);
  });

  it('renews instead of deleting an account that has subscribed again', async () => {
    const { cloud } = await lapsed();
    cloud.advance(31 * DAY_MS);
    cloud.iron.subscribe('lineage-ana');

    await cloud.maintain();

    expect(await onlyAccount()).toMatchObject({ lapsed_at: null });
  });

  it('goes on with the other accounts when one cannot be handled', async () => {
    const cloud = newCloud();
    await cloud.linkPhone('ana');
    await cloud.linkPhone('ben');
    cloud.iron.lapse('lineage-ana');
    cloud.iron.lapse('lineage-ben');
    cloud.advance(31 * DAY_MS);
    await cloud.maintain();
    cloud.advance(31 * DAY_MS);
    const [first] = await rowsIn('accounts');
    const { checkLineage } = cloud.iron;
    cloud.iron.checkLineage = async (lineage) => {
      if (lineage === first?.iron_lineage) {
        throw new TypeError('broke');
      }

      return checkLineage(lineage);
    };

    await cloud.maintain();

    expect((await rowsIn('accounts')).map(({ id }) => id)).toEqual([first?.id]);
    expect(cloud.logs).toContainEqual({
      route: 'maintenance',
      status: 500,
      code: 'TypeError',
      severity: 'high',
    });
  });

  it('deletes nothing while Iron is down', async () => {
    const { cloud } = await lapsed();
    cloud.advance(31 * DAY_MS);
    cloud.iron.isDown = true;

    await cloud.maintain();

    expect(await rowsIn('accounts')).toHaveLength(1);
  });
});
