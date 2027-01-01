---
id: onboarding
title: Onboarding
summary: "First-run setup on the landing screen: quick or personalized setup, AI-assisted setup, skipping it, or importing a backup or another phone's data."
area: shell
platforms: [android, ios, web]
status: shipped
keywords: [setup, first run, welcome, get started, import, quick setup, personalized setup]
routes:
  - /app/onboarding/landing
  - /app/onboarding/setup-method
  - /app/onboarding/personalized-preferences
  - /app/onboarding/training-setup
  - /app/onboarding/ai-setup
  - /app/onboarding/ai-chat
  - /app/onboarding/ai-external
  - /app/onboarding/ai-provider
  - /app/onboarding/ai-review
  - /app/onboarding/coach-persona
  - /app/onboarding/first-workout
  - /app/onboarding/label-reader
  - /app/onboarding/musclog-api
  - /app/onboarding/nutrition-goals
  - /app/onboarding/nutrition-goals-results
  - /app/onboarding/on-device-ai
  - /app/onboarding/on-device-ai-options
  - /app/onboarding/personalized-body-stats
  - /app/onboarding/personalized-cycle
  - /app/onboarding/personalized-experience
  - /app/onboarding/personalized-goals
  - /app/onboarding/quick-body-stats
  - /app/onboarding/quick-goals
sources:
  - app/app/onboarding/
  - app/app/onboarding/setup-method.tsx
  - components/onboarding/
  - components/aiOnboarding/
  - utils/onboardingRoutes.ts
  - utils/aiOnboarding/
  - services/onboardingAnswersApply.ts
  - services/onboardingCompletion.ts
  - services/textReaderOffer.ts
  - services/quickSetup.ts
  - services/aiOnboardingTurn.ts
  - utils/onboardingTraining.ts
  - utils/applyTrainingSetup.ts
  - utils/healthProfilePrefill.ts
  - utils/quickBodyForm.ts
  - components/modals/RestoreConfirmationModal.tsx
  - components/onboarding/HealthPrefillCard.tsx
  - components/onboarding/QuickResultsMeta.tsx
  - components/onboarding/MoreSetupOptionsLink.tsx
  - components/onboarding/ChoiceChips.tsx
  - hooks/useNeedsSetup.ts
  - hooks/useSetupNudge.ts
  - hooks/useDisplayName.ts
  - services/guestUsername.ts
  - utils/setupNudge.ts
  - utils/calculationProfile.ts
  - utils/bodyLimits.ts
  - hooks/useBodyField.ts
  - components/BodyMeasureInput.tsx
  - components/modals/HeightPickerInput.tsx
tests:
  - utils/__tests__/onboardingRoutes.test.ts
  - utils/__tests__/onboardingTrainingFlow.test.ts
  - utils/__tests__/onboardingAiFlowWiring.test.ts
  - services/__tests__/onboardingAnswersApply.test.ts
  - services/__tests__/onboardingCompletion.test.ts
  - services/__tests__/textReaderOffer.test.ts
  - services/__tests__/aiOnboardingTurn.test.ts
  - components/onboarding/__tests__/birthdayOptional.dom.test.tsx
  - components/onboarding/__tests__/OnboardingScrollScaffold.dom.test.tsx
  - components/onboarding/__tests__/onboardingScrollCue.test.ts
  - utils/__tests__/onboardingCycleLayout.test.ts
  - hooks/__tests__/useNeedsSetup.test.ts
  - hooks/__tests__/useSetupNudge.test.ts
  - hooks/__tests__/useDisplayName.test.ts
  - services/__tests__/guestUsername.test.ts
  - utils/__tests__/setupNudge.test.ts
  - utils/__tests__/calculationProfile.test.ts
  - utils/__tests__/bodyLimits.test.ts
  - components/onboarding/__tests__/bodyStatsLimits.dom.test.tsx
  - components/onboarding/__tests__/SetupNudgeCard.dom.test.tsx
  - components/onboarding/__tests__/quickBodyStatsHealth.dom.test.tsx
  - components/onboarding/__tests__/musclogApiConsent.dom.test.tsx
  - components/aiOnboarding/__tests__/ReviewFieldEditor.dom.test.tsx
  - utils/__tests__/quickBodyForm.test.ts
testIds: [label-reader-continue, onboarding-focus-workout, onboarding-focus-nutrition, onboarding-focus-both, onboarding-skip-setup, onboarding-setup-failed, onboarding-setup-retry, setup-method-personalized, setup-method-quick, setup-method-ai, setup-nudge-finish, setup-nudge-dismiss, quick-health-prefill, quick-more-setup-options, results-health-source, results-edit-body-stats, results-assumed-gender, results-change-gender]
settings: [tracking_focus, setup_nudges_dismissed, guest_username]
gates: [isAiConfigured]
related: [label-scan, tracking-focus, home, navigation, ai-providers, on-device-ai, premium, cycle-tracking, data-management, whats-new]
runtime: [web]
---

# Onboarding

## Overview

A new install opens on the landing screen, which asks "What would you like to track?" (listed as Workouts & nutrition, Workouts, Nutrition: the default first), saves via `setTrackingFocus`, and goes straight into the first quick setup screen (`quick-goals` for `both` or `nutrition`, `quick-body-stats` for `workout`). From the "More setup options" link (`MoreSetupOptionsLink`) on that first quick screen — or "Finish setup" after skipping — `/app/onboarding/setup-method` offers Personalized, Quick, or AI setup (the step count for the focus is shown in the note under each option, for example "4 steps • …", not on the button: Quick 4/2/3, Personalized 11/9/9), or a person can import a backup/another phone from the landing header. Above the three focus choices, a full-width "Skip setup for now" button (the first button under the intro text) finishes onboarding straight away: it creates no user and no measurement, so nothing that needs body data is calculated. Body stats stay on every guided focus, and `services/onboardingCompletion.ts` (`finishOnboarding`) commits the final state.

## Availability

- Platforms: the same flow on Android, iOS and web.
- Landing demo seed: on web only, `/app/onboarding/landing?demoModeEnabled=true` seeds demo data and goes to Home (`utils/file.web.ts`). On native the seed is off (`utils/file.ts`).
- The landing screen's import actions are shown on the landing screen; the "from another phone" option is the optical transfer receiver.
- The label reader screen (`label-reader`) is shown on Android and iPhone and appears only when the person tracks nutrition, the phone has a camera and the reader has not been downloaded (`services/textReaderOffer.ts`). It is titled "Scan nutrition labels" on iPhone and "Read labels better" on Android, where the phone can already read labels. With an AI that reads photos set up (query `aiReadsPhotos`), its text says the reader helps that AI with labels.
- The Musclog AI step appears only while the free tier is available; Musclog Iron (premium) is offered only where the UI flag allows it.
- Onboarding ends by setting `onboardingCompleted`; until then the tabs are not reachable. Skipping sets it too, so every screen has to work with no user record: a calculation needs only the logged weight and height and reads gender, age, activity, experience and goal through `calculationProfile` (`utils/calculationProfile.ts`, defaults from `assumedProfile`), never from a user row.
- Age: the setup says "16 or older" on the landing screen. Birthday is optional; an unanswered birthday is not treated as an age.

## Sub-features

- `landing`: asks "What would you like to track?" ("Workouts", "Nutrition" or "Workouts & Nutrition") and navigates straight into the first quick screen (`quick-goals` for `both`/`nutrition`, `quick-body-stats` for `workout`), plus a top-left Language icon that opens the ten-language choice and changes the app language, header import actions ("Import data", "Import data from another phone"), "View terms" and "View privacy".
- `skip-setup`: `onboarding-skip-setup`, the full-width outline "Skip setup for now" button with a trailing arrow (transparent with a border, so quieter than the focus cards; it was a filled secondary button), the first button on the landing screen, above the three focus choices (it was a small text link, then a small button in the header row; the header row holds the top-left Language icon and the two import keys; a label that does not fit one line wraps to two), completes onboarding and opens Home with no profile and no welcome confetti (it spends the onboarding confetti activities first, `spendOnboardingCelebration` in `ConfettiInteractionsContext`, which Home's web effect would otherwise celebrate). It first stores a generated username (`guest_username`, `ensureGuestUsername`, the same generator as the default name of a new profile, for example `StrongLifter4821`), which Home's greeting and Profile show in place of a name (`useDisplayName`; "Guest" only if none is stored). Finishing setup gives the new profile that same name unless the person typed one (`initialUsername`). Home, the Food diary, Profile and the Progress calories-burned card then show a "Finish setup" action back to `/app/onboarding/setup-method` (`useNeedsSetup`).
- `setup-failed`: when the first-run data setup fails, the landing screen shows "Setup didn't finish. Reload Musclog and try again." (`onboarding-setup-failed`) with a "Try again" button (`onboarding-setup-retry`) that reloads the app, in place of the focus choices and "Skip setup for now"; the import actions are disabled. Source: `components/onboarding/LandingSetupFailed.tsx`.
- `setup-nudge`: after "Skip setup for now", an inline card (`SetupNudgeCard`, "Finish setup" or "Not now") asks for body data once something is tracked: food on the diary and Home, a workout on its summary and Home. It needs no user record. Intuitive eating leaves the food one out (`useSetupNudge` applies it, for every caller), so a tracked workout still shows the workout one. "Not now" covers everything tracked so far (`setup_nudges_dismissed`).
- `setup-method`: `/app/onboarding/setup-method` (`app/app/onboarding/setup-method.tsx`), reached from "More setup options" on the first quick screen or "Finish setup" after Skip, offers "Personalized setup", "Quick setup", and "Set up with AI". It reads the `focus` route param first, then the stored `tracking_focus`. Each option's note shows the step count from `onboardingScreens(method, focus)` (Quick 4/2/3; Personalized 11/9/9 for `both`/`workout`/`nutrition`), and the Personalized note depends on the focus (`onboarding.setupMethod.personalizedNote.both|workout|nutrition`).
- `quick-setup`: `['goals', 'bodyStats', 'results', 'firstWorkout']` — 4 steps for `both`, 2 for `workout` (`bodyStats`, `firstWorkout`), 3 for `nutrition` (`goals`, `bodyStats`, `results`). Units come from the device locale automatically (`SettingsService.getUnits()`); `quick-preferences` is deleted, and the AI step is removed from quick setup.
- `personalized-setup`: keeps `personalized-preferences`, `training-setup`, experience, goals, body stats, cycle question/setup, the AI step, coach persona, nutrition results and first workout; up to 11 steps (`both`) or 9 (`workout`/`nutrition`).
- `ai-setup`: AI setup chat or a guided review (`ai-chat`, `ai-review`, `ai-provider`, `ai-external`); the answers are applied only after review.
- `on-device-ai`: downloading or choosing the on-device model during personalized setup.
- `import`: restore a backup on the landing screen ("Import data"); optical import from another phone.
- `label-reader`: after the last step of a setup that ends through `finishOnboarding`, before the screen it would have opened. It offers to download one of two label readers (about 40 MB or 16 MB) or import its files, with Continue ("Not now" while nothing was started, "Continue while it downloads" during a download; testID `label-reader-continue`). It is not part of the step count, and the download keeps running after it. See [label-scan](label-scan.md).
- `training-setup`: in personalized setup (`mode=personalized`), captures where the person trains (`gym`, `home`, `minimal`), days per week, load suggestions and optional comeback state (`applyTrainingSetup(training, focus)` on acceptance in `nutrition-goals-results.tsx`). Quick setup instead collects location and experience as chips on `first-workout.tsx`.

Quick setup, in order (`quick-goals` → `quick-body-stats` → `nutrition-goals-results` → `first-workout`):
1. `quick-goals` (skipped on `workout`): fitness focus and weight goal; shows "More setup options" (`MoreSetupOptionsLink`) to reach `setup-method`.
2. `quick-body-stats` (always kept): weight, height, and gender chips (`ChoiceChips`, hidden when Health supplies gender), plus a "Use Apple Health / Health Connect" card (`HealthPrefillCard`) when Health is available (shows "More setup options" when `workout` is the focus). Birthday and body-fat controls are hidden (stored when Health provides them). Auto-advances without tapping Continue (unless `?edit=true`) when Health provides a recent weight (`<= 90` days) and height inside `bodyLimits` and age `>= 16` (or no DOB). Untouched Health values preserve `externalId` and measured date (`toQuickBodyProfileInput` in `utils/quickBodyForm.ts`) to prevent write-back and duplicate weigh-ins. Values the app already stores are not saved again when left untouched, a typed value replaces today's entry, and with `?edit=true` Continue goes back to the results screen.
3. `nutrition-goals-results` (skipped on `workout`): the calculated plan (`buildQuickNutritionPlan`), accepted or adjusted (`nutrition-goals` opens to adjust it). Under the health disclaimer, "See sources" opens the research behind the figures (see [nutrition-goals](nutrition-goals.md)). Shows a Health source line with Edit back to `quick-body-stats?edit=true` (`QuickResultsMeta`), and when no gender was chosen (the quick setup data holds none), a "Calculated as: other, Change" row opening a gender sheet that updates the profile and re-runs `buildQuickNutritionPlan`. `resolveResultsCompletion` routes quick directly to `firstWorkout` (for `both`) or `/app` (for `nutrition`).
4. `first-workout` (skipped on `nutrition`): in quick mode (`mode=quick` with no `TRAINING_SETUP_DATA`), shows location (`gym`/`home`/`minimal`) and experience (`beginner`/`intermediate`/`advanced`) chip rows (`QuickTrainingChips`, defaulting to `gym` / `3` days / `suggest` / `beginner`). Under the plan card, "Review exercises" opens the plan review (change, swap or remove exercises, use "Add exercise" within a workout or "Add workout" to name a workout and choose its first exercise; "Add plan" saves the edited plan once it has an exercise). Creates the gym and saves experience only on "Add plan" or "Start empty" ("Not now" creates nothing), and skips setting `HEALTH_CONNECT_PROMPT_PENDING` when Health sync is already enabled. Then Home or the workout route.

Personalized setup, in order (11 steps on the longest path): `personalized-preferences` (1) → `training-setup` (2) → `personalized-experience` (3) → `personalized-goals` (4) → `personalized-body-stats` (5) → `personalized-cycle` (6, asks whether to track bleeding or symptoms, or skip) → `cycle-setup` (7, only when tracking was chosen) → the AI step (8: `on-device-ai`, `on-device-ai-options` or `musclog-api`, one step over up to three screens; skipped when a provider was already set up in AI setup) → `coach-persona` (9, skipped after on-device AI is chosen) → `nutrition-goals-results` (10) → `first-workout` (11). The bar counts the screens on the path the person is on, so skipping cycle setup, the AI step or the coach question shortens the total from the cycle question on (for example 10 or 9) and the numbers stay consecutive (`onboardingProgress` in `utils/onboardingRoutes.ts`, with `routeAfter` choosing the next screen from the same screen lists; the total travels in the `quickTotal` query parameter, also through "Adjust goals manually").

AI setup: `ai-setup` (landing "AI setup") opens `ai-provider` (choose a provider) when no provider is set, otherwise `ai-chat` (answer questions), or `ai-external` (copy the instructions to ChatGPT or Claude and paste the reply). `ai-chat` and `ai-external` both reach `ai-review`, where the summary is applied only when accepted.

On-device AI: `on-device-ai-options` offers the choices, by device, of Apple's on-device model, a downloaded Musclog model, or later (`on-device-ai` is the download step that follows the choice).

## User navigation

- The landing screen is the first route. Each setup option is a button with the visible label above.
- Each guided step has Back and Next (`onboarding.back`, `onboarding.next`) and a Skip where the step allows it (`onboarding.skip`).
- Step counts appear in the route query (`quickStep` / `quickTotal`).
- Leaving mid-setup: the AI setup keeps its own saved draft (`AI_ONBOARDING_DRAFT`); the guided steps' resume behavior was not confirmed from source.
- Terms and privacy: "View terms" and "View privacy" on the landing screen.
- A screen taller than the phone shows a "more below" cue (a fade and a chevron above the Continue button, label `common.a11y.scrollDown`) until the person reaches the end; tapping the chevron scrolls to the end. A screen that fits shows none.

## User journeys

1. Quick setup. Landing → pick focus → straight into the first quick screen (`quick-goals` or `quick-body-stats`, 4 steps for both, 2 for workout, 3 for nutrition) → guided steps → `finishOnboarding` → Home (or `first-workout` → Home).
2. Personalized setup. Landing → pick focus → "More setup options" → `/app/onboarding/setup-method` → "Personalized setup" (11 steps for both, 9 for workout or nutrition) → guided steps → `finishOnboarding` → Home. On a `workout` focus, `first-workout.tsx` calls `finishOnboarding` directly before navigating.
3. AI setup. Landing → "AI setup" → the chat asks questions; review the summary; apply. Nothing is saved until the review is accepted.
4. Restore from a backup. Landing → "Import data" → "Confirm import" (type the passphrase if the backup is encrypted; no replace warning or authentication, since a fresh install has nothing to lose) → "Confirm" → pick the backup. A damaged backup first shows what will be missing ([data-management](data-management.md), `damaged-backup`). On success the app opens Home with the restored data.
5. Demo data (web). Open `/app/onboarding/landing?demoModeEnabled=true`: demo data is seeded and Home opens.
6. Skip AI. Choose no AI in the Musclog AI step (the three choices are Musclog Iron, the free tier, or no AI): the rest of Musclog works without AI. Choosing the free tier opens the shared consent dialog (`AiProviderConsentModal` via `useAiConsentGate`) on Continue with the 18+ age check, consent record and accuracy notice.
7. Recovery. A failed import shows an error and should leave the current data in place; the backup is read before any wipe (per AGENTS.md; not run here).
8. Skip setup. Landing → "Skip setup for now" → Home. The summary card says to add your details and offers "Finish setup"; the Food diary shows what was eaten without targets; Home and Profile show the generated username (for example `StrongLifter4821`). Logging food, workouts and notes works. Suggested workout loads assume the values in `data/rules/training.json` → `assumedProfile` and age 30, and the app does not say so. Logging a weight and a height by hand (Profile → body metrics) is enough for targets, the formula TDEE, calories burned and the workout energy estimate to appear, calculated with the same assumed values.

## Programmatic interaction

- Routes: `/app/onboarding/landing`, `/app/onboarding/setup-method`, and the step routes named in the frontmatter (`/app/onboarding/<step>`). Query parameters `quickStep`, `quickTotal`, `nextRoute`, `mode` carry the setup state.
- Stable test ids: `onboarding-focus-workout`, `onboarding-focus-nutrition`, `onboarding-focus-both` on `landing.tsx`; `setup-method-personalized`, `setup-method-quick`, `setup-method-ai` on `setup-method.tsx`. Other screens lack test ids; locate controls by visible text from `lang/locales/en-us/onboarding.json`.
- Web demo seed: `?demoModeEnabled=true` (see journey 5).
- The nudge cards are `setup-nudge-food` and `setup-nudge-workout`, with `setup-nudge-finish` and `setup-nudge-dismiss` inside.

## Verification

- After "Quick setup" completes, Home opens and the profile, goals and first gym exist (check Profile and Settings).
- After restoring a backup, the data from the backup is visible and onboarding is marked complete.
- Reloading mid-setup on web returns to the same step.
- After "Skip setup for now", log one food: the diary and Home show the card, and "Not now" removes it from both. Finish a free workout: its summary shows the workout card.
- AI setup: the review shows what will be saved; cancelling leaves no answers applied.
- On a short phone or at large text, each setup screen that overflows (for example `training-setup`) shows the "more below" cue until scrolled to the end, and the last card is never left under the Continue button.
- Platform differences: optical import and the on-device AI step depend on the device; the web build does not offer the on-device model.

## Implementation references

- Screens: `app/app/onboarding/landing.tsx`, `setup-method.tsx`, `quick-*.tsx`, `personalized-*.tsx`, `training-setup.tsx`, `nutrition-goals*.tsx`, `first-workout.tsx`, `ai-*.tsx`, `on-device-ai*.tsx`, `musclog-api.tsx`, `coach-persona.tsx`, `cycle-setup.tsx`, `health-connect.tsx`.
- Label reader offer: `app/app/onboarding/label-reader.tsx`, `services/textReaderOffer.ts`.
- Routes and step numbers: `utils/onboardingRoutes.ts` (`onboardingScreens`, `onboardingStepCount`, `onboardingProgress`, `onboardingRoute`, `routeAfter`, `routeAfterCycleQuestion`, `toHref`).
- Apply and completion: `services/onboardingCompletion.ts` (`finishOnboarding` for setup and `saveAcceptedNutritionPlan` for an explicit Profile update), `services/quickSetup.ts` (`saveQuickBodyProfile`, `buildQuickNutritionPlan`, `changeQuickGender`), `services/onboardingAnswersApply.ts`, `utils/applyTrainingSetup.ts`, `utils/onboardingTraining.ts`, `utils/healthProfilePrefill.ts`, `utils/quickBodyForm.ts`.
- AI setup: `utils/aiOnboarding/` (contract, prompts, draft storage), `services/aiOnboardingTurn.ts`.
- Components: `components/onboarding/` (choice cards, `OnboardingChoiceScaffold`, `HealthPrefillCard`, `QuickResultsMeta`, `MoreSetupOptionsLink`, `ChoiceChips`, `QuickTrainingChips`), `components/BodyMeasureInput.tsx` and `components/aiOnboarding/` (AI setup review and chat pieces).
- Scrolling and the "more below" cue: `components/onboarding/OnboardingScrollScaffold.tsx` is the one shell for every onboarding screen with a scroller and a pinned footer: header, scroller (keyboard-aware on request), footer measured through `onHeightChange`, the cue drawn over the scroller above the footer, and `overlays` for modals. `landing.tsx`, `health-connect.tsx` and `musclog-api.tsx` wire `useScrollFade` themselves.

## Gotchas

- Intended: onboarding answers are applied only after the nutrition plan or the AI review is accepted.
- Intended: the AI setup transcript is kept apart from the coach's chat history.
- Intended: birthday is optional; a missing birthday is never shown as an age. The calculations assume 30 and no screen says so.
- Intended: a new onboarding screen that scrolls goes through `OnboardingScrollScaffold`; `components/onboarding/__tests__/onboardingScrollCue.test.ts` fails on a screen that renders its own scroller without the cue. The bottom clearance is the measured footer height plus a gap, never a guessed `paddingBottom`.
- Observed: `personalized-body-stats` and `quick-body-stats` render `HeightPickerModal` beside `DatePickerModal`; ESLint warns `local/no-sibling-modals` (present before the scaffold change).
- Intended: the personalized progress bar shows 11 segments until the cycle question, then shrinks to the real path length; the landing label "11 steps" is the longest path.
- Observed: the order of quick-setup steps and the personalized step numbering were read from the step routes and the routes tests and not run on a device.
- The "Anonymous bug report" switch is in Settings → Tracking preferences → Privacy & diagnostics (`AdvancedSettingsModal`; the "Backups and data" row is a different screen). The privacy policy (`website.privacy.sections.crashReports.content`, every locale) names the same one; `utils/__tests__/crashReportSettingsPath.test.ts` pins it. The landing screen says nothing about crash reports.
- Intended: save or continue failures on guided onboarding steps surface an error snackbar and stay on the step.
- Intended: on web, first-run seeding waits for the browser database to finish saving (`waitForWebDatabaseIdle`) before it resets, so "Skip setup for now" no longer hangs with "another operation is already in progress".
- Intended: the height field on the body-stats screens shows the required asterisk and `aria-required` in imperial units too, like metric.

## Verification status

- Source: read for the landing screen, the step routes and the apply services.
- Tests: route, training-flow, completion (`onboardingCompletion.test.ts`), AI-wiring and apply tests exist; no test drives the full setup on a device.
- Runtime: 2026-12-16, web dev server: "Set up later" (the label then), the food and workout cards, "Not now", and "Finish setup" through quick setup to Home. Later the same day on web: the filled "Set up later" button in English, Spanish, German, Russian and Polish at 360 px (and English in dark), then skipping showed the generated username as Profile's name and its initial on Home. The new profile keeping that name after "Finish setup" is covered by unit tests only. Later the same day on web, after the button moved above the focus choices and was renamed: it rendered on one line in nine languages and on two in French (since shortened) at 360×780, in English at 390×844 and in French at 360×640, where it is on the first screen; earlier positions (header row, then under the choices) were also rendered, in a dark scheme and at 320 px. Tapping it in its final place and the Retro skin were not exercised. Later the same day on web, as an outline button with a trailing arrow: it fit one line in nine languages at 360 px and two in German (also Russian at 320 px, with the arrow kept at the right), in a dark scheme and English in light; the tap and the Retro skin were still not exercised (Retro draws outline and secondary identically, `getButtonSkinLook`). Other setups and native not exercised. Web, 2026-12-23: after the landing screen had loaded, "Review exercises" on the quick first-workout step opened the three-day plan; nothing was saved from it.
