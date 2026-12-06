import { APP_URL } from '@/tests/helpers/screenshotSession';
import {
  clickTopmost,
  closeOverlay,
  copyPattern,
  escapeRegExp,
  type FlowContext,
  type FlowRunner,
} from '@/tests/layoutAudit/flowKit';

const WEEK_OFF_DAYS = 21;
const DAY_MS = 24 * 60 * 60 * 1000;

export const weeklyReviewFlow: FlowRunner = async (ctx) => {
  const { page } = ctx;
  const wr = (...keys: string[]) => ctx.copy('workoutSession', ['weeklyReview', ...keys]);
  const button = (name: string | RegExp) =>
    page.getByRole('button', typeof name === 'string' ? { name, exact: true } : { name });

  await page.goto(`${APP_URL}/weekly-review`, { timeout: 60000 });
  await ctx.settle();
  const welcome = page.getByTestId('weekly-review-welcome');
  if ((await welcome.count()) > 0) {
    await clickTopmost(button(wr('welcome', 'cta')));
    await welcome.waitFor({ state: 'detached', timeout: 10000 });
    await ctx.settle(600);
  }

  const confirm = page.getByRole('button', {
    name: new RegExp(
      `^(${['progress', 'repeat', 'lighter']
        .map((choice) => escapeRegExp(wr('trainingDecision', choice, 'confirm')))
        .join('|')})$`
    ),
  });
  await tapIfOffered(ctx, confirm, 'weekly-review (training decided)', async () => {
    await ctx.screen('weekly-review (training decided)');
  });

  await tapIfOffered(
    ctx,
    button(wr('switchWeekly')),
    'weekly-review (weekly targets)',
    async () => {
      await ctx.screen('weekly-review (weekly targets)');
    }
  );

  await tapIfOffered(
    ctx,
    button(copyPattern(wr('logWeightOn'))),
    'weekly-review (log weight)',
    async () => {
      await ctx.overlay('weekly-review (log weight)');
      await clickTopmost(button(ctx.copy('common', ['common', 'a11y', 'increase'])));
      await clickTopmost(button(ctx.copy('bodyMetrics', ['bodyMetrics', 'addEntry', 'saveEntry'])));
      await ctx.settle(1500);
    }
  );
  await ctx.screen('weekly-review (recommendation ready)');

  await tapIfOffered(
    ctx,
    button(wr('editShort')),
    'weekly-review (edit recommendation)',
    async () => {
      await ctx.overlay('weekly-review (edit recommendation)');
      await closeOverlay(ctx);
    }
  );

  await tapIfOffered(ctx, button(wr('applyTomorrow')), 'weekly-review (applied)', async () => {
    await ctx.screen('weekly-review (applied)');
  });

  const legacyPattern = copyPattern(`${wr('legacy')} · {{date}}`);
  const stored = page
    .getByRole('button', { name: copyPattern(wr('period')) })
    .filter({ hasNotText: wr('legacy') });
  await tapIfOffered(ctx, stored, 'weekly-review (earlier review)', async () => {
    await ctx.screen('weekly-review (earlier review)');
    await clickTopmost(button(wr('latest')));
    await ctx.settle(800);
  });

  await tapIfOffered(ctx, button(legacyPattern), 'weekly-review (legacy check-in)', async () => {
    await ctx.overlay('weekly-review (legacy check-in)');
    await closeOverlay(ctx);
  });

  await page.clock.setFixedTime(new Date(Date.now() + WEEK_OFF_DAYS * DAY_MS));
  await page.reload({ timeout: 60000 });
  await ctx.settle(1500);
  await ctx.screen('weekly-review (week off)');
};

async function tapIfOffered(
  ctx: FlowContext,
  target: ReturnType<FlowContext['page']['getByRole']>,
  step: string,
  then: () => Promise<void>
): Promise<void> {
  const visible = target.filter({ visible: true });
  if ((await visible.count()) === 0) {
    ctx.skip(step, 'the screen did not offer the button that leads here');
    return;
  }

  await clickTopmost(visible);
  await ctx.settle(1000);
  await then();
}
