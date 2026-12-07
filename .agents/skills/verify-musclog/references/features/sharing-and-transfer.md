---
id: sharing-and-transfer
title: Sharing and transfer
summary: Share a workout, meal or food day to another phone, send data with light (Optical Transfer), and open Musclog links.
area: system
platforms: [android, ios, web]
status: shipped
keywords: [share, send to phone, optical transfer, qr, open link, musclog.app open, game boy]
gates: [camera permission for receiving]
routes:
  - /app/nutrition/food
  - /app/workout/workouts
sources:
  - components/modals/OpticalTransferModal.tsx
  - components/modals/OpticalSendModal.tsx
  - components/modals/OpticalReceiveModal.tsx
  - components/modals/ShareOpticalSendModal.tsx
  - components/modals/shareImportPanels.tsx
  - components/modals/shareSavedSentence.ts
  - components/optical/ShareImportPanel.tsx
  - components/optical/OpticalQualityControls.tsx
  - components/optical/OpticalScannerCamera.tsx
  - components/optical/OpticalScannerCamera.web.tsx
  - utils/optical/gameBoyExport.ts
  - utils/optical/gameBoyDayShare.ts
  - utils/share/parseIncomingShare.ts
  - database/share/importShareEnvelope.ts
  - utils/aiWorkoutPlan/templateShare.ts
  - database/services/WorkoutTemplateService.ts
  - utils/openLink.ts
  - hooks/useOpenLinkHandler.ts
  - app/+native-intent.tsx
  - app/(website)/open.web.tsx
tests:
  - database/share/__tests__/importShareEnvelope.test.ts
  - utils/__tests__/shareKindColumns.test.ts
  - components/modals/__tests__/shareOpticalSendModal.test.ts
  - components/modals/__tests__/opticalReceiveScreen.test.ts
  - hooks/__tests__/useOpticalReceiver.test.ts
  - utils/__tests__/opticalFrameProbe.test.ts
  - utils/__tests__/gameBoyExport.test.ts
  - utils/__tests__/gameBoyDayShare.test.ts
  - utils/__tests__/openLink.test.ts
  - utils/__tests__/openLinkWiring.test.ts
  - hooks/__tests__/useOpenLinkHandler.test.ts
settings: []
tables: [workout_logs, nutrition_logs, foods, meals]
related: [food-diary, meals, workout-library, smart-camera, data-management, health-integrations, widgets]
runtime: []
---

# Sharing and transfer

## Overview

Musclog moves data between phones without a server. A saved workout can be sent as a link that opens Musclog on the other phone. A meal, a food or one day of the food diary can be sent as a QR stream that the other phone's camera reads. Optical Transfer copies the whole database the same way. A musclog.app link with the data in its `#` fragment opens the app, or a bridge page when the app is not installed. Receiving a share never uploads anything, and a full database receive replaces the data on the phone (see [data-management](data-management.md)).

## Availability

- Sending and receiving QR streams work on Android, iOS and web. On web the codes show on screen and the browser's camera reads them (`OpticalScannerCamera.web.tsx`). The web note reads "This works in your browser too".
- Receiving needs the camera (`OpticalScannerCamera`). Camera refusal shows a permission message; the browser message is "Your browser blocked camera access".
- Musclog GB (`gameboy/`) is sender-only. It sends a whole database (`utils/optical/gameBoyExport.ts`) or one day of eating (`utils/optical/gameBoyDayShare.ts`). It never receives. Verifying it needs the Game Boy hardware or an emulator and the cartridge build from `gameboy/`.
- Open links need the app claim (Android app links, iOS associated domains) set up through the native build. Without it the link opens the bridge page `app/(website)/open.web.tsx` in a browser.
- No subscription or AI provider is needed.

## Sub-features

- `send-workout-link`: a saved workout shared as text plus an `https://musclog.app/open#workout=…` link (`utils/aiWorkoutPlan/templateShare.ts`). The link is only added when the workout fits.
- `send-meal`: "Send to another phone" on a meal (My Meals, copy `addMeal.importFromPhone` on the receiving side).
- `send-food`: "Send to another phone" on a food (`food.json`).
- `send-food-day`: "Send day to phone" in the food diary menu, offered only when the day has entries (`food.json`).
- `optical-send-database`: Optical Transfer → Send from this phone (whole database; passphrase optional or required by settings).
- `optical-receive`: Optical Transfer → Receive from another phone. Shows a preview and then the choice to replace.
- `open-link`: a tap on an `/open#…` link opens the workout or food review in the app.

## User navigation

- Saved workout: Workouts (`/app/workout/workouts`) → the workout's menu → share. The menu hands the text to the system share sheet (`shareText`); the text includes the "Open in Musclog:" line and the link when the workout fits.
- Meal and food: the food diary or My Meals → the item menu → "Send to another phone" (`food.json` key `sendToPhone`). Food day: the diary's selection menu → "Send day to phone".
- Optical Transfer: Settings → Backups and data (`settings.advancedSettings.opticalTransfer`, "Move your data with light") → "Send from this phone" or "Receive from another phone".
- Routes: the diary is `/app/nutrition/food`; the workouts library is `/app/workout/workouts`. The optical screens are modals; there is no separate route.
- Leave a modal with its close control or Back.

## User journeys

1. Send a meal. Diary or My Meals → the meal's menu → "Send to another phone". A QR stream starts on screen ("Start streaming", "Stop"). Result: the code shows "Ready to send" with the size and an estimate.
2. Receive a meal. On the other phone open My Meals, tap +, choose "Import from another phone" and point the camera at the sending screen. Result: a preview of the meal. Confirm to save.
3. Send a food day. Diary → selection menu → "Send day to phone". Receive on the other phone and choose Add or Replace (the screen says "Add these entries to this day, or replace whatever is already logged on it").
4. Replace a day on purpose. Choose Replace and confirm "Everything currently logged on this day will be removed and replaced by what was received." Result: the day is replaced; a success line reads "N entries added, M removed."
5. Whole-database transfer. Settings → Optical transfer → Send from this phone. Result: frames stream; the other phone's Receive screen reads them.
6. Receive a whole database. Settings → Optical transfer → Receive → "Replace my data". The screen says a copy of this phone's data is saved to Local Backups first. Test this only on the demo profile (see Verification).
7. Open a link. Tap a `https://musclog.app/open#workout=…` link on a phone with the app: the app opens on the workout review. Without the app the bridge page counts down and then offers "Open in Musclog".
8. Cancel. Close the send screen with Stop; close the receive screen with its close control. Nothing is written unless the person confirms.
9. Error. An unreadable stream or a newer app version shows a message ("Try again") and writes nothing.

## Programmatic interaction

- There are no test ids in the optical or share modals. Locate controls by text from `lang/locales/en-us/opticalTransfer.json` and `food.json`: "Send from this phone", "Receive from another phone", "Start streaming", "Replace my data", "Try again".
- Open-link parsing is pure and tested in Jest; a browser can drive `/open#workout=<percent-encoded JSON>` through the static page at `/open` (see `app/(website)/open.web.tsx`).
- Frame decoding and the camera need a device or a browser with a camera. Jest drives the frame probe and receiver with recorded frames.

## Verification

- Send: the stream shows "Ready to send" with a size, then frames count up ("N frames shown").
- Receive a meal or food: the preview lists the items before anything is saved; after confirming, the `foods` and `meals` rows appear (table changes only after the confirm tap).
- Day share Add: `nutrition_logs` gains rows on that day; Replace also soft-deletes that day's existing logs (`deleted_at` set).
- Database transfer and restore: needs two devices and the throwaway demo profile; never use a real backup.
- Open link: the review opens in the app; nothing is saved before the person confirms.
- Needs a device: the camera reading a screen, the system share sheet, the app-link claim, the Game Boy cartridge. The web build and Jest can show the send screens, the parsers and the link decoder.
- Tests: `database/share/__tests__/importShareEnvelope.test.ts` (merge, dedupe and replace), `utils/__tests__/shareKindColumns.test.ts` (column allowlist), `utils/__tests__/openLink.test.ts` and `openLinkWiring.test.ts` (link parse and wiring), `utils/__tests__/gameBoyExport.test.ts` and `gameBoyDayShare.test.ts`.

## Implementation references

- Optical UI: `components/modals/OpticalTransferModal.tsx`, `OpticalSendModal.tsx`, `OpticalReceiveModal.tsx`, `ShareOpticalSendModal.tsx`; panels in `components/optical/ShareImportPanel.tsx`.
- Optical logic (pure): `utils/optical/` (frozen fountain and frame format, `container.ts` for versions).
- Share import: `database/share/importShareEnvelope.ts`, `utils/share/parseIncomingShare.ts`.
- Open links: `utils/openLink.ts`, `hooks/useOpenLinkHandler.ts`, `app/+native-intent.tsx`, `app/(website)/open.web.tsx`.
- Workout link text: `utils/aiWorkoutPlan/templateShare.ts`.
- Game Boy sender: `gameboy/src/features/optical/`.

## Gotchas

- Intended: the payload of an open link stays in the `#` fragment, so no server sees it.
- Intended: a day share never gains a top-level export version; it cannot be mistaken for a database restore.
- Intended: the database receive is the only destructive receive path; a meal or day share must not reset the phone.
- Intended: Musclog GB only sends; there is no Game Boy receive path.
- Observed: the claim in `app.json` is verified by `public/.well-known/assetlinks.json` and `apple-app-site-association`, which hold fingerprints and a Team ID the repo cannot confirm against Play App Signing or EAS. If they are wrong, a tap lands on the bridge page instead of the app (see AGENTS.md, Open links).
- Intended: a receiving phone shows a preview and asks for a choice before saving.

## Verification status

- Source: inspected the optical modals, the share import path, the open-link parser and the bridge page.
- Tests: share import, column allowlist, open link, frame probe and Game Boy export tests exist (see Frontmatter `tests`); no test drives the camera or the system share sheet.
- Runtime: not exercised.
