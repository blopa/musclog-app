import { APP_URL } from '@/tests/helpers/screenshotSession';
import {
  clickTopmost,
  closeOverlay,
  copyPattern,
  escapeRegExp,
  type FlowContext,
  type FlowRunner,
} from '@/tests/layoutAudit/flowKit';
import { CYCLE_REMINDER_KINDS } from '@/utils/cycle/cycleReminders';

export const cycleFlow: FlowRunner = async (ctx) => {
  const { page } = ctx;
  const cy = (...keys: string[]) => ctx.copy('cycle', ['cycle', ...keys]);
  const open = async (step: string, label: string | RegExp, kind: 'screen' | 'overlay') => {
    const target = page
      .getByRole(
        'button',
        typeof label === 'string' ? { name: label, exact: true } : { name: label }
      )
      .filter({ visible: true });
    if ((await target.count()) === 0) {
      ctx.skip(step, 'the cycle screen did not offer the button that leads here');
      return false;
    }

    await clickTopmost(target);
    await ctx.settle(1000);
    await (kind === 'overlay' ? ctx.overlay(step) : ctx.screen(step));
    return true;
  };

  await page.goto(`${APP_URL}/cycle`, { timeout: 60000 });
  await ctx.settle();

  const logged = new RegExp(`, ${escapeRegExp(cy('calendar', 'a11y', 'observation'))}`);
  if (await open('cycle (day log)', logged, 'overlay')) {
    await closeOverlay(ctx);
  }

  for (const [step, key] of [
    ['cycle (prediction details)', ['prediction', 'howCalculated']],
    ['cycle (appointment summary)', ['settings', 'summaryCreate']],
    ['cycle (log past period)', ['actions', 'logPastPeriod']],
  ] as const) {
    if (await open(step, cy(...key), 'overlay')) {
      await closeOverlay(ctx);
    }
  }

  await historyTab(ctx, cy('history', 'tabHistory'), 'cycle (periods)');
  if (
    await open(
      'cycle (edit period)',
      copyPattern(`{{range}}. ${cy('history', 'editHint')}`),
      'overlay'
    )
  ) {
    await closeOverlay(ctx);
  }

  if (await open('cycle (life stage)', cy('settings', 'changeContext'), 'overlay')) {
    await closeOverlay(ctx);
  }

  await historyTab(ctx, cy('comparison', 'tab'), 'cycle (compare)');
  await historyTab(ctx, cy('complete', 'trends'), 'cycle (trends)');

  // Tapping a cycle reminder opens the screen with `?reminder=<kind>`, which explains the reminder
  // ("why did I get this?"). Web never delivers the notification, so the link it carries is used.
  await page.goto(`${APP_URL}/cycle?reminder=${CYCLE_REMINDER_KINDS[0]}`, { timeout: 60000 });
  await ctx.settle(1000);
  await ctx.overlay('cycle (reminder explainer)');
};

async function historyTab(ctx: FlowContext, label: string, step: string): Promise<void> {
  await clickTopmost(ctx.page.getByText(label, { exact: true }));
  await ctx.settle(1000);
  await ctx.screen(step);
}
