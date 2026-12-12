import { expect, test } from '@playwright/test';
import { APP_URL, navigateTo, seedDemoData, selectTheme } from './helpers/screenshotSession';

test('long plated dialogs keep content scrollable and footer accessible', async ({ page }) => {
  await seedDemoData(page);
  await selectTheme(page, 'kinetic-retro');
  for (const [label, body, footer] of [
    ['Open Long Centered Modal', 'Long content.', 'Long footer'],
    ['Open Long Confirmation', 'Long message.', 'Confirm long'],
  ]) {
    await navigateTo(page, `${APP_URL}/test/modals`);
    await page.getByText(label, { exact: true }).click();
    const state = await page.getByText(new RegExp(`^${body}`)).evaluate((element) => {
      let parent = element.parentElement;
      while (parent && !['auto', 'scroll'].includes(getComputedStyle(parent).overflowY))
        parent = parent.parentElement;
      if (!parent) return null;
      parent.scrollTop = parent.scrollHeight;
      return { top: parent.scrollTop, height: parent.clientHeight, content: parent.scrollHeight };
    });
    expect(state, label).not.toBeNull();
    expect(state!.content, label).toBeGreaterThan(state!.height);
    expect(state!.top, label).toBeGreaterThan(0);
    await expect(page.getByText(footer, { exact: true })).toBeInViewport();
  }
});

test('retro cycle log keeps its footer visible and its long form scrollable', async ({ page }) => {
  test.setTimeout(180000);
  await seedDemoData(page);
  await selectTheme(page, 'kinetic-retro');
  await navigateTo(page, `${APP_URL}/test/modals`);
  await page.getByText('Open Cycle Log Modal', { exact: true }).click();
  await page.getByText('More symptoms', { exact: true }).click();

  const scrollState = await page.getByText('Pain', { exact: true }).evaluate((element) => {
    let parent: HTMLElement | null = element.parentElement;
    while (
      parent &&
      getComputedStyle(parent).overflowY !== 'auto' &&
      getComputedStyle(parent).overflowY !== 'scroll'
    ) {
      parent = parent.parentElement;
    }
    if (!parent) return null;
    parent.scrollTop = parent.scrollHeight;
    return { top: parent.scrollTop, height: parent.clientHeight, content: parent.scrollHeight };
  });
  expect(scrollState).not.toBeNull();
  expect(scrollState!.content).toBeGreaterThan(scrollState!.height);
  expect(scrollState!.top).toBeGreaterThan(0);
  await expect(page.getByText('Save day', { exact: true })).toBeInViewport();
});

test('retro sheets and custom modal bodies stay usable on a short screen', async ({ page }) => {
  test.setTimeout(180000);
  await seedDemoData(page);
  await selectTheme(page, 'kinetic-retro');
  await page.setViewportSize({ width: 414, height: 600 });

  const scrollToEnd = async (label: string) => {
    const state = await page
      .getByText(label, { exact: true })
      .first()
      .evaluate((element) => {
        let parent = element.parentElement;
        while (
          parent &&
          !(
            parent.scrollHeight > parent.clientHeight &&
            ['auto', 'scroll'].includes(getComputedStyle(parent).overflowY)
          )
        ) {
          parent = parent.parentElement;
        }
        if (!parent) return null;
        parent.scrollTop = parent.scrollHeight;
        return { top: parent.scrollTop, height: parent.clientHeight, content: parent.scrollHeight };
      });
    expect(state).not.toBeNull();
    expect(state!.content).toBeGreaterThan(state!.height);
    expect(state!.top).toBeGreaterThan(0);
  };

  await navigateTo(page, `${APP_URL}/test/modals`);
  await page.getByText('Open AI Nutrition Context Modal', { exact: true }).click();
  await scrollToEnd('Describe your meal');
  await expect(page.getByText('Apply context', { exact: true })).toBeInViewport();

  await navigateTo(page, `${APP_URL}/test/modals`);
  await page.getByText('Open Past Workout Bottom Menu', { exact: true }).click();
  await expect(page.getByText('Preview workout', { exact: true })).toBeInViewport();
  await expect(page.getByText('Delete', { exact: true }).last()).toBeInViewport();

  await navigateTo(page, `${APP_URL}/test/modals`);
  await page.getByText('Open Create Exercise Modal', { exact: true }).click();
  await scrollToEnd('Muscle target');
});
