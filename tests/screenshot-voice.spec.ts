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

// A made-up key: every request to the provider is answered by `installFakeAi`.
const FAKE_API_KEY = 'sk-screenshots-not-a-real-key';
// How far the held finger slides: part of the way to each gesture, and past locking.
const PARTWAY_UP = 56;
const PARTWAY_DOWN = 22;
const PAST_LOCK = 110;

const LONG_DICTATION =
  'Note for next week: move leg day to Thursday, add two sets of hamstring curls, keep the ' +
  'squat at the same weight until all five sets feel easy, buy more oats and Greek yogurt, and ' +
  'ask the coach whether I should eat more on training days than on rest days';

const MEAL_SENTENCE = 'I had two scrambled eggs and a slice of buttered sourdough for breakfast';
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

/** One voice command as the model would answer it. */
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

/**
 * Every screen and state of voice commands: choosing the microphone, each step of a hold, each way
 * a hold can fail, the Voice tools setting, each thing a command can open and the What's new tour.
 * The browser's speech recognition and the AI provider are stand-ins (`helpers/voiceFakes.ts`);
 * everything on screen is the app. The web build has its own wording for the microphone failures,
 * and no "download language" button, so those captures are not what a phone shows. Captures go to
 * `screenshots/app-store/<theme>/<device>/voice/` (`npm run screenshots:voice`). Each test seeds
 * its own context, so one can be run alone with `-g`.
 */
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

    // The demo data turns Gemini on. These states are captured with no AI set up.
    await turnOffDemoAi(session);

    // --- Choosing the microphone ---------------------------------------------------------------
    await openCenterButtonSetting(session);
    await shot('01-setting-center-button');
    await tap(settings.visualSettings.centerButton.options.camera.label);
    await visibleText(settings.visualSettings.centerButton.popupSubtitle);
    await shot('02-setting-center-button-choice');
    await chooseMicrophone(session);

    await openHome();
    await shot('03-home-microphone');

    // --- A hold --------------------------------------------------------------------------------
    // The first hold in a browser asks before the browser hears anything.
    await press();
    await visibleText(voice.failure.browserNotice.title);
    await page.mouse.up();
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
    await visibleText(voice.overlay.lockedHint);
    await page.mouse.up();
    await instantShot('11-locked', 500);

    // A press on a locked hold sends it. The recognizer is kept waiting to show "Finishing".
    await page.evaluate(() => window.__fakeSpeech.holdEnd(true));
    await press();
    await page.mouse.up();
    await visibleText(voice.overlay.finishing);
    await instantShot('12-finishing');
    await page.evaluate(() => {
      window.__fakeSpeech.say('Same breakfast as yesterday', true);
      window.__fakeSpeech.end();
    });
    // With no AI set up, a transcript is only shown.
    await visibleText(voice.resultTitle);
    await shot('13-transcript-without-ai');

    // --- Why a hold can fail -------------------------------------------------------------------
    await openHome();
    await startHold();
    await page.waitForTimeout(600);
    await page.mouse.up();
    await visibleText(voice.failure.nothingHeard.title);
    await shot('14-failure-nothing-heard');

    await openHome();
    await page.evaluate(() => window.__fakeSpeech.setPermission('denied'));
    await press();
    await visibleText(voice.failure.permission.title);
    await page.mouse.up();
    await shot('15-failure-microphone-off');

    const recognizerFailures = [
      ['16-failure-language', 'language-not-supported', voice.failure.languageMissing.titleWeb],
      ['17-failure-unavailable', 'network', voice.failure.unavailable.titleWeb],
      ['18-failure-interrupted', 'audio-capture', voice.failure.failed.title],
    ] as const;
    for (const [name, code, title] of recognizerFailures) {
      await openHome();
      await startHold();
      // A shorter hold than this reads as a tap and only gets the hint.
      await page.waitForTimeout(600);
      await page.evaluate((error) => window.__fakeSpeech.fail(error), code);
      await visibleText(title);
      await page.mouse.up();
      await shot(name);
    }
  });

  test('Capture the Voice tools and what each command opens', async ({ page }, testInfo) => {
    const ai = await installFakeAi(page);
    await installFakeCamera(page);
    const session = await startSession(page, testInfo);
    const { shot, instantShot, visibleText, tap, openHome, press, speak } = session;

    await turnOffDemoAi(session);
    await openCenterButtonSetting(session);
    await chooseMicrophone(session);
    // Accept the browser notice, which the first hold in a browser shows.
    await openHome();
    await press();
    await visibleText(voice.failure.browserNotice.title);
    await page.mouse.up();
    await tap(voice.allow);
    await visibleText(voice.holdHint);

    // --- Setting up AI and the Voice tools setting ---------------------------------------------
    await navigateTo(page, `${APP_URL}/settings`);
    await tap(settings.aiSettings.title);
    // Gemini's card is closed (switched off above), so the first key field is OpenAI's.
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
    await toolsRow.click();
    await visibleText(voice.tools.sheetSubtitle);
    await shot('20-voice-tools-sheet');
    await page
      .getByText(voice.command.tool.openCamera, { exact: true })
      .last()
      .scrollIntoViewIfNeeded();
    await shot('21-voice-tools-sheet-end');

    // --- A command that is confirmed over the screen it was said on ----------------------------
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
    // Closing with the keyboard leaves a focus ring on the microphone, once the sheet has gone.
    await page.waitForTimeout(700);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await instantShot('25-wrong-task-notice', 100);

    await openHome();
    ai.reply('voice_command', command('log_meal', { meal: 'breakfast' }));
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

    // --- A command that leads somewhere --------------------------------------------------------
    /**
     * Says the sentence from Home, waits for what it opens, then captures that. `arrived` waits for
     * something only that screen shows, so a screen that stays blank fails the run.
     */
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
    // A bug in the web build, not in voice: the first time the food diary is opened after a page
    // load it stays blank. It is opened once and left, so the command lands on a drawn screen.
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
    // No saved workout has exactly these words, so the person picks.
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

/** A seeded app in the screenshot theme, with the stand-in microphone, and how to drive it. */
async function startSession(page: Page, testInfo: TestInfo) {
  const screenshotDir = appStoreScreenshotDir(SCREENSHOT_THEME, testInfo.project.name, 'voice');
  const file = (name: string) => path.join(screenshotDir, `${name}.png`);

  // A page that throws can show up as a blank capture; say why, once per message.
  const pageErrors = new Set<string>();
  page.on('pageerror', (error) => {
    if (!pageErrors.has(error.message)) {
      pageErrors.add(error.message);
      console.warn(`[page error] ${error.message}`);
    }
  });
  // The app reports its own failures; the ones staged here must not reach Sentry. The demo data
  // carries a made-up Gemini key: no other provider may be reached either.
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
  /** Puts the finger down on the microphone and leaves it there. */
  const press = async () => {
    const box = await microphone(page).locator('visible=true').last().boundingBox();
    if (!box) {
      throw new Error('The microphone button is not on screen');
    }

    const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await page.mouse.move(point.x, point.y);
    await page.mouse.down();

    return point;
  };
  /** A hold that has started listening. */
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
    startHold,
    shot: (name: string, waitTime = 1200) => capture(page, file(name), waitTime),
    // For states that move or expire (a hold, a snackbar): no waiting for the network.
    instantShot: async (name: string, waitTime = 300) => {
      await page.waitForTimeout(waitTime);
      await page.screenshot({ path: file(name) });
    },
    tap: (text: string) => clickTopmost(page.getByText(text, { exact: true })),
    openHome: async () => {
      await navigateTo(page, APP_URL);
      await microphone(page).first().waitFor({ timeout: 30000 });
    },
    /** One whole command: hold, say the sentence, let go. */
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

/** Settings → Appearance and home, scrolled to the center button. */
async function openCenterButtonSetting({ page, tap }: Session) {
  await navigateTo(page, `${APP_URL}/settings`);
  await tap(settings.visualSettings.title);
  await page
    .getByText(settings.visualSettings.centerButton.label, { exact: true })
    .last()
    .evaluate((node) => node.scrollIntoView({ block: 'center' }));
}

/** Picks the microphone, opening the choice first when it is not already open. */
async function chooseMicrophone({ page, tap }: Session) {
  const voiceOption = page.getByText(settings.visualSettings.centerButton.options.voice.label, {
    exact: true,
  });
  if ((await voiceOption.count()) === 0) {
    await tap(settings.visualSettings.centerButton.options.camera.label);
  }

  await clickTopmost(voiceOption);
  // LokiJS autosaves every 500ms; leaving earlier discards the choice.
  await page.waitForTimeout(2000);
}

/** The centre button, under either of its names: holding it, or sending a locked recording. */
function microphone(page: Page) {
  return page.getByRole('button', {
    name: new RegExp(`^(${commonCopy.common.a11y.holdToSpeak}|${voice.overlay.send})$`),
  });
}
