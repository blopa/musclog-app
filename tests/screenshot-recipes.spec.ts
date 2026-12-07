import { type Page, test } from '@playwright/test';
import path from 'path';

import {
  RECIPE_SCREENSHOT_FOODS,
  RECIPE_SCREENSHOT_MEAL_NAMES,
} from '../database/seeders/recipeScreenshotData';
import foodCopy from '../lang/locales/en-us/food.json';
import {
  APP_URL,
  appStoreScreenshotDir,
  capture,
  navigateTo,
  resolveScreenshotTheme,
  seedDemoData,
  selectTheme,
} from './helpers/screenshotSession';

const SCREENSHOT_THEME = resolveScreenshotTheme();
const FOOD = foodCopy.food;
const MY_MEALS_BUTTON = 'Open My Meals Modal';
const ONION_DENSITY_REFERENCE = 'onion_chopped';
const INGREDIENTS_HEADING = new RegExp(
  `^${FOOD.createMeal.ingredients.replace(/[()]/g, '\\$&').replace('{{count}}', '\\d+')}$`
);

async function applyAmount(page: Page) {
  await page.getByText(FOOD.createMeal.amountSheet.apply, { exact: true }).last().click();
  await page.waitForTimeout(500);
}

async function openIngredient(page: Page, name: string) {
  await page
    .getByLabel(FOOD.createMeal.editAmount.replace('{{name}}', name), { exact: true })
    .click();
  await page.getByTestId('amount-unit-mass').waitFor({ timeout: 30000 });
}

test.describe('Recipe screenshots', () => {
  test.use({ reducedMotion: 'reduce', locale: 'en-US', actionTimeout: 15000 });
  test.setTimeout(600000);

  test('Capture editable amounts, volume units, densities and nested recipes', async ({
    page,
  }, testInfo) => {
    const projectName = testInfo.project.name;
    const screenshotDir = appStoreScreenshotDir(SCREENSHOT_THEME, projectName, 'recipes');
    const shot = (name: string, waitTime?: number) =>
      capture(page, path.join(screenshotDir, `${name}.png`), waitTime);

    await seedDemoData(page, { recipeScreenshotData: true });
    await selectTheme(page, SCREENSHOT_THEME);

    const openMyMealsList = async () => {
      await navigateTo(page, `${APP_URL}/test/modals`);
      const openButton = page.getByText(MY_MEALS_BUTTON).first();
      await openButton.scrollIntoViewIfNeeded();
      await openButton.click();
      const last = page.getByText(RECIPE_SCREENSHOT_MEAL_NAMES.chili, { exact: true }).first();
      await last.waitFor({ timeout: 60000 });
      await last.scrollIntoViewIfNeeded();
    };
    const editMeal = async (mealName: string) => {
      await page.getByTestId(`meal-menu-${mealName}`).click();
      await page.getByText(FOOD.meals.manageMealData.editMeal, { exact: true }).click();
      await page
        .getByTestId(/^ingredient-row-/)
        .first()
        .waitFor({ timeout: 30000 });
    };
    const showIngredients = async () => {
      await page
        .getByText(INGREDIENTS_HEADING)
        .first()
        .evaluate((element) => element.scrollIntoView({ block: 'start' }));
      await page.waitForTimeout(500);
    };

    await openMyMealsList();
    await shot('01-my-meals', 1500);

    await editMeal(RECIPE_SCREENSHOT_MEAL_NAMES.sauce);
    await showIngredients();
    await shot('02-edit-recipe', 1000);

    await openIngredient(page, RECIPE_SCREENSHOT_FOODS.onion.name);
    await shot('03-edit-amount', 1000);
    await page.getByTestId('amount-unit-cup').click();
    await page.getByTestId('density-input').waitFor({ timeout: 15000 });
    await shot('04-density-question', 1000);
    await page.getByTestId('density-like').click();
    await shot('05-density-like', 1000);
    await page.getByTestId(`density-reference-${ONION_DENSITY_REFERENCE}`).click();
    await shot('06-density-picked', 1000);
    await applyAmount(page);

    await openMyMealsList();
    await editMeal(RECIPE_SCREENSHOT_MEAL_NAMES.lasagna);
    await showIngredients();
    await shot('07-recipe-inside-recipe', 1000);

    await page.getByText(FOOD.createMeal.addFoodItem, { exact: true }).first().click();
    await page.getByRole('radio', { name: FOOD.addFoodItemToMeal.tabMeals }).click();
    await page
      .getByTestId(/^recipe-card-/)
      .first()
      .waitFor({ timeout: 30000 });
    await shot('08-add-recipe-picker', 1000);

    await page.getByRole('radio', { name: FOOD.addFoodItemToMeal.tabFoods }).click();
    await page
      .getByPlaceholder(FOOD.addFoodItemToMeal.searchPlaceholder)
      .fill(RECIPE_SCREENSHOT_FOODS.milk.name);
    const milk = page.getByText(RECIPE_SCREENSHOT_FOODS.milk.name, { exact: true }).first();
    await milk.waitFor({ timeout: 30000 });
    await milk.click();
    await page.getByTestId('amount-unit-cup').waitFor({ timeout: 15000 });
    await page.getByTestId('amount-unit-cup').click();
    await shot('09-add-food-in-cups', 1000);
  });
});
