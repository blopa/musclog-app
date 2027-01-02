---
id: sharing-and-transfer
title: Sharing and transfer
summary: Share a workout, meal or food day to another phone, send a meal or food as a link, send data with light (Optical Transfer), and open Musclog links.
area: system
platforms: [android, ios, web]
status: shipped
keywords: [share, send to phone, share link, optical transfer, qr, open link, musclog.app open, game boy]
gates: [camera permission for receiving]
routes:
  - /app/nutrition/food
  - /app/workout/workouts
  - /app/open
sources:
  - app/app/open.tsx
  - components/modals/OpticalTransferModal.tsx
  - components/modals/OpticalSendModal.tsx
  - components/modals/OpticalReceiveModal.tsx
  - components/modals/RestoreConfirmationModal.tsx
  - components/modals/ShareOpticalSendModal.tsx
  - components/modals/ShareLinkImportModal.tsx
  - components/modals/shareLinkImportState.ts
  - components/modals/shareImportPanels.tsx
  - components/planReview/
  - utils/planReview/share.ts
  - hooks/useShareEdit.ts
  - utils/share/mealShareReview.ts
  - components/optical/MealShareReview.tsx
  - utils/share/foodShareReview.ts
  - utils/share/nutritionDayShareReview.ts
  - utils/share/shareReviewFoods.ts
  - components/optical/FoodShareReview.tsx
  - components/optical/NutritionDayShareReview.tsx
  - components/optical/shareIngredients.tsx
  - components/modals/shareSavedSentence.ts
  - components/optical/ShareImportPanel.tsx
  - components/optical/ShareSavedView.tsx
  - components/optical/ShareOutcomeView.tsx
  - components/optical/mealShareFood.ts
  - components/optical/OpticalQualityControls.tsx
  - components/optical/OpticalScannerCamera.tsx
  - components/optical/OpticalScannerCamera.web.tsx
  - utils/optical/gameBoyExport.ts
  - utils/optical/gameBoyDayShare.ts
  - utils/share/parseIncomingShare.ts
  - utils/share/shareLink.ts
  - database/share/buildShareLink.ts
  - database/share/buildWorkoutShare.ts
  - components/website/WorkoutBuilderHandoff.tsx
  - utils/workoutBuilder/envelope.ts
  - utils/share/shareSenderPayload.ts
  - utils/share/workoutCatalogueCopies.ts
  - utils/optical/openStream.ts
  - utils/optical/qrGif.ts
  - utils/share/parseWorkoutShareFile.ts
  - utils/share/shareKinds.ts
  - utils/share/shareEnvelope.ts
  - utils/share/shareImportPlan.ts
  - hooks/useShareLink.ts
  - database/share/importShareEnvelope.ts
  - utils/aiWorkoutPlan/templateShare.ts
  - components/modals/WorkoutShareSheet.tsx
  - database/services/WorkoutExportService.ts
  - database/services/WorkoutTemplateService.ts
  - utils/openLink.ts
  - hooks/useOpenLinkHandler.ts
  - app/+native-intent.tsx
  - app/(website)/open.web.tsx
  - database/share/buildNutritionDayShare.ts
tests:
  - database/share/__tests__/importShareEnvelope.test.ts
  - database/share/__tests__/importShareEnvelope.workout.test.ts
  - database/share/__tests__/buildWorkoutShare.test.ts
  - utils/share/__tests__/mealShareReview.test.ts
  - utils/share/__tests__/foodShareReview.test.ts
  - utils/share/__tests__/nutritionDayShareReview.test.ts
  - utils/planReview/__tests__/share.test.ts
  - utils/__tests__/fileWebThumbnail.test.ts
  - utils/__tests__/parseWorkoutShareFile.test.ts
  - utils/workoutBuilder/__tests__/envelope.test.ts
  - utils/__tests__/openOpticalStream.test.ts
  - utils/__tests__/opticalQrGif.test.ts
  - utils/__tests__/shareKindColumns.test.ts
  - components/modals/__tests__/shareOpticalSendModal.test.ts
  - components/modals/__tests__/opticalReceiveScreen.test.ts
  - hooks/__tests__/useOpticalReceiver.test.ts
  - utils/__tests__/opticalFrameProbe.test.ts
  - utils/__tests__/gameBoyExport.test.ts
  - utils/__tests__/gameBoyDayShare.test.ts
  - utils/__tests__/openLink.test.ts
  - utils/__tests__/openLinkWiring.test.ts
  - utils/__tests__/openDeepLink.test.ts
  - utils/__tests__/shareLink.test.ts
  - components/modals/__tests__/shareLinkImportState.test.ts
  - database/share/__tests__/buildShareLink.test.ts
  - components/website/__tests__/openPage.test.ts
  - hooks/__tests__/useOpenLinkHandler.test.ts
  - utils/aiWorkoutPlan/__tests__/templateShare.test.ts
  - database/services/__tests__/WorkoutExportService.test.ts
settings: []
tables: [workout_logs, nutrition_logs, foods, meals]
related: [food-diary, meals, workout-library, smart-camera, data-management, health-integrations, widgets]
runtime: [web]
---

# Sharing and transfer

## Overview

Musclog moves data between phones without a server. A saved workout or plan can be sent as a link that opens Musclog on the other phone, or exported as JSON. A saved workout, plan, meal, food or day of the food diary can be sent as a QR stream that the other phone's camera reads. A meal or a food can also be sent as a link (`#share=`), which holds the whole share, compressed, and opens the same preview. Optical Transfer copies the whole database the same way. A musclog.app link with the data in its `#` fragment opens the app, or a bridge page when the app is not installed. Receiving a share never uploads anything, and a full database receive replaces the data on the phone (see [data-management](data-management.md)).

## Availability

- Sending and receiving QR streams work on Android, iOS and web. On web the codes show on screen and the browser's camera reads them (`OpticalScannerCamera.web.tsx`). The web note reads "This works in your browser too".
- Receiving needs the camera (`OpticalScannerCamera`). Camera refusal shows a permission message; the browser message is "Your browser blocked camera access".
- Musclog GB (`gameboy/`) is sender-only. It sends a whole database (`utils/optical/gameBoyExport.ts`) or one day of eating (`utils/optical/gameBoyDayShare.ts`). It never receives. Verifying it needs the Game Boy hardware or an emulator and the cartridge build from `gameboy/`.
- Share links (`#share=`) work on Android, iOS and web; the system share sheet on native, Web Share on web where the browser has it, otherwise a downloaded text file (`useNativeShareText.web.ts`). They carry no photo, and a diary day cannot travel this way.
- Open links need the app claim (Android app links, iOS associated domains) set up through the native build. Without it the link opens the bridge page `app/(website)/open.web.tsx` in a browser.
- Intended: the bridge page also shows "Open in the web app" (`website.open.webButton`), a plain link to `/app/open#<kind>=<payload>` in the web app. That route keeps the link as the pending open link and replaces to the screen that owns it (workout to the workouts list; food, share and meal plan to the food diary). Before onboarding is complete, or with no usable payload, it goes to `/app` and keeps nothing. Route helper: `buildOpenWebAppPath` in `utils/openLink.ts`.
- No subscription or AI provider is needed.

## Sub-features

- `send-workout-link`: a saved workout or plan shared as text plus an `https://musclog.app/open#workout=…` link (`utils/aiWorkoutPlan/templateShare.ts`). The link is only added when it fits, and leaves out exercises the person created.
- `send-web-workout` at `/en/tools/workout-builder` prepares the same workout or plan without a browser account. On a second screen use the animated QR; on the same device download the workout file and import it from Workouts → Create workout → Build with ChatGPT or Claude → Import a plan file. Both paths preview before writing. "Download QR GIF" saves the same stream as an endlessly looping GIF (`utils/optical/qrGif.ts`) that can be sent to someone and scanned from any screen; it is not a file the app imports.
- `send-workout-qr` lets the receiver preview and save a workout or plan, including planned sets, schedules, and the exercise definitions needed on either device. In the review, "Add exercise" appends to a workout. A received plan also offers "Add workout", which asks for a workout name and first exercise. A single received workout offers "Add exercise" only. Exercise photos are optional and embedded only while they fit the share limit. A missing built-in exercise is saved as a local copy with its catalogue identity so future shares reuse it.
- `export-workout-json`: the same sheet's "Copy as JSON" and "Share JSON file" (see [workout-library](workout-library.md)).
- `send-meal`: "Send to another phone" on a meal (My Meals, copy `addMeal.importFromPhone` on the receiving side).
- `send-food`: "Send to another phone" on a food (`food.json`).
- `send-meal-link`: "Share link" on a meal section or a grouped meal in the food diary, and My Meals' "Share meal as text", whose text now ends with the link (`food.json` keys `actions.shareLink`, `meals.manageMealData.shareMealAsRecipe`).
- `send-food-link`: "Share link" on a food in the food diary.
- `receive-share-link`: a tapped `#share=` link opens "Shared with you" on the food screen (`ShareLinkImportModal`) with the same review and save as a QR share.
- `send-food-day`: "Send day to phone" in the food diary menu, offered only when the day has entries (`food.json`).
- `optical-send-database`: Optical Transfer → Send from this phone (whole database; passphrase optional or required by settings).
- `optical-receive`: Optical Transfer → Receive from another phone. Shows a preview and either the save action for the shared item or the choice to replace the whole database.
- `share-saved`: after saving anything received (QR or link), the screen shows Loggy (hidden with "Show Loggy" off), a title ("Meal saved"), where it went ("It's in My meals"), a card of what was saved (name, macros or the workouts with their exercise counts), any extra note (reused foods, entries added or replaced) and Close. A food the phone already had reads "You already had this food".
- `share-failed`: a damaged or too-new link ("Couldn't open this link") and an unreadable, incomplete or wrong-kind QR transfer ("Couldn't receive that") show the shrugging Loggy, the headline, the reason and Close or Scan again. Nothing is written.
- `open-link`: a tap on an `/open#…` link opens the workout or food review in the app.

## User navigation

- Saved workout or plan: Workouts (`/app/workout/workouts`) → the workout's menu → "Share", or a plan's menu → "Share plan". `WorkoutShareSheet` offers "Share via QR", "Send as message" (system share sheet; the text includes the "Open in Musclog:" line and the link when it fits), "Copy as JSON" and "Share JSON file".
- Meal and food: the food diary or My Meals → the item menu → "Send to another phone" (`food.json` key `sendToPhone`).
- Meal and food as a link: the food diary → a food's, a meal section's or a grouped meal's menu → "Share link"; or My Meals → a meal's menu → "Share meal as text". Either hands the text to the system share sheet. Food day: the diary's selection menu → "Send day to phone".
- Optical Transfer: Settings → Backups and data (`settings.advancedSettings.opticalTransfer`, "Move your data with light") → "Send from this phone" or "Receive from another phone".
- Routes: the diary is `/app/nutrition/food`; the workouts library is `/app/workout/workouts`. The optical screens are modals; there is no separate route.
- Leave a modal with its close control or Back.

## User journeys

1. Send a meal. Diary or My Meals → the meal's menu → "Send to another phone". A QR stream starts on screen ("Start streaming", "Stop"). Result: the code shows "Ready to send" with the size and an estimate.
2. Receive a meal. On the other phone open My Meals, tap +, choose "Import from another phone" and point the camera at the sending screen. Result: a review like the AI meal review: the meal name (editable), a summary card with the macros, the ingredient list with grams and energy, and a note when a photo is included. Tap an ingredient to change its amount, replace it with one of your own foods or foods from search, edit its nutrition, or remove it (not the last one); ingredients counted in servings and nested recipes are listed but cannot be changed. Confirm with "Save to my meals".
   - Receive a food (QR or link). Result: the food's card (brand, per 100 g or per serving, macros and nutrition details) and its portion sizes. The pencil edits its name and nutrition. "Use a food already on this phone" picks one of your foods (or a search result) instead; the card then reads "Your food", "Use the shared food instead" undoes it, and "Use my food" saves nothing new. Otherwise "Save to my foods".
3. Send a food day. Diary → selection menu → "Send day to phone". Receive on the other phone: a summary card for the date, then one card per meal type and one per grouped meal, each listing its foods with amount and energy. Tap a food to change its amount, replace it, edit its nutrition or remove it (not the last one); foods counted in servings are listed but cannot be changed. Then choose Add or Replace (the screen says "Add these entries to this day, or replace whatever is already logged on it").
4. Replace a day on purpose. Choose Replace and confirm "Everything currently logged on this day will be removed and replaced by what was received." Result: the day is replaced; a success line reads "N entries added, M removed."
5. Whole-database transfer. Settings → Optical transfer → Send from this phone. Result: frames stream; the other phone's Receive screen reads them.
6. Receive a whole database. Settings → Optical transfer → Receive → "Replace my data", confirm in the shared restore dialog and authenticate (refusing leaves the dialog open). If part of what arrived is damaged, the dialog says what will be missing and asks once more ([data-management](data-management.md), `damaged-backup`). The screen says a copy of this phone's data is saved to Local Backups first. Test this only on the demo profile (see Verification).
7. Share a meal as a link. Diary → a grouped meal's menu → "Share link". Result: the share sheet opens with the meal's name and energy, "Open it in Musclog:" and an `https://musclog.app/open#share=z1.…` link. A meal too big for a link shows "This is too big to share as a link. Use Send to another phone instead."
8. Receive a shared link. Tap the link on a phone with the app: the food screen opens "Shared with you" with the preview; nothing is saved until the save tap. A damaged link says "This link is damaged or incomplete", a link from a newer app says to update, a diary day says it can't be opened from a link.
9. Open a link. Tap a `https://musclog.app/open#workout=…` link on a phone with the app: the app opens on the workout review. A link tagged `source: "musclog"` opens a neutral review, while an untagged link keeps the AI notice. Both require confirmation before saving. Without the app the bridge page counts down and then offers "Open in Musclog".
10. Share a workout or plan. Choose "Share via QR" from its share sheet, then open Optical Transfer → "Receive from another phone" on the other device. Preview the workouts (tap an exercise to change its sets or reps, swap it or remove it; use "Add exercise" to append an exercise; a plan also offers "Add workout" to name a workout and choose its first exercise; only the received copy changes) and tap "Save workout" or "Save workout plan". An empty plan cannot be saved until a workout contains an exercise. The imported item appears in Workouts.
11. Cancel. Close the send screen with Stop; close the receive screen with its close control. Nothing is written unless the person confirms.
12. Error. An unreadable stream or a newer app version shows a message ("Try again") and writes nothing.

## Programmatic interaction

- There are no test ids in the optical or share modals. Locate controls by text from `lang/locales/en-us/opticalTransfer.json` and `food.json`: "Send from this phone", "Receive from another phone", "Start streaming", "Replace my data", "Try again".
- The share-link codec is pure: `encodeShareLinkPayload` / `readShareLinkPayload` in `utils/share/shareLink.ts` build and read a payload in Jest or Node with no app.
- Open-link parsing is pure and tested in Jest; a browser can drive `/open#workout=<percent-encoded JSON>` through the static page at `/open` (see `app/(website)/open.web.tsx`).
- Frame decoding and the camera need a device or a browser with a camera. Jest drives the frame probe and receiver with recorded frames.

- Intended: a shared nutrition day carries the sender's day start, so "Replace" on the receiver removes exactly the window that was shared (see [food diary](food-diary.md)).

## Verification

- Send: the stream shows "Ready to send" with a size, then frames count up ("N frames shown").
- Receive a meal or food: the preview lists the items before anything is saved; after confirming, the `foods` and `meals` rows appear (table changes only after the confirm tap). A meal's edits (amount, replaced food, removed ingredient, new name) change only the received copy: a replaced food is not created (the meal points at the food already on the phone), and removing an ingredient leaves its food out of the import.
- Food and day edits change only the received copy. A replaced food points the import at the food already on the phone; an edited food is saved as a new food without the original's barcode, external id or Nutri-Score, Eco-Score and NOVA values.
- On web without a camera, `/app/test/modals` has "Open Shared Food Modal" and "Open Shared Day Modal" (development builds only; the day one really writes to the diary).
- Day share Add: `nutrition_logs` gains rows on that day; Replace also soft-deletes that day's existing logs (`deleted_at` set).
- Database transfer and restore: needs two devices and the throwaway demo profile; never use a real backup.
- Open link: the review opens in the app; nothing is saved before the person confirms.
- Share link: after the save tap the `foods` (and for a meal `meals`, `meal_foods`) rows appear; the imported rows' `created_at`/`updated_at` are the import time (the link carries no timestamps).
- Needs a device: the camera reading a screen, the system share sheet, the app-link claim, the Game Boy cartridge. The web build and Jest can show the send screens, the parsers and the link decoder.
- Tests: `database/share/__tests__/importShareEnvelope.test.ts` (merge, dedupe and replace), `utils/__tests__/shareKindColumns.test.ts` (column allowlist), `utils/__tests__/openLink.test.ts`, `openDeepLink.test.ts` and `openLinkWiring.test.ts` (link parse, routing and wiring), `utils/__tests__/shareLink.test.ts` (share-link codec: damaged, newer and oversized payloads, size budget), `components/modals/__tests__/shareLinkImportState.test.ts` (refusals), `utils/__tests__/gameBoyExport.test.ts` and `gameBoyDayShare.test.ts`.

- For a workout or plan QR share, check that weekday or rotation order, set targets, supersets, and progression rules match after saving. Check that an installed built-in exercise keeps its local ID and a missing exercise appears in the exercise library. Receive a second plan containing the same missing built-in and verify both use the same local exercise. Try a share without photos and another that exceeds the photo budget; the routines should still arrive.
- Plan review: remove all exercises, use "Add workout" to name a workout and choose its first exercise, then use "Add exercise" to add another. Confirm the save action stays disabled until a workout has an exercise. For a single received workout, confirm only "Add exercise" is offered.

## Implementation references

- Optical UI: `components/modals/OpticalTransferModal.tsx`, `OpticalSendModal.tsx`, `OpticalReceiveModal.tsx`, `ShareOpticalSendModal.tsx`; panels in `components/optical/ShareImportPanel.tsx`.
- Optical logic (pure): `utils/optical/` (frozen fountain and frame format, `container.ts` for versions).
- Share import: `database/share/importShareEnvelope.ts`, `utils/share/parseIncomingShare.ts`.
- Open links: `utils/openLink.ts`, `hooks/useOpenLinkHandler.ts`, `app/+native-intent.tsx`, `app/(website)/open.web.tsx`.
- Workout and plan sharing: `components/modals/WorkoutShareSheet.tsx`, `database/services/WorkoutExportService.ts`, `utils/aiWorkoutPlan/templateShare.ts`.
- Share links: `utils/share/shareLink.ts` (`z1.` codec), `database/share/buildShareLink.ts` (builders without photos, length cap), `hooks/useShareLink.ts` (message text), `components/modals/ShareLinkImportModal.tsx` (receive).
- Game Boy sender: `gameboy/src/features/optical/`.

## Gotchas

- Intended: in intuitive eating mode the message for a shared meal link names the meal without its energy.
- Intended: in intuitive eating mode the previews of a received food, meal or day blur or hide their calories and macros (through `FoodInfoCard`, `FoodNutritionSectionCard` and the ingredient list). Weights stay visible.
- Intended: the payload of an open link stays in the `#` fragment, so no server sees it.
- Intended: a day share never gains a top-level export version; it cannot be mistaken for a database restore.
- Intended: the database receive is the only destructive receive path; a meal or day share must not reset the phone.
- Intended: Musclog GB only sends; there is no Game Boy receive path.
- Observed: the claim in `app.json` is verified by `public/.well-known/assetlinks.json` and `apple-app-site-association`, which hold fingerprints and a Team ID the repo cannot confirm against Play App Signing or EAS. If they are wrong, a tap lands on the bridge page instead of the app (see AGENTS.md, Open links).
- Intended: a receiving phone shows a preview and asks for a choice before saving.
- Intended: a share link drops every row's `created_at`/`updated_at` and any photo, so a typical meal is about 1,400 characters; a link over `OPEN_LINK_SUGGESTED_MAX_CHARS` is not offered.
- Intended: a `nutritionDay` share arriving by link is refused; days stay on the QR path, which asks Add or Replace.

## Verification status

- Source: inspected the optical modals, the share import path, the share-link codec and senders, the workout share sheet, the open-link parser and the bridge page.
- Tests: share import, column allowlist, open link, share-link codec and refusals, frame probe and Game Boy export tests exist (see Frontmatter `tests`); no test drives the camera, the system share sheet or the receive modal's render.
- Runtime: web, 2026-12-07, share links only: on the demo profile, "Share link" on the Breakfast section and on a food, and My Meals' "Share meal as text", each handed a message with a `#share=z1.` link to a stubbed `navigator.share` (decoded: no timestamps, no photo, allowlisted columns only); "Shared with you" opened from the `/app/test/modals` fixture and "Save to my meals" added the meal to My meals. Not exercised: a link arriving through `+native-intent` on a phone, the QR paths, the bridge page. Web, 2026-12-10: a saved workout's share sheet sent the message to a stubbed `navigator.share`, copied the JSON and downloaded the file. Web, 2026-12-23, workout share review: a pasted two-record workout share was edited (one exercise removed, one swapped for Leg Press) and saved, reusing the existing Leg Press exercise. It was reached through the ChatGPT/Claude paste step; a `#share=` link and the camera receive were not exercised. Web, 2026-12-23, received food and day (the `/app/test/modals` fixtures): the food was renamed, swapped for a food on the phone and confirmed with "Use my food" ("You already had this food"); one day entry was replaced and another removed, then "Add to this day" wrote the four entries with the same figures the review showed. "Replace this day's entries", the camera receive and a real `#share=` link were not exercised.
