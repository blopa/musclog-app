import { expect, type Page, test, type TestInfo } from '@playwright/test';
import path from 'path';

import cardioCopy from '@/lang/locales/en-us/cardio.json';
import commonCopy from '@/lang/locales/en-us/common.json';
import foodCopy from '@/lang/locales/en-us/food.json';
import homeCopy from '@/lang/locales/en-us/home.json';
import notesCopy from '@/lang/locales/en-us/notes.json';
import settingsCopy from '@/lang/locales/en-us/settings.json';
import voiceCopy from '@/lang/locales/en-us/voiceInput.json';
import whatsNewCopy from '@/lang/locales/en-us/whatsNew.json';
import workoutHistoryCopy from '@/lang/locales/en-us/workoutHistory.json';

import {
  APP_URL,
  appStoreScreenshotDir,
  capture,
  navigateTo,
  resolveScreenshotTheme,
  seedDemoData,
  selectTheme,
} from './helpers/screenshotSession';
import { installFakeAi, installFakeCamera, installFakeSpeech } from './helpers/voiceFakes';
import { clickTopmost } from './layoutAudit/flowKit';

const SCREENSHOT_THEME = resolveScreenshotTheme();
const voice = voiceCopy.voiceInput;
const settings = settingsCopy.settings;
const tour = whatsNewCopy.whatsNew.releases.v2_18_15;

const FAKE_API_KEY = 'sk-screenshots-not-a-real-key';
const PARTWAY_UP = 56;
const PARTWAY_DOWN = 22;
const PAST_LOCK = 110;
const PARTWAY_RECORD = 40;
const PAST_RECORD = 70;
const PARTWAY_SIDE = 44;
const PAST_SWITCH = 90;
const PAST_CANCEL = 50;

const LONG_DICTATION =
  'Note for next week: move leg day to Thursday, add two sets of hamstring curls, keep the ' +
  'squat at the same weight until all five sets feel easy, buy more oats and Greek yogurt, and ' +
  'ask the coach whether I should eat more on training days than on rest days';

const MEAL_SENTENCE =
  'I had two scrambled eggs on buttered sourdough and my oatmeal and berries for breakfast';
// The second dish is one of the demo data's saved meals.
const MEAL_ITEMS = {
  items: [
    {
      name: 'Eggs on sourdough',
      englishName: 'Eggs on sourdough',
      phrase: 'two scrambled eggs on buttered sourdough',
      grams: null,
      mealType: 'breakfast',
    },
    {
      name: 'Oatmeal & Berries',
      englishName: 'Oatmeal and berries',
      phrase: 'my oatmeal and berries',
      grams: null,
      mealType: 'breakfast',
    },
  ],
};
const MEAL_RECIPE = {
  meals: [
    {
      mealType: 'breakfast',
      mealName: 'Eggs on sourdough',
      ingredients: [
        { name: 'Scrambled eggs', grams: 120, englishName: 'Scrambled eggs', foodId: null },
        { name: 'Sourdough toast', grams: 45, englishName: 'Sourdough toast', foodId: null },
        { name: 'Salted butter', grams: 10, englishName: 'Salted butter', foodId: null },
      ],
    },
  ],
};
const MEAL_MACROS = {
  ingredients: [
    { name: 'Scrambled eggs', grams: 120, kcal: 178, protein: 12, carbs: 2, fat: 13.4, fiber: 0 },
    { name: 'Sourdough toast', grams: 45, kcal: 121, protein: 4, carbs: 23, fat: 1, fiber: 1.2 },
    { name: 'Salted butter', grams: 10, kcal: 73, protein: 0.1, carbs: 0, fat: 8.1, fiber: 0 },
  ],
};

const command = (tool: string, slots: Record<string, string> = {}) => ({
  commands: [{ tool, ...slots }],
});

// A camera device for the command that opens it (`installFakeCamera` draws what it sees). Top level:
// launch options need their own worker.
test.use({
  launchOptions: {
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  },
});

test.describe('Voice command screenshots', () => {
  test.use({
    reducedMotion: 'reduce',
    locale: 'en-US',
    actionTimeout: 15000,
    permissions: ['camera', 'microphone'],
  });
  test.setTimeout(600000);

  test('Capture the microphone, a hold and why it can fail', async ({ page }, testInfo) => {
    const session = await startSession(page, testInfo);
    const { shot, instantShot, visibleText, tap, openHome, press, startHold } = session;

    await turnOffDemoAi(session);

    await openCenterButtonSetting(session);
    await shot('01-setting-center-button');
    await tap(settings.visualSettings.centerButton.options.auto.label);
    await visibleText(settings.visualSettings.centerButton.popupSubtitle);
    await shot('02-setting-center-button-choice');
    await chooseMicrophone(session);

    await openHome();
    await shot('03-home-microphone');

    // --- A hold --------------------------------------------------------------------------------
    // The first hold in a browser asks before the browser hears anything.
    await press();
    await page.waitForTimeout(400);
    await page.mouse.up();
    await visibleText(voice.failure.browserNotice.title);
    await shot('04-browser-notice');
    await tap(voice.allow);
    await visibleText(voice.holdHint);
    await instantShot('05-hold-hint', 700);

    await openHome();
    const origin = await startHold();
    await instantShot('06-listening', 600);

    await page.evaluate(() =>
      window.__fakeSpeech.dictate('I had two scrambled eggs and toast for breakfast today', 170)
    );
    await instantShot('07-listening-live-text', 1750);

    await page.evaluate((text) => window.__fakeSpeech.dictate(text, 45), LONG_DICTATION);
    await instantShot('08-listening-long-dictation', 2300);

    await page.evaluate(() => window.__fakeSpeech.say('Same breakfast as yesterday', false));
    await page.mouse.move(origin.x, origin.y - PARTWAY_UP, { steps: 8 });
    await instantShot('09-slide-up-to-lock', 500);
    await page.mouse.move(origin.x, origin.y + PARTWAY_DOWN, { steps: 8 });
    await instantShot('10-slide-down-to-cancel', 500);
    await page.mouse.move(origin.x, origin.y - PAST_LOCK, { steps: 12 });
    await visibleText(voice.overlay.lockedHintAutoSend);
    await page.mouse.up();
    await instantShot('11-locked', 500);

    await page.evaluate(() => window.__fakeSpeech.holdEnd(true));
    await press();
    await page.mouse.up();
    await visibleText(voice.overlay.finishing);
    await instantShot('12-finishing');
    await page.evaluate(() => {
      window.__fakeSpeech.say('Same breakfast as yesterday', true);
      window.__fakeSpeech.end();
    });
    await visibleText(voice.resultTitle);
    await shot('13-transcript-without-ai');

    await openHome();
    await startHold();
    await page.waitForTimeout(600);
    await page.mouse.up();
    await visibleText(voice.failure.nothingHeard.title);
    await shot('14-failure-nothing-heard');

    await openHome();
    await page.evaluate(() => window.__fakeSpeech.setPermission('denied'));
    await press();
    await page.waitForTimeout(400);
    await page.mouse.up();
    await visibleText(voice.failure.permission.title);
    await shot('15-failure-microphone-off');

    const recognizerFailures = [
      ['16-failure-language', 'language-not-supported', voice.failure.languageMissing.titleWeb],
      ['17-failure-unavailable', 'network', voice.failure.unavailable.titleWeb],
      ['18-failure-interrupted', 'audio-capture', voice.failure.failed.title],
    ] as const;
    for (const [name, code, title] of recognizerFailures) {
      await openHome();
      await startHold();
      await page.waitForTimeout(600);
      await page.evaluate((error) => window.__fakeSpeech.fail(error), code);
      await page.waitForTimeout(400);
      await page.mouse.up();
      await visibleText(title);
      await shot(name);
    }
  });

  test('Capture the swipes that switch the button and hold the camera', async ({
    page,
  }, testInfo) => {
    await installFakeCamera(page);
    const session = await startSession(page, testInfo);
    const { shot, instantShot, visibleText, tap, openHome, press, pressCamera, startHold } =
      session;
    const slide = (x: number, y: number) => page.mouse.move(x, y, { steps: 8 });
    const cameraScreen = page
      .getByText(
        new RegExp(
          `^(${foodCopy.food.aiCamera.barcodeTitle}|${foodCopy.food.aiCamera.mealTitle}|${foodCopy.food.aiCamera.labelTitle})$`
        )
      )
      .locator('visible=true');
    const openCameraHome = async () => {
      await navigateTo(page, APP_URL);
      await cameraButton(page).first().waitFor({ timeout: 30000 });
    };
    const holdCamera = async () => {
      const point = await pressCamera();
      await visibleText(voice.holdMenu.releaseForCamera);

      return point;
    };

    await turnOffDemoAi(session);
    await openCameraHome();
    await holdCamera();
    await instantShot('43-camera-hold-menu', 600);
    await page.mouse.up();
    await cameraScreen.first().waitFor({ timeout: 30000 });
    await shot('44-camera-opened-after-hold');

    await openCameraHome();
    await pressCamera();
    await page.mouse.up();
    await cameraScreen.first().waitFor({ timeout: 30000 });

    await openCameraHome();
    let origin = await holdCamera();
    await slide(origin.x, origin.y - PARTWAY_RECORD);
    await instantShot('45-camera-swipe-up', 500);
    await slide(origin.x - PARTWAY_SIDE, origin.y);
    await instantShot('46-camera-swipe-sideways', 500);
    await slide(origin.x, origin.y + PAST_CANCEL);
    await page.mouse.up();
    await page.waitForTimeout(1000);
    await expect(page.getByText(voice.holdMenu.releaseForCamera)).toHaveCount(0);
    await expect(cameraScreen).toHaveCount(0);

    // The first recording in a browser asks first.
    origin = await holdCamera();
    await slide(origin.x, origin.y - PAST_RECORD);
    await page.mouse.up();
    await visibleText(voice.failure.browserNotice.title);
    await tap(voice.allow);
    await visibleText(voice.holdHintCamera);

    await openCameraHome();
    origin = await holdCamera();
    await slide(origin.x, origin.y - PAST_RECORD);
    await visibleText(voice.overlay.lockedHintAutoSend);
    await instantShot('47-camera-recording-held', 900);
    await page.evaluate(() => window.__fakeSpeech.say('Same breakfast as yesterday', true));
    await page.mouse.up();
    await press();
    await page.mouse.up();
    await visibleText(voice.resultTitle);

    await openCameraHome();
    origin = await holdCamera();
    await page.mouse.move(origin.x, origin.y - PAST_RECORD);
    await page.mouse.up();
    await visibleText(voice.overlay.lockedHintAutoSend);
    await instantShot('48-camera-recording-after-flick', 600);
    await page.getByRole('button', { name: commonCopy.common.cancel, exact: true }).last().click();
    await expect(page.getByText(voice.overlay.lockedHintAutoSend)).toHaveCount(0);

    origin = await holdCamera();
    await slide(origin.x + PAST_SWITCH, origin.y);
    await visibleText(voice.switched.voice);
    await page.mouse.up();
    await instantShot('49-switched-to-microphone', 400);
    await expect(cameraScreen).toHaveCount(0);

    await openHome();
    origin = await startHold();
    await slide(origin.x - PARTWAY_SIDE, origin.y);
    await instantShot('50-microphone-swipe-to-camera', 500);
    await slide(origin.x - PAST_SWITCH, origin.y);
    await visibleText(voice.switched.camera);
    await page.mouse.up();
    await instantShot('51-switched-to-camera', 400);
    await expect(cameraButton(page).locator('visible=true').last()).toBeVisible();
    await expect(page.getByText(voice.listening)).toHaveCount(0);

    // The choice is stored, not only drawn.
    await page.waitForTimeout(2000);
    await openCameraHome();
    await expect(microphone(page).locator('visible=true')).toHaveCount(0);
  });

  test('Capture the Voice tools and what each command opens', async ({ page }, testInfo) => {
    const ai = await installFakeAi(page);
    await installFakeCamera(page);
    const session = await startSession(page, testInfo);
    const { shot, instantShot, visibleText, tap, openHome, press, speak } = session;

    await turnOffDemoAi(session);
    await openCenterButtonSetting(session);
    await chooseMicrophone(session);
    await openHome();
    await press();
    await page.waitForTimeout(400);
    await page.mouse.up();
    await visibleText(voice.failure.browserNotice.title);
    await tap(voice.allow);
    await visibleText(voice.holdHint);

    await navigateTo(page, `${APP_URL}/settings`);
    await tap(settings.aiSettings.title);
    const keyField = page.getByPlaceholder(settings.aiSettings.apiKeyPlaceholder).first();
    await keyField.scrollIntoViewIfNeeded();
    await keyField.fill(FAKE_API_KEY);
    await tap(settings.aiSettings.save);
    await tap(settings.aiSettings.providerConsent.confirm);
    await page.waitForTimeout(2500);

    await navigateTo(page, `${APP_URL}/settings`);
    await tap(settings.aiBehavior.title);
    const toolsRow = page.getByText(voice.tools.rowDescription, { exact: true }).last();
    await toolsRow.evaluate((node) => node.scrollIntoView({ block: 'center' }));
    await shot('19-ai-behavior-voice-tools');
    await tap(voice.autoSend.title);
    await visibleText(voice.autoSend.hint);
    await shot('52-send-after-a-pause-menu');
    await page.keyboard.press('Escape');
    await expect(page.getByText(voice.autoSend.hint)).toHaveCount(0);
    await toolsRow.click();
    await visibleText(voice.tools.sheetSubtitle);
    await shot('20-voice-tools-sheet');
    await page
      .getByText(voice.command.tool.openCamera, { exact: true })
      .last()
      .scrollIntoViewIfNeeded();
    await shot('21-voice-tools-sheet-end');

    await openHome();
    const answerUnclear = ai.hold('voice_command');
    await speak('Do the thing from before');
    await visibleText(voice.command.workingTitle);
    await shot('22-working', 600);
    answerUnclear(command('none'));
    await visibleText(voice.command.pickTitle);
    await shot('23-what-did-you-mean');

    await openHome();
    ai.reply('voice_command', command('log_weight', { weight: '181' }));
    await speak('I weigh 181 pounds');
    await visibleText(voice.command.weight.title);
    await shot('24-weigh-in');
    await page.keyboard.press('Escape');
    await visibleText(voice.command.wrongTask);
    await page.waitForTimeout(700);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await instantShot('25-wrong-task-notice', 100);

    await openHome();
    ai.reply('voice_command', command('log_meal', { meal: 'breakfast' }));
    ai.reply('listMealItems', MEAL_ITEMS);
    ai.reply('matchSavedItems', { matches: [{ item: 1, ref: 0 }] });
    const answerRecipe = ai.hold('extractRecipe');
    const answerMacros = ai.hold('estimateMissingIngredients');
    await speak(MEAL_SENTENCE);
    await visibleText(voice.command.mealTitle);
    await shot('26-meal-reading', 600);
    answerRecipe(MEAL_RECIPE);
    await page.waitForTimeout(1000);
    await shot('27-meal-estimating', 600);
    answerMacros(MEAL_MACROS);
    await page.getByText('Eggs on sourdough').last().waitFor({ timeout: 30000 });
    await shot('28-meal-review', 2000);

    const runCommand = async (
      name: string,
      sentence: string,
      reply: object,
      arrived: () => Promise<unknown>,
      prepare?: () => Promise<unknown>
    ) => {
      await openHome();
      await prepare?.();
      ai.reply('voice_command', reply);
      await speak(sentence);
      await arrived();
      await shot(name, 3000);
    };
    const typed = (selector: string, value: string) => () =>
      expect(page.locator(`${selector}:visible`).last()).toHaveValue(value, { timeout: 30000 });
    const visitDiaryFirst = async () => {
      await tap(homeCopy.home.navigation.food);
      await page.waitForURL(/\/nutrition\/food/, { timeout: 30000 });
      await page.waitForTimeout(3000);
      await page.goBack();
      await microphone(page).locator('visible=true').last().waitFor({ timeout: 30000 });
    };

    await runCommand(
      '29-copy-meal',
      'Same breakfast as yesterday',
      command('copy_meal', { meal: 'breakfast', from_day: 'yesterday' }),
      () =>
        visibleText(
          foodCopy.food.actions.copyMealTitle.replace('{{meal}}', foodCopy.food.meals.breakfast)
        ),
      visitDiaryFirst
    );
    await runCommand(
      '30-search-food',
      'Search for chicken for lunch',
      command('search_food', { food: 'chicken', meal: 'lunch' }),
      typed('input', 'chicken'),
      visitDiaryFirst
    );
    await runCommand(
      '31-note',
      'Note: buy more oats',
      command('add_note', { text: 'buy more oats' }),
      () => visibleText(notesCopy.notes.form.createTitle)
    );
    await runCommand(
      '32-ask-coach',
      'How much protein do I need?',
      command('ask_coach'),
      typed('textarea', 'How much protein do I need?')
    );
    await runCommand(
      '33-workout-choice',
      'Start my upper body workout',
      command('start_workout'),
      () => visibleText(voice.command.workoutTitle)
    );
    await runCommand('34-workout-preview', 'Start upper body power', command('start_workout'), () =>
      visibleText(workoutHistoryCopy.workoutHistory.startThisWorkout)
    );
    await runCommand(
      '35-walk-or-run',
      'I ran 5 kilometers in 30 minutes',
      command('log_cardio', { activity: 'run' }),
      () => visibleText(cardioCopy.cardio.title)
    );
    await openHome();
    ai.reply('voice_command', command('go_to', { screen: 'progress' }));
    await speak('Show my progress');
    await visibleText(voice.command.wrongTask);
    await instantShot('36-open-screen', 2000);
    await runCommand(
      '37-open-camera',
      'Scan a barcode',
      command('open_camera', { camera_mode: 'barcode' }),
      () => visibleText(foodCopy.food.aiCamera.barcodeHint)
    );

    await openHome();
    ai.reply('voice_command', command('log_measurement', { body_part: 'waist' }));
    await speak('Chest 102 centimeters and waist 84 centimeters');
    await visibleText(voice.command.measurement.title);
    await shot('37a-measurement');
    await page.keyboard.press('Escape');
    await visibleText(voice.command.wrongTask);
    await page.waitForTimeout(700);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());

    await openHome();
    ai.reply('voice_command', command('none'));
    await speak('Hello there');
    await visibleText(voice.command.pickTitle);
    ai.reply('voice_command', command('log_measurement'));
    await tap(voice.command.tool.logMeasurement);
    await visibleText(voice.command.measurement.empty);
    await shot('37b-measurement-empty');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(700);

    await openHome();
    ai.fail('voice_command', 400);
    await speak('Log my lunch');
    await visibleText(voice.command.failed);
    await instantShot('38-command-failed', 500);

    expect(ai.unexpected).toEqual([]);
  });

  test("Capture the What's new tour of voice commands", async ({ page }, testInfo) => {
    const { shot, visibleText, tap } = await startSession(page, testInfo);

    await navigateTo(page, `${APP_URL}/settings`);
    await tap(whatsNewCopy.whatsNew.settingsCard.title);
    await visibleText(tour.intro.title);
    await shot('39-whats-new-intro');
    await tap(commonCopy.common.next);
    await visibleText(tour.phrases.title);
    await shot('40-whats-new-phrases');
    await tap(commonCopy.common.next);
    await visibleText(tour.hold.title);
    await shot('41-whats-new-hold');
    await page
      .getByText(tour.notes.items.button.label, { exact: true })
      .last()
      .scrollIntoViewIfNeeded();
    await shot('42-whats-new-hold-notes');
  });
});

type Session = Awaited<ReturnType<typeof startSession>>;

async function startSession(page: Page, testInfo: TestInfo) {
  const screenshotDir = appStoreScreenshotDir(SCREENSHOT_THEME, testInfo.project.name, 'voice');
  const file = (name: string) => path.join(screenshotDir, `${name}.png`);

  const pageErrors = new Set<string>();
  page.on('pageerror', (error) => {
    if (!pageErrors.has(error.message)) {
      pageErrors.add(error.message);
      console.warn(`[page error] ${error.message}`);
    }
  });
  await page.route(/sentry\.io|generativelanguage\.googleapis\.com|api\.anthropic\.com/, (route) =>
    route.abort()
  );
  await installFakeSpeech(page);
  await seedDemoData(page);
  await selectTheme(page, SCREENSHOT_THEME);

  const visibleText = async (text: string) => {
    await page
      .getByText(text, { exact: true })
      .locator('visible=true')
      .first()
      .waitFor({ timeout: 30000 });
  };
  const pressButton = async (button: ReturnType<typeof microphone>) => {
    if ((await button.locator('visible=true').count()) === 0) {
      throw new Error('The center button is not on screen');
    }

    const box = await button.locator('visible=true').last().boundingBox();
    if (!box) {
      throw new Error('The center button is not on screen');
    }

    const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await page.mouse.move(point.x, point.y);
    await page.mouse.down();

    return point;
  };
  const press = () => pressButton(microphone(page));
  const pressCamera = () => pressButton(cameraButton(page));
  const startHold = async () => {
    const point = await press();
    await visibleText(voice.listening);
    await page.waitForTimeout(400);

    return point;
  };

  return {
    page,
    visibleText,
    press,
    pressCamera,
    startHold,
    shot: (name: string, waitTime = 1200) => capture(page, file(name), waitTime),
    instantShot: async (name: string, waitTime = 300) => {
      await page.waitForTimeout(waitTime);
      await page.screenshot({ path: file(name) });
    },
    tap: (text: string) => clickTopmost(page.getByText(text, { exact: true })),
    openHome: async () => {
      await navigateTo(page, APP_URL);
      await microphone(page).first().waitFor({ timeout: 30000 });
    },
    speak: async (sentence: string) => {
      await startHold();
      await page.evaluate((text) => window.__fakeSpeech.say(text, true), sentence);
      await page.waitForTimeout(300);
      await page.mouse.up();
    },
  };
}

async function turnOffDemoAi({ page, tap }: Session) {
  await navigateTo(page, `${APP_URL}/settings`);
  await tap(settings.aiSettings.title);
  await tap(settings.aiSettings.enableGoogleGemini);
  // The AI settings save after a pause, and LokiJS autosaves every 500ms.
  await page.waitForTimeout(3000);
}

async function openCenterButtonSetting({ page, tap }: Session) {
  await navigateTo(page, `${APP_URL}/settings`);
  await tap(settings.visualSettings.title);
  await page
    .getByText(settings.visualSettings.centerButton.label, { exact: true })
    .last()
    .evaluate((node) => node.scrollIntoView({ block: 'center' }));
}

async function chooseMicrophone({ page, tap }: Session) {
  const voiceOption = page.getByText(settings.visualSettings.centerButton.options.voice.label, {
    exact: true,
  });
  if ((await voiceOption.count()) === 0) {
    await tap(settings.visualSettings.centerButton.options.auto.label);
  }

  await clickTopmost(voiceOption);
  // LokiJS autosaves every 500ms; leaving earlier discards the choice.
  await page.waitForTimeout(2000);
}

function cameraButton(page: Page) {
  return page.getByRole('button', { name: commonCopy.common.a11y.openCamera, exact: true });
}

function microphone(page: Page) {
  return page.getByRole('button', {
    name: new RegExp(`^(${commonCopy.common.a11y.holdToSpeak}|${voice.overlay.send})$`),
  });
}
