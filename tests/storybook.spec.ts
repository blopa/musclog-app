import { expect, test } from '@playwright/test';

test('desktop catalogue controls update the real device frame and preserve preview settings', async ({
  page,
}, testInfo) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('./');
  const button = page.getByRole('button', { name: 'Save changes', exact: true });
  await expect(button).toBeVisible({ timeout: 60_000 });
  await expect(button.getByText('Save changes')).toHaveCSS(
    'font-family',
    /Rubik_800ExtraBold_Italic/
  );

  // The actual Storybook addon renders HTML select controls on web, and
  // boolean controls expose their arg name as the Switch testID.
  const theme = page.locator('select').filter({
    has: page.locator('option[value="kinetic-retro"]'),
  });
  const device = page.locator('select').filter({
    has: page.locator('option[value="iphone"]'),
  });
  await expect(theme).toHaveValue('kinetic-scope');
  await expect(device).toHaveValue('fit');
  await expect(page.getByTestId('Rotate')).toHaveCount(0);
  await theme.selectOption('kinetic-retro');
  await page.getByTestId('Plated').click();
  await page.screenshot({ path: testInfo.outputPath('button-flat.png') });

  // Exercise the real preview args bridge rather than sizing a mocked canvas.
  await device.selectOption('iphone');
  const iframe = page.locator('iframe[title="Story preview on the selected device"]');
  const frame = page.frameLocator('iframe[title="Story preview on the selected device"]');
  const framedButton = frame.getByRole('button', { name: 'Save changes', exact: true });
  await expect(framedButton).toBeVisible({ timeout: 60_000 });
  await expect(framedButton).toHaveCSS('background-color', 'rgb(153, 232, 133)');
  await expect(framedButton.getByText('Save changes')).not.toHaveCSS(
    'font-family',
    /Rubik_800ExtraBold_Italic/
  );

  const frameDimensions = () =>
    iframe.evaluate((element: HTMLIFrameElement) => ({
      width: element.contentWindow?.innerWidth,
      height: element.contentWindow?.innerHeight,
    }));
  await expect.poll(frameDimensions).toEqual({ width: 390, height: 844 });
  const frameBox = await iframe.boundingBox();
  const panelBox = await page.getByText('Controls', { exact: true }).boundingBox();
  if (!frameBox || !panelBox) {
    throw new Error('Expected the desktop device frame and Controls panel');
  }
  expect(panelBox.x).toBeGreaterThan(frameBox.x + frameBox.width);
  await page.screenshot({ path: testInfo.outputPath('device-controls.png') });

  const pattern = frame.locator('pattern[id^="memphis-grain-"]');
  await expect(pattern).toHaveCount(1);
  const background = page.getByTestId('Background');
  await background.click();
  await expect(background.getByRole('switch')).not.toBeChecked();
  await expect(pattern).toHaveCount(0);
  await page.getByLabel('Close addons panel', { exact: true }).click();
  await expect(page.getByLabel('Open addons panel', { exact: true })).toBeVisible();
  await page.getByLabel('Open addons panel', { exact: true }).click();
  await expect(theme).toHaveValue('kinetic-retro');

  const rotate = page.getByTestId('Rotate');
  await rotate.click();
  await expect(rotate.getByRole('switch')).toBeChecked();
  await expect.poll(frameDimensions).toEqual({ width: 844, height: 390 });
  await rotate.click();
  await expect(rotate.getByRole('switch')).not.toBeChecked();
  await expect.poll(frameDimensions).toEqual({ width: 390, height: 844 });

  // Component-specific args and Actions cross the same frame boundary.
  await page.locator('input[value="Save changes"]').fill('Save a sample');
  const renamedButton = frame.getByRole('button', { name: 'Save a sample', exact: true });
  await expect(renamedButton).toBeVisible();
  const disabled = page.getByTestId('disabled');
  await disabled.click();
  await expect(disabled.getByRole('switch')).toBeChecked();
  await expect(renamedButton).toBeDisabled();
  await disabled.click();
  await expect(disabled.getByRole('switch')).not.toBeChecked();
  await expect(renamedButton).toBeEnabled();
  await renamedButton.click();
  await page.getByText('Actions', { exact: true }).click();
  await expect(page.getByText('onPress', { exact: true })).toBeVisible();

  await page.goto('./?STORYBOOK_STORY_ID=nutrition-review-and-logging--ingredient-review');
  await expect(frame.getByText('Crispy fried chicken breast', { exact: true })).toBeVisible({
    timeout: 60_000,
  });
  await expect(theme).toHaveValue('kinetic-retro');
  await expect(device).toHaveValue('iphone');
  await expect(page.getByTestId('Background').getByRole('switch')).not.toBeChecked();
  await expect(pattern).toHaveCount(0);
  await expect.poll(frameDimensions).toEqual({ width: 390, height: 844 });
  expect(pageErrors).toEqual([]);
});

test('mobile-width catalogue renders ingredients and live nutrition controls', async ({
  page,
}, testInfo) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  // React Native Storybook supports URL-based story selection. Use the actual
  // exported catalogue (not a separate mock HTML page) in one mobile-width tab.
  await page.goto('./?STORYBOOK_STORY_ID=nutrition-review-and-logging--ingredient-review');
  await expect(page.getByText('Crispy fried chicken breast', { exact: true })).toBeVisible({
    timeout: 60_000,
  });
  await expect(
    page.getByText('Extra long ingredient name with roasted garlic and basil mayonnaise', {
      exact: true,
    })
  ).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('ingredients-plated.png') });

  await page.goto('./?STORYBOOK_STORY_ID=nutrition-review-and-logging--portion-selector');
  const portion = page.getByTestId('portion-story');
  await expect(portion.getByText('150 g', { exact: true })).toBeVisible();
  await page.getByLabel('Increase value', { exact: true }).click();
  await expect(portion.getByText('160 g', { exact: true })).toBeVisible();
  await page.getByRole('radio', { name: 'By oz' }).click();
  await expect(portion.getByText('5.64 oz', { exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('portion-selector.png') });
  expect(pageErrors).toEqual([]);
});

test('expanded catalogue renders connected modals and real website interactions', async ({
  page,
}, testInfo) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  const open = async (id: string) => {
    await page.goto('./?musclogFrame=1&STORYBOOK_STORY_ID=' + id);
    await expect(page.getByTestId('storybook-canvas')).toBeVisible({ timeout: 60_000 });
  };

  await open('modals-food-and-meal-editing--add-food-item-to-meal-modal');
  await page.getByRole('button', { name: 'Open add meal ingredients' }).click();
  await expect(page.getByText('Cooked rice', { exact: true })).toBeVisible();
  await expect(page.getByText('Chicken breast', { exact: true })).toBeVisible();

  await open('modals-nutrition-and-meals--increase-portion');
  await page.getByRole('button', { name: 'Open increase logged portion' }).click();
  await expect(page.getByText('Increase portion', { exact: true })).toBeVisible();
  await expect(page.getByText('New total', { exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('increase-portion.png') });

  await open('website-public-site--analytics-consent-banner');
  const consent = page.getByRole('dialog', { name: 'Cookie consent' });
  await expect(consent).toBeVisible();
  await consent.getByRole('button', { name: 'Reject', exact: true }).click();
  await expect(consent).toHaveCount(0);
  await page.getByRole('button', { name: 'Reset consent' }).click();
  await expect(consent).toBeVisible();

  await open('website-blog--blog-mermaid-flow');
  await expect(page.locator('#storybook-blog-mermaid svg')).toBeVisible({ timeout: 30_000 });
  await page.screenshot({ path: testInfo.outputPath('website-mermaid.png') });
  expect(pageErrors).toEqual([]);
});

test('expanded app and website stories expose the shared preview controls', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  for (const id of [
    'cards-live-previews--calories-burned',
    'modals-food-and-meal-editing--add-food-item-to-meal-modal',
    'website-public-site--header-example',
  ]) {
    await page.goto('./?STORYBOOK_STORY_ID=' + id);
    await expect(page.getByTestId('storybook-canvas')).toBeVisible({ timeout: 60_000 });
    const theme = page.locator('select').filter({
      has: page.locator('option[value="kinetic-retro"]'),
    });
    await expect(theme).toBeVisible();
    await expect(page.getByTestId('Plated')).toBeVisible();
    await expect(page.getByTestId('Background')).toBeVisible();
  }
});

test('website public assets resolve from the catalogue base path', async ({ page, baseURL }) => {
  const localErrors: string[] = [];
  const localOrigin = new URL(baseURL!).origin;
  page.on('response', (response) => {
    if (new URL(response.url()).origin === localOrigin && response.status() >= 400) {
      localErrors.push(response.url());
    }
  });

  await page.goto(
    './?musclogFrame=1&STORYBOOK_STORY_ID=website-public-site--website-loggy-lifting'
  );
  const loggy = page.locator('.website-loggy-lifting');
  await expect(loggy).toBeVisible({ timeout: 60_000 });
  const image = await loggy.evaluate((element) => getComputedStyle(element).backgroundImage);
  const imageUrl = image.match(/^url\(["']?(.*?)["']?\)$/)?.[1];
  expect(imageUrl).toBeTruthy();
  const expectedPrefix = new URL('images/loggy/', baseURL).pathname;
  expect(new URL(imageUrl!, baseURL).pathname.startsWith(expectedPrefix)).toBe(true);
  expect((await page.request.get(imageUrl!)).ok()).toBe(true);
  expect(
    (await page.request.get(new URL('fonts/rubik/Rubik-ExtraBoldItalic.ttf', baseURL).href)).ok()
  ).toBe(true);
  const safety = await page.evaluate(async () => {
    const stylesheet = document.querySelector<HTMLLinkElement>(
      'link[rel="stylesheet"][href*="/_expo/"]'
    );
    if (!stylesheet) {
      throw new Error('Missing Expo stylesheet');
    }
    const assetAllowed = (await fetch(stylesheet.href)).ok;
    const endpointBlocked = await fetch(new URL('not-an-asset', window.location.href)).then(
      () => false,
      () => true
    );
    return { assetAllowed, endpointBlocked };
  });
  expect(safety).toEqual({ assetAllowed: true, endpointBlocked: true });
  expect(localErrors).toEqual([]);
});
