# Test data and fakes

Verification never uses a person's real data, a real account, a store purchase or a personal API key. Everything below is synthetic and lives in a throwaway browser profile or an emulator.

## The demo seed (web only)

Opening `/app/onboarding/landing?demoModeEnabled=true` on the web build runs first-run seeding and then `seedDevData` (`database/seeders/dev.ts`). It creates a user, the exercise catalogue, foods, nutrition logs and a goal, saved meals, workout templates and history, body metrics, a menstrual cycle, coach chat history, and it turns Gemini on with the fixed fake key `dev-gemini-api-key-12345`. It then navigates to Home. The helper's `seed` command does exactly this and prints how many rows it created.

- The gate is `shouldSeedDevData()` in `utils/file.web.ts` (reads the `demoModeEnabled` query parameter). The native version in `utils/file.ts` returns `false`: **there is no demo seeder on Android or iOS**. A native run starts from onboarding (see [android.md](android.md)).
- With the seed, `isAiConfigured` is true, so every AI affordance renders. A real AI request would go to the network with a fake key and fail; use the AI fake below.
- Language stays English after seeding whatever the browser locale is.
- The look is the new-install look (`NEW_INSTALL_LOOK` in `theme.registry.js`: Scope, plated, background pattern). `seedDevData` resets the database, which deletes the stored theme, so it applies the look again through `persistInstallTheme({ freshInstall: true })`; without that the app fell back to `system`, that is Kinetic Depth (dark) or Kinetic Light, flat. The screenshot suites pick their own theme with `selectTheme` after seeding. The layout audit picks none, so it audits Scope plated.
- Extra seeds exist only in screenshot builds (`EXPO_PUBLIC_SCREENSHOT_MODE=1`): `layoutAuditData=true` adds notes, cycle logs and contexts, today's snack entries, a grouped saved meal, a 1RM goal, a consistency goal and a rotating plan (`database/seeders/layoutAudit.ts`); `recipeScreenshotData=true` adds recipe foods (`database/seeders/recipeScreenshotData.ts`). Append them to the landing URL after `demoModeEnabled=true`.

## Resetting

- Web: `node .agents/skills/verify-musclog/scripts/musclog-verify.mjs reset` deletes the browser profile and with it all app data. Re-run `seed` afterwards.
- Android: `adb shell pm clear com.werules.logger` wipes the app's data on the connected device or emulator.
- Data changes are persisted by LokiJS about 500 ms after the write; read the database only after waiting (the helper's `rows` waits 1.5 s).

## Fixture routes (screenshot builds only)

`app/app/test/_layout.tsx` redirects every `/app/test/*` route to `/app` in a production build. The export made by `npm run screenshots:build` allows two web fixtures: `/app/test/modals` (a button per modal, with fixture props; the list is `tests/helpers/modalFixture.ts`) and `/app/test/ai-choice`. Premium harness routes need `EXPO_PUBLIC_PREMIUM_HARNESS`, which only the `premium-harness` EAS profile sets. A modal opened from the fixture gets fixture props, not the state its real entry point passes; some modals only open for real through their screen.

## Files and recorded responses

- `tests/fixtures/strong-export.csv`: a Strong-format workout history for the import flow (Settings → Backups and data → Import workouts).
- `tests/fixtures/off-product-3017620425035.json`: a recorded Open Food Facts product, served by the screenshot specs while the Musclog and USDA barcode sources answer 404, so food details never touch the network.

## Fakes for things that need hardware or a vendor

All in `tests/helpers/voiceFakes.ts`, installed into a Playwright `page` before the app loads:

- `installFakeSpeech(page)`: a fake Web Speech API, so hold-to-talk produces text without a microphone.
- `installFakeCamera(page)`: a drawn package behind `getUserMedia`, so camera screens have a picture without a camera.
- `installFakeAi(page)`: answers OpenAI-style requests by reply schema name with a made-up key; returns a `FakeAi` control to script or inspect answers.

Other stand-ins the repo already has: the simulated sensor transport (`musclog_sensor_simulation` in localStorage, allowed only in `__DEV__` or a screenshot build, exercised by `tests/screenshot-devices.spec.ts`), and `page.clock.setFixedTime(...)` for season-gated UI such as the Home year-in-review offer. A page that uses these is driven through the `run` command or Playwright, not through the plain `shot` command, because they must be installed before navigation.

## What has no fake

Real LLM answers, Health Connect and HealthKit data, a physical Bluetooth sensor or scale, a store purchase, push notification delivery, and a launcher-placed widget cannot be produced here. A feature page lists them under Verification as needing a device or an account; report them as not verified, never as passed.
