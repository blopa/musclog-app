import { expect, test } from '@playwright/test';

const base =
  process.env.MUSCLOG_TEST_BASE_URL ?? `http://localhost:${process.env.MUSCLOG_TEST_PORT ?? 8081}`;

test('both external imports open the shared draft ingredient editor', async ({
  page,
}, testInfo) => {
  test.setTimeout(180000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${base}/app/onboarding/landing?demoModeEnabled=true`);
  await page.waitForURL(/\/app\/?$/, { timeout: 120000 });
  await page.waitForTimeout(1000); // Let demo database persist before navigating.
  const open = async (kind: string, payload: unknown) =>
    page.goto(`${base}/app/open#${kind}=${encodeURIComponent(JSON.stringify(payload))}`);
  const screenshot = async (name: string) => {
    await page.screenshot({
      path: testInfo.outputPath(`ingredient-${name}.png`),
      animations: 'disabled',
    });
  };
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
  await open('food', food);
  const chicken = page.getByTestId('external-log-change-1');
  await expect(chicken).toBeVisible({ timeout: 30000 });
  await chicken.scrollIntoViewIfNeeded();
  await screenshot('01-log-review');
  await chicken.click();
  await expect(page.getByText('Ingredient details', { exact: true })).toBeVisible();
  await expect(page.getByText("Calories don't match the macros", { exact: true })).toBeVisible();
  await screenshot('02-details-warning');
  await page.getByRole('button', { name: /Update to/ }).click();
  await expect(page.getByText("Calories don't match the macros", { exact: true })).toBeHidden();
  await page.getByRole('button', { name: 'Increase', exact: true }).click();
  await page.getByRole('button', { name: 'Edit food info', exact: true }).click();
  await screenshot('03-edit');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('button', { name: 'Replace ingredient', exact: true }).click();
  await expect(page.getByPlaceholder('Search for food')).toBeVisible();
  await page.getByPlaceholder('Search for food').fill('Chicken Breast');
  const picked = page.getByText('Chicken Breast', { exact: true }).first();
  await expect(picked).toBeVisible({ timeout: 30000 });
  await screenshot('04-replacement-search');
  await picked.click();
  await expect(page.getByRole('button', { name: 'Apply changes', exact: true })).toBeEnabled();
  await screenshot('05-replaced-details');
  await page.getByRole('button', { name: 'Apply changes', exact: true }).click();
  await expect(chicken).toContainText('Chicken Breast');
  await expect(chicken).not.toContainText('100 kcal');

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
  await open('meal-plan', plan);
  const ingredient = page.getByTestId('external-plan-change-chicken-0');
  await expect(ingredient).toBeVisible({ timeout: 30000 });
  await ingredient.scrollIntoViewIfNeeded();
  await screenshot('06-plan-review');
  await ingredient.click();
  await expect(page.getByText('Ingredient details', { exact: true })).toBeVisible();
  await expect(page.getByText("Calories don't match the macros", { exact: true })).toBeVisible();
  await screenshot('07-plan-details');
  await page.getByRole('button', { name: /Update to/ }).click();
  await page.getByRole('button', { name: 'Apply changes', exact: true }).click();
  await expect(ingredient).toContainText('320 kcal');
});
