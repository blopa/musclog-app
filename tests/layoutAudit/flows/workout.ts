import { APP_URL } from '@/tests/helpers/screenshotSession';
import {
  clickTopmost,
  closeOverlay,
  type FlowContext,
  type FlowRunner,
} from '@/tests/layoutAudit/flowKit';

export const SUPERSET_TEMPLATE = 'Grouped Test Workout';

export const workoutFlow: FlowRunner = async (ctx) => {
  const { page } = ctx;
  const tf = (key: string) => ctx.copy('workoutSession', ['trainingFlow', key]);

  await page.goto(`${APP_URL}/workout/workouts`, { timeout: 60000 });
  await ctx.settle();
  const card = page
    .getByTestId('workout-card-preview')
    .filter({ hasText: SUPERSET_TEMPLATE })
    .locator('xpath=..');
  await clickTopmost(
    card.getByRole('button', { name: ctx.copy('startWorkout', ['startWorkout', 'start']) })
  );
  await page.waitForURL(/workout-session/, { timeout: 30000 });
  await ctx.settle(2000);

  await clickTopmost(page.getByText(tf('guided'), { exact: true }));
  await ctx.settle(800);
  await ctx.screen('workout-session (guided)');

  await clickTopmost(page.getByText(tf('inline'), { exact: true }));
  await ctx.settle(800);
  await ctx.screen('workout-session (inline)');

  await clickTopmost(
    page.getByRole('button', {
      name: ctx.copy('workoutSession', ['trainingFlow', 'actions', 'warmup']),
      exact: true,
    })
  );
  await ctx.settle(800);
  const completeIds = await page
    .locator('[data-testid^="set-"][data-testid$="-complete"]')
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-testid') ?? ''));
  if (completeIds.length < 6) {
    throw new Error(`expected warm-ups plus four working sets, found ${completeIds.length} sets`);
  }

  await clickTopmost(page.getByTestId(completeIds[0]));
  await ctx.settle(800);
  const skip = page.getByTestId(completeIds[1].replace(/-complete$/, '-skip'));
  await clickTopmost((await skip.count()) > 0 ? skip : page.locator('[data-testid$="-skip"]'));
  await ctx.settle(800);
  await clickTopmost(page.getByTestId(completeIds[completeIds.length - 4]));
  await page.waitForTimeout(800);
  await clickTopmost(page.getByTestId(completeIds[completeIds.length - 3]));
  await ctx.settle(800);
  await ctx.screen('workout-session (set states)');

  await restTimerSteps(ctx, tf);
  await sessionSheets(ctx, tf);

  await clickTopmost(page.getByRole('button', { name: tf('finish'), exact: true }));
  await ctx.settle(800);
  await ctx.overlay('workout-session (end workout)');
  await clickTopmost(
    page.getByRole('button', { name: ctx.copy('endWorkout', ['endWorkout', 'finishAndSave']) })
  );
  await page.waitForURL(/workout-summary/, { timeout: 30000 });
  await ctx.settle(2500);
  await ctx.screen('workout-summary');

  await clickTopmost(
    page.getByRole('button', { name: ctx.copy('sessionFeedback', ['sessionFeedback', 'title']) })
  );
  await ctx.settle(800);
  await ctx.overlay('workout-summary (session feedback)');
};

async function restTimerSteps(ctx: FlowContext, tf: (key: string) => string): Promise<void> {
  const { page } = ctx;
  const bar = page.getByTestId('session-rest-timer');
  const label = async () => (await bar.innerText()).replace(/\s+/g, ' ');
  if (!(await label()).includes(tf('skipRest'))) {
    throw new Error(`no rest was running after the sets were completed (bar: ${await label()})`);
  }

  await clickTopmost(bar.getByRole('button').first());
  await page.waitForTimeout(600);
  await ctx.screen('workout-session (rest panel)');

  const getReady = tf('getReady');
  const remaining = async () => {
    const match = /(\d+):(\d{2})/.exec(await label());
    return match ? Number(match[1]) * 60 + Number(match[2]) : 0;
  };

  for (let press = 0; press < 12 && (await remaining()) > 20; press++) {
    await clickTopmost(bar.getByRole('button', { name: tf('minus15'), exact: true }));
    await page.waitForTimeout(300);
  }

  await page
    .waitForFunction(
      ({ testId, text }) =>
        document.querySelector(`[data-testid="${testId}"]`)?.textContent?.includes(text) ?? false,
      { testId: 'session-rest-timer', text: getReady },
      { timeout: 25000 }
    )
    .catch(() => undefined);

  if ((await label()).includes(getReady)) {
    await ctx.screen('workout-session (get ready)');
  } else {
    ctx.skip('workout-session (get ready)', `the rest never showed "${getReady}"`);
  }

  await page
    .waitForFunction(
      ({ testId, ready }) =>
        document.querySelector(`[data-testid="${testId}"]`)?.textContent?.includes(ready) ?? false,
      { testId: 'session-rest-timer', ready: tf('restReady') },
      { timeout: 30000 }
    )
    .catch(() => undefined);
  await ctx.screen('workout-session (rest over)');
}

async function sessionSheets(ctx: FlowContext, tf: (key: string) => string): Promise<void> {
  const { page } = ctx;
  const sheets: [step: string, open: () => Promise<void>][] = [
    [
      'workout-session (set details)',
      () => clickTopmost(page.getByRole('button', { name: new RegExp(tf('details')) })),
    ],
    ['workout-session (why)', () => clickTopmost(page.getByTestId('guidance-why'))],
    [
      'workout-session (notes)',
      () =>
        clickTopmost(
          page.getByRole('button', {
            name: ctx.copy('workoutSession', ['trainingFlow', 'actions', 'notes']),
            exact: true,
          })
        ),
    ],
    [
      'workout-session (workout options)',
      async () => {
        await page.evaluate(() => window.scrollTo(0, 0));
        await page
          .getByRole('button', {
            name: ctx.copy('workoutSession', ['trainingFlow', 'actions', 'more']),
            exact: true,
          })
          .first()
          .click();
      },
    ],
  ];

  for (const [step, open] of sheets) {
    await open();
    await ctx.settle(800);
    await ctx.overlay(step);
    await closeOverlay(ctx);
  }
}
