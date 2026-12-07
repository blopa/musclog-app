import { APP_URL } from '@/tests/helpers/screenshotSession';
import { clickTopmost, closeOverlay, type FlowRunner } from '@/tests/layoutAudit/flowKit';

const SENSOR = 'WT901BLE68';

export const devicesFlow: FlowRunner = async (ctx) => {
  const { page } = ctx;
  await page.addInitScript(
    (key) => window.localStorage.setItem(key, 'normal'),
    'musclog_sensor_simulation'
  );
  await page.goto(`${APP_URL}/devices`, { timeout: 60000 });
  await ctx.settle();
  await ctx.screen('devices (empty)');

  await clickTopmost(
    page.getByRole('button', { name: ctx.copy('devices', ['devices', 'add']), exact: true })
  );
  await ctx.settle();
  await ctx.screen('devices (prepare)');

  await clickTopmost(page.getByTestId('device-setup-continue'));
  await page
    .getByTestId(`device-setup-connect-${SENSOR}`)
    .waitFor({ state: 'visible', timeout: 30000 });
  await ctx.settle();
  await ctx.screen('devices (found)');

  await clickTopmost(page.getByTestId(`device-setup-connect-${SENSOR}`));
  await page.getByTestId('device-setup-confirm').waitFor({ state: 'visible', timeout: 30000 });
  await ctx.settle();
  await ctx.screen('devices (tilt)');

  const confirm = page.getByTestId('device-setup-confirm');
  await confirm.filter({ visible: true }).first().waitFor({ state: 'visible' });
  await page.waitForFunction(
    () => {
      const node = document.querySelector('[data-testid="device-setup-confirm"]');
      return (
        node instanceof HTMLElement &&
        !node.hasAttribute('disabled') &&
        node.getAttribute('aria-disabled') !== 'true'
      );
    },
    undefined,
    { timeout: 30000 }
  );
  await clickTopmost(confirm);
  await page.getByTestId('device-setup-done').waitFor({ state: 'visible', timeout: 30000 });
  await ctx.settle();
  await ctx.screen('devices (added)');

  await clickTopmost(page.getByTestId('device-setup-done'));
  await ctx.settle();
  await ctx.screen('devices (list)');

  await clickTopmost(page.getByTestId(`device-row-${SENSOR}`));
  await ctx.settle();
  await ctx.screen('devices (detail)');

  await clickTopmost(page.getByTestId('device-connect'));
  await ctx.settle(2500);
  await ctx.screen('devices (detail connected)');

  await clickTopmost(
    page.getByText(ctx.copy('devices', ['devices', 'detail', 'technical']), { exact: true })
  );
  await ctx.settle();
  await ctx.screen('devices (technical)');

  await clickTopmost(page.getByTestId('device-forget'));
  await ctx.settle();
  await ctx.overlay('devices (forget)');
  await closeOverlay(ctx);
};
