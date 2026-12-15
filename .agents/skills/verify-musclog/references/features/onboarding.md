---
id: onboarding
title: Onboarding
summary: "First-run setup on the landing screen: a quick or personalized guided setup, an AI-assisted setup, or importing an existing backup or another phone's data."
area: shell
platforms: [android, ios, web]
status: shipped
keywords: [setup, first run, welcome, get started, import, quick setup, personalized setup]
routes:
  - /app/onboarding/landing
  - /app/onboarding/setup-method
  - /app/onboarding/quick-preferences
  - /app/onboarding/personalized-preferences
  - /app/onboarding/training-setup
  - /app/onboarding/ai-setup
  - /app/onboarding/ai-chat
  - /app/onboarding/ai-external
  - /app/onboarding/ai-provider
  - /app/onboarding/ai-review
  - /app/onboarding/coach-persona
  - /app/onboarding/first-workout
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
  - services/aiOnboardingTurn.ts
  - utils/onboardingTraining.ts
  - utils/applyTrainingSetup.ts
tests:
  - utils/__tests__/onboardingRoutes.test.ts
  - utils/__tests__/onboardingTrainingFlow.test.ts
  - utils/__tests__/onboardingAiFlowWiring.test.ts
  - services/__tests__/onboardingAnswersApply.test.ts
  - services/__tests__/onboardingCompletion.test.ts
  - services/__tests__/aiOnboardingTurn.test.ts
  - components/onboarding/__tests__/birthdayOptional.dom.test.tsx
  - components/onboarding/__tests__/OnboardingScrollScaffold.dom.test.tsx
  - components/onboarding/__tests__/onboardingScrollCue.test.ts
  - utils/__tests__/onboardingCycleLayout.test.ts
testIds: [onboarding-focus-workout, onboarding-focus-nutrition, onboarding-focus-both, setup-method-personalized, setup-method-quick, setup-method-ai]
settings: [tracking_focus]
gates: [isAiConfigured]
related: [tracking-focus, home, navigation, ai-providers, on-device-ai, premium, cycle-tracking, data-management, whats-new]
runtime: []
---

# Onboarding

## Overview

A new install opens on the landing screen, which asks "What would you like to track?" (listed as Workouts & nutrition, Workouts, Nutrition: the default first), saves via `setTrackingFocus`, and navigates to `/app/onboarding/setup-method`. From there a person chooses Personalized, Quick, or AI setup (the step count for the focus is shown in the note under each option, for example "9 steps • …", not on the button: Quick 7/5/5, Personalized 11/9/9), or imports a backup/another phone from the landing header. Body stats stay on every guided focus, and `services/onboardingCompletion.ts` (`finishOnboarding`) commits the final state.

## Availability

- Platforms: the same flow on Android, iOS and web.
- Landing demo seed: on web only, `/app/onboarding/landing?demoModeEnabled=true` seeds demo data and goes to Home (`utils/file.web.ts`). On native the seed is off (`utils/file.ts`).
- The landing screen's import actions are shown on the landing screen; the "from another phone" option is the optical transfer receiver.
- The Musclog AI step appears only while the free tier is available; Musclog Iron (premium) is offered only where the UI flag allows it.
- Onboarding ends by setting `onboardingCompleted`; until then the tabs are not reachable.
- Age: the setup says "16 or older" on the landing screen. Birthday is optional; an unanswered birthday is not treated as an age.

## Sub-features

- `landing`: asks "What would you like to track?" ("Workouts", "Nutrition" or "Workouts & Nutrition"), plus header import actions ("Import data", "Import data from another phone"), "View terms", "View privacy", and the anonymous crash-reports notice (`onboarding.landing.crashReports`, filled from live Settings labels).
- `setup-method`: `/app/onboarding/setup-method` (`app/app/onboarding/setup-method.tsx`) offers "Personalized setup", "Quick setup", and "Set up with AI". It reads the `focus` route param first, then the stored `tracking_focus`. Each option's note shows the step count from `onboardingScreens(method, focus)` (Quick 7/5/5; Personalized 11/9/9 for `both`/`workout`/`nutrition`), and the Personalized note depends on the focus (`onboarding.setupMethod.personalizedNote.both|workout|nutrition`).
- `quick-setup`: preferences, training setup, goals (skipped on `workout`), body stats (always kept), AI step, nutrition results (skipped on `workout`), first workout (skipped on `nutrition`).
- `personalized-setup`: the quick path plus experience, cycle question/setup, AI step, and coach persona; up to 11 steps (`both`) or 9 (`workout`/`nutrition`).
- `ai-setup`: AI setup chat or a guided review (`ai-chat`, `ai-review`, `ai-provider`, `ai-external`); the answers are applied only after review.
- `on-device-ai`: downloading or choosing the on-device model during setup.
- `import`: restore a backup on the landing screen ("Import data"); optical import from another phone.
- `training-setup`: where the person trains (gym, home, minimal) and starts the first gym and workout (`applyTrainingSetup(training, focus)`, starting comeback with `track: focus` when coming back).

Quick setup, in order (`quick-preferences` → `training-setup` → `quick-goals` → `quick-body-stats` → AI step → `nutrition-goals-results` → `first-workout`):
1. `quick-preferences`: units and the basics.
2. `training-setup` (quick step 2 of 7): where the person trains.
3. `quick-goals`: the goal.
4. `quick-body-stats`: body stats; then the AI step (`on-device-ai`, then `musclog-api` or `on-device-ai-options`) when it is offered.
5. `nutrition-goals-results`: the calculated plan, accepted or adjusted (`nutrition-goals` opens to adjust it).
6. `first-workout`: the starter workout, then Home.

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

1. Quick setup. Landing → pick focus → `/app/onboarding/setup-method` → "Quick setup" (7 steps for both, 5 for workout or nutrition) → guided steps → `finishOnboarding` → Home.
2. Personalized setup. Landing → pick focus → `/app/onboarding/setup-method` → "Personalized setup" (11 steps for both, 9 for workout or nutrition) → guided steps → `finishOnboarding` → Home. On a `workout` focus, `first-workout.tsx` calls `finishOnboarding` directly before navigating.
3. AI setup. Landing → "AI setup" → the chat asks questions; review the summary; apply. Nothing is saved until the review is accepted.
4. Restore from a backup. Landing → "Import data", pick the backup (and enter its passphrase if it is encrypted). On success the app opens Home with the restored data.
5. Demo data (web). Open `/app/onboarding/landing?demoModeEnabled=true`: demo data is seeded and Home opens.
6. Skip AI. Choose no AI in the Musclog AI step (the three choices are Musclog Iron, the free tier, or no AI): the rest of Musclog works without AI.
7. Recovery. A failed import shows an error and should leave the current data in place; the backup is read before any wipe (per AGENTS.md; not run here).

## Programmatic interaction

- Routes: `/app/onboarding/landing`, `/app/onboarding/setup-method`, and the step routes named in the frontmatter (`/app/onboarding/<step>`). Query parameters `quickStep`, `quickTotal`, `nextRoute`, `mode` carry the setup state.
- Stable test ids: `onboarding-focus-workout`, `onboarding-focus-nutrition`, `onboarding-focus-both` on `landing.tsx`; `setup-method-personalized`, `setup-method-quick`, `setup-method-ai` on `setup-method.tsx`. Other screens lack test ids; locate controls by visible text from `lang/locales/en-us/onboarding.json`.
- Web demo seed: `?demoModeEnabled=true` (see journey 5).

## Verification

- After "Quick setup" completes, Home opens and the profile, goals and first gym exist (check Profile and Settings).
- After restoring a backup, the data from the backup is visible and onboarding is marked complete.
- Reloading mid-setup on web returns to the same step.
- AI setup: the review shows what will be saved; cancelling leaves no answers applied.
- On a short phone or at large text, each setup screen that overflows (for example `training-setup`) shows the "more below" cue until scrolled to the end, and the last card is never left under the Continue button.
- Platform differences: optical import and the on-device AI step depend on the device; the web build does not offer the on-device model.

## Implementation references

- Screens: `app/app/onboarding/landing.tsx`, `setup-method.tsx`, `quick-*.tsx`, `personalized-*.tsx`, `training-setup.tsx`, `nutrition-goals*.tsx`, `first-workout.tsx`, `ai-*.tsx`, `on-device-ai*.tsx`, `musclog-api.tsx`, `coach-persona.tsx`, `cycle-setup.tsx`, `health-connect.tsx`.
- Routes and step numbers: `utils/onboardingRoutes.ts` (`onboardingScreens`, `onboardingStepCount`, `onboardingProgress`, `onboardingRoute`, `routeAfter`, `routeAfterCycleQuestion`, `toHref`).
- Apply and completion: `services/onboardingCompletion.ts` (`finishOnboarding` for setup and `saveAcceptedNutritionPlan` for an explicit Profile update), `services/onboardingAnswersApply.ts`, `utils/applyTrainingSetup.ts`, `utils/onboardingTraining.ts`.
- AI setup: `utils/aiOnboarding/` (contract, prompts, draft storage), `services/aiOnboardingTurn.ts`.
- Components: `components/onboarding/` (choice cards, `OnboardingChoiceScaffold`) and `components/aiOnboarding/` (AI setup review and chat pieces).
- Scrolling and the "more below" cue: `components/onboarding/OnboardingScrollScaffold.tsx` is the one shell for every onboarding screen with a scroller and a pinned footer: header, scroller (keyboard-aware on request), footer measured through `onHeightChange`, the cue drawn over the scroller above the footer, and `overlays` for modals. `landing.tsx`, `health-connect.tsx` and `musclog-api.tsx` wire `useScrollFade` themselves.

## Gotchas

- Intended: onboarding answers are applied only after the nutrition plan or the AI review is accepted.
- Intended: the AI setup transcript is kept apart from the coach's chat history.
- Intended: birthday is optional; a missing birthday is not treated as an age.
- Intended: a new onboarding screen that scrolls goes through `OnboardingScrollScaffold`; `components/onboarding/__tests__/onboardingScrollCue.test.ts` fails on a screen that renders its own scroller without the cue. The bottom clearance is the measured footer height plus a gap, never a guessed `paddingBottom`.
- Observed: `personalized-body-stats` and `quick-body-stats` render `HeightPickerModal` beside `DatePickerModal`; ESLint warns `local/no-sibling-modals` (present before the scaffold change).
- Intended: the personalized progress bar shows 11 segments until the cycle question, then shrinks to the real path length; the landing label "11 steps" is the longest path.
- Observed: the order of quick-setup steps and the personalized step numbering were read from the step routes and the routes tests and not run on a device.
- The "Anonymous bug report" switch is in Settings → Tracking preferences → Privacy & diagnostics (`AdvancedSettingsModal`; the "Backups and data" row is a different screen). The landing notice names the screen from the live labels, and the privacy policy (`website.privacy.sections.crashReports.content`, every locale) names the same one; `utils/__tests__/landingCrashReportNotice.test.ts` pins both.

## Verification status

- Source: read for the landing screen, the step routes and the apply services.
- Tests: route, training-flow, completion (`onboardingCompletion.test.ts`), AI-wiring and apply tests exist; no test drives the full setup on a device.
- Runtime: not exercised.
