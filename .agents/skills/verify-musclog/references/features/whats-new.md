---
id: whats-new
title: What's new
summary: A short tour of changes that opens once after an upgrade, can be replayed from Settings, and is driven by version-named release files.
area: shell
platforms: [android, ios, web]
status: shipped
keywords: [changelog, release notes, tour, upgrade, announcement]
routes:
  - /app/test/debug
sources:
  - components/whatsNew/
  - data/whatsNew/
  - utils/whatsNew/
  - components/cards/WhatsNewCard.tsx
  - hooks/useWhatsNewAutoFlow.ts
  - hooks/useThemePreview.ts
  - app/app/test/debug.tsx
tests:
  - utils/__tests__/whatsNewFlow.test.ts
  - utils/__tests__/whatsNewContext.test.ts
  - utils/__tests__/whatsNewSchema.test.ts
  - utils/__tests__/whatsNewStorage.test.ts
  - utils/__tests__/whatsNewVersion.test.ts
  - utils/__tests__/whatsNewPageSwipe.test.ts
  - utils/__tests__/whatsNewSettingIO.test.ts
  - data/__tests__/whatsNewReleases.test.ts
  - hooks/__tests__/useWhatsNewAutoFlow.test.ts
  - components/cards/__tests__/WhatsNewCard.dom.test.tsx
  - hooks/__tests__/whatsNewModal.test.ts
  - components/whatsNew/__tests__/WhatsNewPhrases.dom.test.tsx
  - components/whatsNew/__tests__/WhatsNewThemePreview.dom.test.tsx
  - hooks/__tests__/useThemePreview.dom.test.ts
settings: [tracking_focus, theme_plated, theme_background]
related: [label-scan, tracking-focus, home, settings, onboarding, premium, appearance, meal-prep, musclog-cloud]
runtime: []
---

# What's new

## Overview

After an app update, Musclog shows a short tour of what changed: an intro page and one page per feature, with buttons to try the feature or skip. The tour is built from one JSON file per release. A person can replay the newest release from Settings at any time without changing what was seen.

## Availability

- Platforms: the tour is the same modal on Android, iOS and web.
- The automatic tour runs only on Home, once per JavaScript session, after the database is ready and onboarding is complete. It is not shown while Home is unfocused or in a session that started the camera from the widget (`components/camera/CameraLaunch.tsx`).
- The stored record is the version the person has seen through (`whatsNewSeenThroughVersion`). It only moves forward.
- A page may be gated by a condition: `cycleTracking` (cycle tracking on), `premium` (`isPremiumUiEnabled()`, see [premium](premium.md)) or `dietBalance` (food tracking on and intuitive eating off, so the Diet Balance card can show; the Settings replay also leaves it out while the nutrition area is locked) or `cloud` (`isCloudAvailable()`, see [musclog-cloud](musclog-cloud.md)) or `labelScanWithoutAi` (Android or iOS with a camera, food tracking on, a text reader on the phone, and no AI provider set up, the free tier and on-device AI included; see [label-scan](label-scan.md)) or `labelReaderMissing` (iPhone with a camera, food tracking on and no label reader yet, with or without AI). A gated page is left out when its condition does not hold.
- Experimental status: none. Release content is data; no separate release-note screen exists.

## Sub-features

- `auto-tour`: the tour after an upgrade, shown on Home.
- `replay`: Settings → "What's new" card (subtitle "Revisit the latest features and preferences") shows the newest release again without changing the stored record. Its conditions are read when the card is tapped, by the same `utils/whatsNew/context.ts` the tour after an upgrade uses.
- `intro-page`: a release's first page, with the title "What's new in Musclog" when the tour has several releases.
- `feature-pages`: one page per feature with an icon, Loggy pose, phrases, steps, choice blocks, or a hero banner. Release `2.20.16` (`data/whatsNew/2.20.16.json`) introduces Tracking focus with an `info` block and a `choice` block bound to `trackingFocus`. Each choice option has a description of what changes for that focus, and Nutrition uses the `utensils` icon (`WHATS_NEW_ICONS` in `utils/whatsNew/catalog.ts`, drawn by `components/whatsNew/whatsNewIcons.ts`). The page text names Settings → Appearance and home → What you track. Release `2.20.19` (`data/whatsNew/2.20.19.json`) adds the `themeStyle` page with an `info` block and two boolean `choice` blocks bound to `themePlated` and `themeBackground`, toggling the plated card style and patterned background.
- `theme-preview`: the Retro Dark page (2.20.2) shows a poster drawn in Retro Dark whatever theme is active, with a "Try the Retro Dark theme" switch. On changes the app's theme at once; off restores the theme used before, remembered across tour replays and restarts, or System when none was remembered. The launcher icon changes once, when the tour is closed with a different theme than it opened with.
- `actions`: a page button can open a screen or a sheet (for example a Supporter or workout import sheet). Release `2.22.2` (`data/whatsNew/2.22.2.json`) introduces Meal planning on two pages: `mealPlanning` (an `info` block, a primary "Open food" button on the `openFood` route action, and a `featureList` of planning days, tracking batches and shopping from cooks) and `mealIdeas` (suggestions, meal budgets and the ChatGPT or Claude hand-off). The button opens Food by route rather than the planner in place, so the nutrition lock still covers it; see [meal-prep](meal-prep.md). The third page, `foodQuickActions`, shows noninteractive examples of Scan barcode, Search food, and My meals in the active theme, and describes configuring them in Settings → Food and nutrition → Food diary; see [food-logging](food-logging.md). Release `2.22.18` (`data/whatsNew/2.22.18.json`) has one page, `allInOneCamera`, with the All-in-one camera `choice` block bound to `allInOneCamera` (off on an upgraded install until switched on; the same setting as "All-in-one camera" in Settings → Food and nutrition).
- `cloud-page`: release `2.25.0` (`data/whatsNew/2.25.0.json`) has one page, gated by `cloud`, whose "See Musclog Cloud" button opens `CloudSettingsModal` inside the tour through the `openCloud` action.
- `label-scan-page`: release `2.24.10` (`data/whatsNew/2.24.10.json`) has one banner page, gated by `labelScanWithoutAi`, whose "Try label scan" button closes the tour and opens the camera in label mode (`openLabelScan`, route `/app/camera?mode=label`).
- `label-reader-page`: release `2.24.11` (`data/whatsNew/2.24.11.json`) has one banner page, gated by `labelReaderMissing`, whose "Set up label reader" button opens the label reader sheet inside the tour (`openLabelReader`, `TextReaderSettingsModal`). A Settings replay keeps the pages it opened with, so the tour stays when the download finishes.
- `debug`: Debug page → "What's new" section to show the record, clear it, set it, or preview a release.

## User navigation

- Automatic: open Home after an update. The tour's buttons are "Next", "Back", "Skip for now" (first page) and "Done" (last page). Closing with X or Back saves the record.
- Swipe: drag a page left for the next one and right for the previous one (at least 40 px, more sideways than up or down). It stops at the first and last page and never closes the tour; vertical scrolling is unaffected. It is off for a single-page tour, while a sheet opened from a page is showing and while a save or close is in progress. The buttons stay, so a swipe is never the only way to move.
- Replay: Settings → "What's new" card.
- Debug: the debug page (`/app/test/debug`) → "What's new" section with "Clear record (simulate upgrade)", "Set seen-through version", "Preview release {{version}}". The debug route is a development route.
- Single-page tours show "Not now" under the page's primary button, and "Done" once it has been opened.

## User journeys

1. Upgrade tour. Install a newer version that carries a release file, open the app and reach Home: the tour opens over Home. Tap "Next" through the pages, then "Done". Reopen Home: the tour does not return.
2. Swipe. On the intro page drag left: the first feature page opens. Drag right: the previous page returns. Dragging right on the intro, or left on the last page, does nothing and the tour stays open.
3. Skip. On any page tap "Skip for now": the tour closes and the record is saved, so the tour does not return.
4. Replay. Settings → "What's new": the newest release tour opens. Closing it leaves the stored record unchanged.
5. Page action. On a feature page with an action button (for example opening a sheet), the sheet opens inside the tour; closing it returns to the page.
6. Theme preview. On the Retro Dark page turn "Try the Retro Dark theme" on: the whole app switches to Retro Dark. Turn it off: the previous theme returns. Closing with it on keeps Retro Dark.
7. Failure. If saving the choice fails, the tour shows "Couldn't save this choice. Please try again." with a retry.
8. Debug reset. Debug page → "Clear record (simulate upgrade)", then reopen Home: the tour opens again.

## Programmatic interaction

- Debug route: `/app/test/debug` (development or screenshot builds only). Its What's new section is `components/whatsNew/WhatsNewDebugSection.tsx`.
- Visible labels come from `lang/locales/en-us/whatsNew.json`: "What's new", "Next", "Back", "Done", "Skip for now", "Not now", "Try again".
- Stable test ids were not found in the whats-new components; locate by visible text.
- Existing automation: `tests/layoutAudit/flows/whatsNew.ts` walks the tour on Home page by page and then the Settings replay.

## Verification

- After a version upgrade (or after "Clear record" in debug), reaching Home shows the tour once.
- After finishing or skipping, the stored `whatsNewSeenThroughVersion` equals the newest shown release version, and the tour does not reopen on the next launch.
- Settings replay does not change the stored record.
- A release with a gated page (premium, cycle tracking, Musclog Cloud) hides that page when the condition is false.
- On the Retro Dark page, the switch state matches the theme in Settings → Appearance and home → Appearance.
- Dragging a page sideways changes the page as described under User navigation, and a short or mostly vertical drag does not.
- Tests cover the flow, schema, storage, version rules, the theme switch, swipe paging and modal behavior (see the frontmatter list).

## Implementation references

- Modal and pages: `components/whatsNew/WhatsNewModal.tsx`, `components/whatsNew/WhatsNewIntro.tsx`, `components/whatsNew/WhatsNewBlockView.tsx`, `components/whatsNew/WhatsNewHero.tsx`, `components/whatsNew/WhatsNewPhrases.tsx`, `components/whatsNew/WhatsNewSteps.tsx`, `components/whatsNew/WhatsNewThemePreview.tsx` with `hooks/useThemePreview.ts`.
- Auto prompt: `components/whatsNew/WhatsNewAutoPrompt.tsx`, `hooks/useWhatsNewAutoFlow.ts`.
- Settings replay: `components/cards/WhatsNewCard.tsx` (rendered in `app/app/(tabs)/settings.tsx`).
- Releases: `data/whatsNew/releases.ts` (explicit imports), one JSON per release including `data/whatsNew/2.20.16.json` (`trackingFocus` page), `data/whatsNew/2.20.19.json` (`themeStyle` page with `themePlated` and `themeBackground` boolean toggles) `data/whatsNew/2.22.2.json` (`mealPlanning`, `mealIdeas` and `foodQuickActions` pages) and `data/whatsNew/2.23.11.json` (`dietBalance` page).
- Flow and rules: `utils/whatsNew/flow.ts` (selection, single-page tours), `utils/whatsNew/schema.ts`, `utils/whatsNew/storage.ts`, `utils/whatsNew/version.ts`, `utils/whatsNew/pageSwipe.ts` (swipe distance and direction rule, used by the pan in `WhatsNewModal.tsx`), `utils/whatsNew/catalog.ts` (`trackingFocus`, `themePlated`, `themeBackground` settings), `utils/whatsNew/settingIO.ts` (`trackingFocus` delegating to `setTrackingFocus`, `themePlated` and `themeBackground` backed by `SETTINGS.themePlated` / `SETTINGS.themeBackground` and `changeThemeAnimated`, `navCenterAction` reading `'auto'` as `'camera'`), `utils/whatsNew/context.ts`, `utils/whatsNew/buildContext.ts`, `utils/offersLabelReader.ts`.
- Debug: `app/app/test/debug.tsx`, `components/whatsNew/WhatsNewDebugSection.tsx`.

## Gotchas

- Intended: the record is "seen through this version" and never moves backward, including on downgrades.
- Intended: the Settings replay shows the newest live release and does not write the record.
- Intended: the page with the Musclog Iron banner (2.17.5) is gated by `isPremiumUiEnabled()`.
- Intended: the label scan page (2.24.10) never shows on the web, which has no live label reading; the debug preview shows it there, and its button opens the camera in barcode mode.
- Observed: the stored record is included in backups, so a restored backup can suppress or re-enable the tour; restore behavior was read in source, not run.
- Bug: none confirmed from source for this page.

## Verification status

- Source: read for the modal, the flow, the release registry and the Settings card.
- Tests: unit tests for flow, schema, storage, version and modal behavior exist; no test drives the tour on a device.
- Runtime: not exercised.
