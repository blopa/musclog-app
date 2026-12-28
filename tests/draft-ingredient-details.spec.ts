import { expect, test, type Page, type TestInfo } from '@playwright/test';

const base =
  process.env.MUSCLOG_TEST_BASE_URL ?? `http://localhost:${process.env.MUSCLOG_TEST_PORT ?? 8081}`;

// Keep the catalogue query deterministic; local/demo foods are real database records.
// Public provider outages must not prevent a local replacement from being tested.
test.beforeEach(async ({ page }) => {
  await page.route(
    /^https:\/\/(?:[^/]*openfoodfacts\.(?:org|net)|api\.musclog\.app|api\.nal\.usda\.gov)\//i,
    (route) =>
      route.fulfill({ status: 503, body: '', headers: { 'access-control-allow-origin': '*' } })
  );
  page.setDefaultTimeout(20000);
  await page.goto(`${base}/app/onboarding/landing?demoModeEnabled=true`);
  await page.waitForURL(/\/app\/?$/, { timeout: 120000 });
  await page.waitForTimeout(1000);
});

function open(page: Page, kind: string, payload: unknown) {
  return page.goto(`${base}/app/open#${kind}=${encodeURIComponent(JSON.stringify(payload))}`);
}

async function screenshot(page: Page, testInfo: TestInfo, name: string) {
  await page.screenshot({
    path: testInfo.outputPath(`ingredient-${name}.png`),
    animations: 'disabled',
  });
}

test('external food log reviews and replaces a draft ingredient', async ({ page }, testInfo) => {
  const food = {
    schema: 'musclog-food-log',
    version: 1,
    mealName: 'QA chicken burger',
    foods: [
      { name: 'Burger bun', grams: 85, calories: 245, protein: 7, carbs: 44, fat: 4, fiber: 2 },
      {
        name: 'Crispy fried chicken breast',
        grams: 150,
        calories: 100,
        protein: 30,
        carbs: 17,
        fat: 21,
        fiber: 1,
      },
      { name: 'Lettuce', grams: 15, calories: 2, protein: 0.2, carbs: 0.2, fat: 0, fiber: 0.2 },
      { name: 'Tomato', grams: 30, calories: 5, protein: 0.2, carbs: 0.8, fat: 0, fiber: 0.3 },
      {
        name: 'Grilled onions',
        grams: 25,
        calories: 20,
        protein: 0.2,
        carbs: 3,
        fat: 0.7,
        fiber: 0.4,
      },
      { name: 'Basil mayonnaise', grams: 25, calories: 170, protein: 0.1, carbs: 0.8, fat: 18.5 },
      {
        name: 'French fries',
        grams: 150,
        calories: 465,
        protein: 5,
        carbs: 60,
        fat: 22,
        fiber: 5,
      },
    ],
  };
  // Use the ordinary settings UI to enable both units on the synthetic demo profile.
  await page.goto(`${base}/app/settings`);
  await page.getByText('Tracking preferences', { exact: true }).click();
  const units = page.getByRole('switch', { name: 'Show grams and ounces' });
  await expect(units).toBeVisible();
  if (!(await units.isChecked()))
    await page.getByText('Show grams and ounces', { exact: true }).click();
  await expect(units).toBeChecked();
  await page.waitForTimeout(1000);
  await open(page, 'food', food);
  const chicken = page.getByTestId('meal-review-edit-1');
  await expect(chicken).toBeVisible({ timeout: 30000 });
  const carousel = page.getByTestId('food-info-macro-carousel');
  await expect(carousel).toBeVisible();
  await carousel.scrollIntoViewIfNeeded();
  await screenshot(page, testInfo, '00-summary-card');
  await page.getByTestId('meal-review-edit-5').scrollIntoViewIfNeeded();
  await screenshot(page, testInfo, '01-log-review');
  await chicken.scrollIntoViewIfNeeded();
  await chicken.click();
  const details = page.getByRole('dialog').filter({
    has: page.getByText('Ingredient details', { exact: true }),
  });
  await expect(details).toBeVisible();
  await expect(details.getByText("Calories don't match the macros", { exact: true })).toBeVisible();
  await screenshot(page, testInfo, '02-details-warning');
  await details.getByRole('button', { name: /Update to/ }).click();
  await expect(details.getByText("Calories don't match the macros", { exact: true })).toBeHidden();
  await details.getByRole('button', { name: 'Increase value', exact: true }).click();
  await details.getByRole('button', { name: 'Edit', exact: true }).click();
  await screenshot(page, testInfo, '03-edit');
  await page.getByText('Micronutrients', { exact: true }).click();
  const sugar = page
    .getByText('Sugar (g)', { exact: true })
    .locator('xpath=ancestor::*[.//input][1]')
    .locator('input');
  await sugar.fill('2.5');
  await sugar.scrollIntoViewIfNeeded();
  await screenshot(page, testInfo, '03b-micronutrients');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await details.getByRole('button', { name: 'Replace food', exact: true }).click();
  await expect(page.getByPlaceholder('Search for food')).toBeVisible();
  await page.getByPlaceholder('Search for food').fill('Chicken Breast');
  await expect(page.getByText(/^All results \([1-9]\d*\)$/)).toBeVisible({ timeout: 30000 });
  const picked = page.getByText('Chicken Breast', { exact: true }).first();
  const row = picked.locator('xpath=ancestor::*[.//*[@aria-label="Add"]][1]');
  const add = row.getByRole('button', { name: 'Add', exact: true }).first();
  await expect(add).toBeVisible({ timeout: 30000 });
  await screenshot(page, testInfo, '04-replacement-search');
  await add.click({ timeout: 15000 });
  await expect(details.getByRole('button', { name: 'Apply changes', exact: true })).toBeEnabled();
  await screenshot(page, testInfo, '05-replaced-details');
  const byOz = details.getByText('By oz', { exact: true });
  await expect(byOz).toBeVisible();
  await byOz.click();
  await screenshot(page, testInfo, '05b-portion-oz');
  await details.getByRole('button', { name: 'Apply changes', exact: true }).click();
  await expect(chicken).toContainText('Chicken Breast');
  await expect(chicken).not.toContainText('100 kcal');

  // Capture the second carousel page last, so a web-only scroll issue never
  // prevents the primary ingredient journey and its screenshots.
  await carousel.scrollIntoViewIfNeeded();
  await carousel.hover();
  await page.mouse.wheel(650, 0);
  const chartLegend = carousel.getByText(/^Protein \(/);
  await chartLegend.scrollIntoViewIfNeeded();
  await expect(chartLegend).toBeInViewport({ ratio: 0.5 });
  await screenshot(page, testInfo, '00b-summary-chart');
});

test('external meal plan reviews and corrects a draft ingredient', async ({ page }, testInfo) => {
  const plan = {
    schema: 'musclog-meal-plan',
    version: 1,
    name: 'QA chicken meals',
    recipes: [
      {
        id: 'chicken',
        name: 'Chicken bowl',
        servings: 2,
        ingredients: [
          {
            name: 'Chicken breast',
            grams: 200,
            source: 'ai',
            externalId: null,
            nutritionPer100g: { calories: 80, protein: 31, carbs: 0, fat: 4, fiber: 0 },
          },
          {
            name: 'Rice',
            grams: 150,
            source: 'ai',
            externalId: null,
            nutritionPer100g: { calories: 130, protein: 2.7, carbs: 28, fat: 0.3, fiber: 0.4 },
          },
        ],
      },
    ],
    meals: [{ day: 1, mealType: 'lunch', recipeId: 'chicken', servings: 1 }],
  };
  await open(page, 'meal-plan', plan);
  const ingredient = page.getByTestId('external-plan-change-chicken-0');
  await expect(ingredient).toBeVisible({ timeout: 30000 });
  await ingredient.scrollIntoViewIfNeeded();
  await screenshot(page, testInfo, '06-plan-review');
  await ingredient.click();
  await expect(page.getByText('Ingredient details', { exact: true })).toBeVisible();
  await expect(page.getByText("Calories don't match the macros", { exact: true })).toBeVisible();
  await screenshot(page, testInfo, '07-plan-details');
  await page.getByRole('button', { name: /Update to/ }).click();
  await page.getByRole('button', { name: 'Edit', exact: true }).last().click();
  await expect(page.getByText('Micronutrients', { exact: true })).toBeVisible();
  await screenshot(page, testInfo, '08-plan-edit');
  await page.getByText('Micronutrients', { exact: true }).click();
  const sugar = page
    .getByText('Sugar (g)', { exact: true })
    .locator('xpath=ancestor::*[.//input][1]')
    .locator('input');
  await sugar.fill('1.5');
  await sugar.scrollIntoViewIfNeeded();
  await screenshot(page, testInfo, '09-plan-micronutrients');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('button', { name: 'Apply changes', exact: true }).click();
  await expect(ingredient).toContainText('320 kcal');
});
