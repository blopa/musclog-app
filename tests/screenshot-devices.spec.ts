import { type Page, test } from '@playwright/test';
import path from 'path';

import devicesCopy from '../lang/locales/en-us/devices.json';
import startWorkoutCopy from '../lang/locales/en-us/startWorkout.json';
import workoutSessionCopy from '../lang/locales/en-us/workoutSession.json';
import { clickTopmost } from './layoutAudit/flowKit';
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
const DEVICES = devicesCopy.devices;
const SIMULATION_KEY = 'musclog_sensor_simulation';
const SENSOR = 'WT901BLE68';
const WORKOUT_NAME = 'Leg Day / Squats';
const WAIT_MS = 30000;

type Scenario =
  'normal' | 'none' | 'twoSensors' | 'dropAfter' | 'connectFails' | 'bluetoothOff' | 'accessDenied';

async function useScenario(page: Page, scenario: Scenario, route?: string) {
  await page.evaluate(
    ([key, value]) => window.localStorage.setItem(key, value),
    [SIMULATION_KEY, scenario]
  );
  if (route) {
    await navigateTo(page, `${APP_URL}${route}`);
  }
}

async function prepareSession(page: Page) {
  await page.addInitScript((key) => {
    if (!window.localStorage.getItem(key)) {
      window.localStorage.setItem(key, 'normal');
    }
  }, SIMULATION_KEY);
  await seedDemoData(page);
  await selectTheme(page, SCREENSHOT_THEME);
}

async function waitForText(page: Page, text: string | RegExp, timeout = WAIT_MS) {
  await page
    .getByText(text, { exact: typeof text === 'string' })
    .first()
    .waitFor({ timeout });
}

async function waitForEnabled(page: Page, testId: string) {
  await page.getByTestId(testId).first().waitFor({ state: 'visible', timeout: WAIT_MS });
  await page.waitForFunction(
    (id) => {
      const node = document.querySelector(`[data-testid="${id}"]`);
      return (
        node instanceof HTMLElement &&
        !node.hasAttribute('disabled') &&
        node.getAttribute('aria-disabled') !== 'true'
      );
    },
    testId,
    { timeout: WAIT_MS }
  );
}

async function openSetup(page: Page) {
  await navigateTo(page, `${APP_URL}/devices/add`);
  await waitForText(page, DEVICES.setup.prepareTitle);
}

async function addSensor(page: Page, onStep?: (step: string) => Promise<void>) {
  await onStep?.('prepare');
  await clickTopmost(page.getByTestId('device-setup-continue'));
  await page
    .getByTestId(`device-setup-connect-${SENSOR}`)
    .waitFor({ state: 'visible', timeout: WAIT_MS });
  await onStep?.('found');

  await clickTopmost(page.getByTestId(`device-setup-connect-${SENSOR}`));
  await waitForText(page, DEVICES.setup.tiltTitle);
  await onStep?.('tilt');

  await waitForEnabled(page, 'device-setup-confirm');
  await clickTopmost(page.getByTestId('device-setup-confirm'));
  await page.getByTestId('device-setup-done').waitFor({ state: 'visible', timeout: WAIT_MS });
  await onStep?.('added');

  await clickTopmost(page.getByTestId('device-setup-done'));
}

async function startLegDay(page: Page) {
  await navigateTo(page, `${APP_URL}/workout/workouts`);
  const card = page
    .getByTestId('workout-card-preview')
    .filter({ hasText: WORKOUT_NAME })
    .locator('xpath=..');
  await clickTopmost(
    card.getByRole('button', { name: startWorkoutCopy.startWorkout.start, exact: true })
  );
  await page.waitForURL(/workout-session/, { timeout: WAIT_MS });
  await clickTopmost(page.getByText(workoutSessionCopy.trainingFlow.inline, { exact: true }));
  await page.getByTestId('session-sensor-bar').waitFor({ state: 'visible', timeout: WAIT_MS });
}

test.describe('Devices screenshots', () => {
  test.use({ reducedMotion: 'reduce', locale: 'en-US', actionTimeout: 15000 });
  test.setTimeout(600000);

  const shotter = (page: Page, project: string) => {
    const dir = appStoreScreenshotDir(SCREENSHOT_THEME, project, 'devices');
    return (name: string, waitTime?: number) =>
      capture(page, path.join(dir, `${name}.png`), waitTime);
  };

  test('Capture the sensor list, setup, detail and live session', async ({ page }, testInfo) => {
    const shot = shotter(page, testInfo.project.name);
    await prepareSession(page);

    await useScenario(page, 'normal', '/devices');
    await waitForText(page, DEVICES.empty.title);
    await shot('01-devices-empty', 1000);

    await clickTopmost(page.getByRole('button', { name: DEVICES.add, exact: true }));
    await waitForText(page, DEVICES.setup.prepareTitle);

    const setupShots: Record<string, string> = {
      prepare: '02-setup-prepare',
      found: '03-setup-found',
      tilt: '04-setup-tilt',
      added: '05-setup-added',
    };
    await addSensor(page, (step) => shot(setupShots[step], 1000));

    await waitForText(page, DEVICES.yourDevices);
    await page.getByTestId(`device-row-${SENSOR}`).waitFor({ state: 'visible' });
    await shot('06-devices-list', 1000);

    await clickTopmost(page.getByTestId(`device-row-${SENSOR}`));
    await page.getByTestId('device-connect').waitFor({ state: 'visible', timeout: WAIT_MS });
    await waitForText(page, DEVICES.status.notConnected);
    await shot('07-detail-not-connected', 1000);

    await clickTopmost(page.getByTestId('device-connect'));
    await waitForText(page, new RegExp(DEVICES.battery.replace('{{percent}}', '\\d+')));
    await shot('08-detail-ready', 1500);

    await clickTopmost(page.getByText(DEVICES.detail.technical, { exact: true }));
    await waitForText(page, DEVICES.detail.bluetoothId);
    await shot('09-detail-technical', 1000);

    await clickTopmost(page.getByTestId('device-forget'));
    await waitForText(page, DEVICES.detail.forgetConfirm);
    await shot('10-forget-confirmation', 1000);

    await startLegDay(page);
    await waitForEnabled(page, 'session-sensor-record');
    await shot('11-session-ready', 1000);

    await clickTopmost(page.getByTestId('session-sensor-record'));
    await page.getByTestId('session-sensor-stop').waitFor({ state: 'visible', timeout: WAIT_MS });
    await waitForText(page, /^Recording \d+:\d\d$/);
    await shot('12-session-recording', 1000);

    await clickTopmost(
      page.getByRole('button', { name: new RegExp(DEVICES.session.openPanel) }).first()
    );
    await page.getByTestId('session-sensor-toggle').waitFor({ state: 'visible', timeout: WAIT_MS });
    await shot('13-session-panel', 1000);
  });

  test('Capture Bluetooth off', async ({ page }, testInfo) => {
    const shot = shotter(page, testInfo.project.name);
    await prepareSession(page);

    await useScenario(page, 'bluetoothOff');
    await openSetup(page);
    await clickTopmost(page.getByTestId('device-setup-continue'));
    await waitForText(page, DEVICES.bluetoothOff.title);
    await shot('14-setup-bluetooth-off', 1000);
  });

  test('Capture the Bluetooth access step', async ({ page }, testInfo) => {
    const shot = shotter(page, testInfo.project.name);
    await prepareSession(page);

    await useScenario(page, 'accessDenied');
    await openSetup(page);
    await clickTopmost(page.getByTestId('device-setup-continue'));
    await page.getByTestId('device-setup-allow').waitFor({ state: 'visible', timeout: WAIT_MS });
    await shot('15-setup-access', 1000);

    await clickTopmost(page.getByTestId('device-setup-allow'));
    await waitForText(page, DEVICES.access.blockedTitle);
    await shot('16-setup-access-blocked', 1000);
  });

  test('Capture no sensor found', async ({ page }, testInfo) => {
    const shot = shotter(page, testInfo.project.name);
    await prepareSession(page);

    await useScenario(page, 'none');
    await openSetup(page);
    await clickTopmost(page.getByTestId('device-setup-continue'));
    await waitForText(page, DEVICES.setup.noneTitle, 40000);
    await waitForText(page, DEVICES.setup.tipPower);
    await shot('17-setup-none-found', 1000);
  });

  test('Capture a failed connection', async ({ page }, testInfo) => {
    const shot = shotter(page, testInfo.project.name);
    await prepareSession(page);

    await useScenario(page, 'connectFails');
    await openSetup(page);
    await clickTopmost(page.getByTestId('device-setup-continue'));
    await page
      .getByTestId(`device-setup-connect-${SENSOR}`)
      .waitFor({ state: 'visible', timeout: WAIT_MS });
    await clickTopmost(page.getByTestId(`device-setup-connect-${SENSOR}`));
    await page
      .getByRole('button', { name: DEVICES.setup.tryAgain, exact: true })
      .first()
      .waitFor({ state: 'visible', timeout: WAIT_MS });
    await shot('18-setup-connect-failed', 1000);
  });

  test('Capture the sensor reconnecting in a session', async ({ page }, testInfo) => {
    const dir = appStoreScreenshotDir(SCREENSHOT_THEME, testInfo.project.name, 'devices');
    await prepareSession(page);

    await useScenario(page, 'normal');
    await openSetup(page);
    await addSensor(page);
    await waitForText(page, DEVICES.yourDevices);

    await useScenario(page, 'dropAfter');
    await startLegDay(page);
    await waitForText(page, DEVICES.status.reconnecting, 60000);
    await page.screenshot({ path: path.join(dir, '19-session-reconnecting.png') });
  });
});
