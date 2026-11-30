import { test } from '@playwright/test';
import fs from 'fs';
import path from 'path';

import { DEFAULT_THEME_BY_MODE } from '@/theme.registry';

import {
  APP_URL,
  capture,
  installFixtureRoutes,
  navigateTo,
  seedDemoData,
  selectMetricUnits,
  selectTheme,
} from './helpers/screenshotSession';
import { clickTopmost, localeCopy } from './layoutAudit/flowKit';
import { selectAppLanguage } from './layoutAudit/language';
import { bundledLocales } from './layoutAudit/locales';

const DEFAULT_OUTPUT_ROOT = path.join('screenshots', 'google-play', 'phone');
const WORKOUT_NAME = 'Leg Day / Squats';
const SESSION_VIEW: 'guided' | 'inline' = 'inline';
const DIARY_FOOD_NAME = 'Greek Yogurt';
const FOOD_DETAILS_SCROLL_PX = 420;
const DIARY_SCROLL_PX = 430;
const PROGRESS_SCROLL_PX = 650;
const PAST_WORKOUT_SCROLL_PX = 600;

const OFF_PRODUCT_FIXTURE = fs.readFileSync(
  path.join(__dirname, 'fixtures', 'off-product-3017620425035.json'),
  'utf8'
);

for (const locale of bundledLocales()) {
  test.describe(`Google Play phone screenshots (${locale})`, () => {
    test.use({ reducedMotion: 'reduce', locale: 'en-US', actionTimeout: 15000 });
    test.setTimeout(1800000);

    test(`Capture the phone listing screens in ${locale}`, async ({ page }, testInfo) => {
      const outputRoot = (testInfo.project.metadata.outputRoot as string) ?? DEFAULT_OUTPUT_ROOT;
      const outputDir = path.join(outputRoot, locale);
      fs.rmSync(outputDir, { recursive: true, force: true });
      fs.mkdirSync(outputDir, { recursive: true });
      const shot = (name: string, waitTime?: number) =>
        capture(page, path.join(outputDir, `${name}.png`), waitTime);
      const copy = (file: string, keyPath: string[]) => localeCopy(locale, file, keyPath, '');

      await installFixtureRoutes(page);
      await page.route('https://world.openfoodfacts.org/api/v3/product/3017620425035*', (route) =>
        route.fulfill({ contentType: 'application/json', body: OFF_PRODUCT_FIXTURE })
      );
      await seedDemoData(page);
      await selectTheme(page, DEFAULT_THEME_BY_MODE.dark);
      if (locale !== 'en-US') {
        await selectMetricUnits(page);
        await selectAppLanguage(page, locale);
      }

      const scrollMain = async (px: number) => {
        await page.evaluate((delta) => {
          const scrollers = [...document.querySelectorAll<HTMLElement>('*')].filter(
            (node) => node.scrollHeight > node.clientHeight + 50 && node.clientHeight > 300
          );
          scrollers.sort((a, b) => b.scrollHeight - a.scrollHeight);
          scrollers[0]?.scrollBy(0, delta);
        }, px);
      };

      const scrollTopmost = async (px: number) => {
        await page.evaluate((delta) => {
          let node = document.elementFromPoint(
            window.innerWidth / 2,
            window.innerHeight / 2
          ) as HTMLElement | null;
          while (node && node.scrollHeight <= node.clientHeight + 20) {
            node = node.parentElement;
          }

          node?.scrollBy(0, delta);
        }, px);
      };

      await navigateTo(page, APP_URL);
      await shot('01-home');

      await navigateTo(page, `${APP_URL}/nutrition/food`);
      await page.getByText(DIARY_FOOD_NAME, { exact: true }).first().waitFor({ timeout: 30000 });
      await clickTopmost(page.getByTestId('food-item-menu'));
      await clickTopmost(
        page.getByText(copy('food', ['food', 'actions', 'duplicate']), { exact: true })
      );
      await page
        .getByText(copy('food', ['food', 'foodDetails', 'showMoreNutrition']), { exact: true })
        .first()
        .waitFor();
      await page.waitForTimeout(1500);
      await scrollTopmost(FOOD_DETAILS_SCROLL_PX);
      await shot('03-food-details', 1500);

      await navigateTo(page, `${APP_URL}/nutrition/food`);
      await scrollMain(DIARY_SCROLL_PX);
      await shot('04-food', 1500);

      await navigateTo(page, `${APP_URL}/progress`);
      await scrollMain(PROGRESS_SCROLL_PX);
      await shot('05-progress', 2000);

      await navigateTo(page, `${APP_URL}/workout/workouts`);
      await clickTopmost(
        page.getByRole('button', { name: copy('workouts', ['workouts', 'title']) })
      );
      await clickTopmost(
        page.getByText(copy('workouts', ['workouts', 'history', 'title']), { exact: true })
      );
      await page
        .getByText(copy('pastWorkoutHistory', ['pastWorkoutHistory', 'title']), { exact: true })
        .first()
        .waitFor();
      await page.waitForTimeout(1500);
      await clickTopmost(page.getByText(WORKOUT_NAME, { exact: true }));
      await page.waitForTimeout(2500);
      await scrollMain(PAST_WORKOUT_SCROLL_PX);
      await shot('06-past-workout', 1500);

      await navigateTo(page, `${APP_URL}/weekly-review`);
      const welcome = page.locator('[data-testid="weekly-review-welcome"]');
      if ((await welcome.count()) > 0) {
        await page
          .getByRole('button', {
            name: copy('workoutSession', ['weeklyReview', 'welcome', 'cta']),
            exact: true,
          })
          .last()
          .click();
        await welcome.waitFor({ state: 'detached', timeout: 10000 });
      }

      await shot('07-weekly-review', 2000);

      await navigateTo(page, `${APP_URL}/nutrition/food`);
      await clickTopmost(page.getByTestId('daily-summary-menu'));
      await clickTopmost(
        page.getByText(copy('settings', ['settings', 'advancedSettings', 'manageGoalsData']), {
          exact: true,
        })
      );
      await page
        .getByText(copy('goalsManagement', ['goalsManagement', 'title']), { exact: true })
        .first()
        .waitFor();
      await shot('08-goals', 2000);

      await navigateTo(page, `${APP_URL}/workout/workouts`);
      const card = page
        .getByTestId('workout-card-preview')
        .filter({ hasText: WORKOUT_NAME })
        .locator('xpath=..');
      await clickTopmost(
        card.getByRole('button', { name: copy('startWorkout', ['startWorkout', 'start']) })
      );
      await page.waitForURL(/workout-session/, { timeout: 30000 });
      await clickTopmost(
        page.getByText(copy('workoutSession', ['trainingFlow', SESSION_VIEW]), { exact: true })
      );
      await shot('02-workout', 1500);
    });
  });
}
