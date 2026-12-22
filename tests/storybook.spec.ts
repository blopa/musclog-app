import { expect, test } from '@playwright/test';

test('isolated catalogue renders and switches themes, and nutrition uses live controls', async ({
  page,
}, testInfo) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/');
  await expect(page.getByText('Save changes', { exact: true })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText('kinetic-scope ›', { exact: true })).toBeVisible();
  await page.getByLabel('Next Musclog theme', { exact: true }).click();
  await expect(page.getByText('kinetic-retro ›', { exact: true })).toBeVisible();
  await page.getByLabel('Preview Plated', { exact: true }).click();
  await expect(page.getByText('Save changes', { exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('button-flat.png') });

  // React Native Storybook supports URL-based story selection. Use the actual
  // exported catalogue (not a separate mock HTML page) in one mobile-width tab.
  await page.goto('/?STORYBOOK_STORY_ID=nutrition-review-and-logging--ingredient-review');
  await expect(page.getByText('Crispy fried chicken breast', { exact: true })).toBeVisible();
  await expect(
    page.getByText('Extra long ingredient name with roasted garlic and basil mayonnaise', {
      exact: true,
    })
  ).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('ingredients-plated.png') });

  await page.goto('/?STORYBOOK_STORY_ID=nutrition-review-and-logging--portion-selector');
  const portion = page.getByTestId('portion-story');
  await expect(portion.getByText('150 g', { exact: true })).toBeVisible();
  await page.getByLabel('Increase value', { exact: true }).click();
  await expect(portion.getByText('160 g', { exact: true })).toBeVisible();
  await page.getByRole('radio', { name: 'By oz' }).click();
  await expect(portion.getByText('5.64 oz', { exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('portion-selector.png') });
  expect(pageErrors).toEqual([]);
});
