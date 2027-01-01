---
id: smart-camera
title: Smart camera
summary: One camera sheet for barcodes, nutrition labels and AI meal photos, with an opt-in Auto mode that tells them apart, and a gallery pick.
area: food
platforms: [android, ios, web]
status: shipped
keywords: [camera, barcode, scan, meal photo, ai photo, label scan, gallery, auto, all-in-one]
gates: [isAiConfigured, hasCamera]
sources:
  - components/modals/AINutritionTrackingContextModal.tsx
  - utils/webCameraPermissions.ts
  - components/CameraView.tsx
  - components/CameraView.web.tsx
  - components/CameraErrorBoundary.tsx
  - components/modals/SmartCameraModal.tsx
  - components/modals/SmartCameraShell.tsx
  - components/modals/AiContextSheet.tsx
  - components/modals/AILabelContextModal.tsx
  - components/modals/BarcodeCameraModal.tsx
  - components/modals/useBarcodeCameraModal.tsx
  - components/SmartCameraModePicker.tsx
  - components/SmartCameraFrame.tsx
  - components/SmartCameraActions.tsx
  - components/camera/
  - context/SmartCameraContext.tsx
  - utils/galleryImagePicker.ts
  - hooks/useCameraCaptureFlow.ts
  - hooks/useGalleryCaptureFlow.ts
  - utils/mealPhotoDraft.ts
  - utils/mealPhotoFiles.ts
  - utils/aiLabelProduct.ts
  - utils/aiMicros.ts
  - utils/labelEnergy.ts
  - utils/labelNutrients.ts
  - utils/liveLabel.ts
  - utils/liveLabelFields.ts
  - utils/liveLabelSession.ts
  - utils/liveLabelSupport.ts
  - services/labelOcr.ts
  - utils/ocrErrors.ts
  - components/nutrition/LabelCapturePanel.tsx
  - utils/labelTable.ts
  - utils/cyrillicLookalikes.ts
  - utils/labelWeight.ts
  - utils/ocrRows.ts
  - utils/cameraAvailability.ts
  - app/+native-intent.tsx
  - app/app/camera.tsx
  - hooks/useFormDraft.ts
  - hooks/useOpenSession.ts
  - hooks/useMealReviewFoods.ts
  - utils/drafts/
  - components/DraftRestoredNotice.tsx
  - database/findLiveIds.ts
  - hooks/useBarcodeReader.ts
  - hooks/useBarcodeLookup.ts
  - utils/coachMealPhotoOnDevice.ts
  - utils/photoRouting.ts
  - utils/nutritionLabelText.ts
  - data/nutritionLabelTerms.json
  - utils/barcodeScanner.ts
  - utils/barcodeScanner.web.ts
  - utils/barcodeScanner.android.ts
  - utils/barcodeScanner.ios.ts
  - components/camera/CameraModeButton.tsx
  - components/camera/CameraPhotoContext.tsx
  - components/camera/PhotoChoiceSheet.tsx
  - components/camera/ReadAsMealNotice.tsx
  - components/camera/usePhotoRouting.ts
  - components/camera/CameraErrorNotice.tsx
  - utils/imageCodes.ts
tests:
  - utils/__tests__/photoRouting.test.ts
  - utils/__tests__/imageCodes.test.ts
  - utils/__tests__/nutritionLabelText.test.ts
  - components/camera/__tests__/PhotoChoiceSheet.dom.test.tsx
  - components/camera/__tests__/CameraModeButton.dom.test.tsx
  - components/camera/__tests__/usePhotoRouting.dom.test.tsx
  - components/modals/__tests__/smartCameraAllInOne.dom.test.tsx
  - components/camera/__tests__/MealPhotoDetailsModal.dom.test.tsx
  - components/camera/__tests__/useMealCameraSession.dom.test.tsx
  - components/camera/__tests__/useMealPhotoEstimate.dom.test.tsx
  - components/camera/__tests__/mealEstimateReview.test.ts
  - utils/__tests__/aiLabelProduct.test.ts
  - utils/__tests__/labelPrompts.test.ts
  - utils/__tests__/coachAILabelEnergyUnit.test.ts
  - constants/__tests__/labelEnergyUnit.test.ts
  - utils/__tests__/labelEnergy.test.ts
  - utils/__tests__/labelNutrients.test.ts
  - utils/__tests__/labelPrintedEnergies.test.ts
  - utils/__tests__/labelWeight.test.ts
  - utils/__tests__/ocrRows.test.ts
  - utils/__tests__/coachAILabelNutrients.test.ts
  - components/camera/__tests__/useLabelScanSession.dom.test.tsx
  - database/services/__tests__/aiLabelFood.integration.test.ts
  - components/modals/__tests__/AINutritionTrackingContextModal.dom.test.tsx
  - components/camera/__tests__/LabelEnergyUnitButton.dom.test.tsx
  - components/modals/__tests__/smartCameraMealLogging.test.ts
  - components/modals/__tests__/cameraKeepAwake.dom.test.tsx
  - components/__tests__/cameraCallToActionGuards.test.ts
  - components/__tests__/cameraShutter.test.ts
  - components/__tests__/cameraWarmUp.test.ts
  - components/__tests__/CameraErrorBoundary.dom.test.tsx
  - components/__tests__/cameraRecoverableError.dom.test.tsx
  - hooks/__tests__/useFormDraft.test.ts
  - utils/drafts/__tests__/draftStore.test.ts
  - hooks/__tests__/useBarcodeReader.test.ts
  - hooks/__tests__/useBarcodeLookup.test.ts
settings: [ai_meal_camera_flow, ai_image_quality, label_energy_unit, all_in_one_camera]
testIds: [camera-cancel-processing, camera-mode-button, camera-gallery-without-permission, read-as-meal-change, photo-choice-label, photo-choice-meal, photo-choice-barcode, photo-choice-search, photo-choice-create, photo-choice-retake]
related: [food-logging, food-diary, ai-providers, on-device-ai, home, widgets, devices-bluetooth]
runtime: [web]
---

# Smart camera

## Overview

A full-screen camera sheet the person opens to put food into the diary without typing. Three modes: "Barcode" reads a package barcode and looks the product up, the label mode reads a nutrition table (called "AI label" with AI set up and "Label scan" without), and "AI meal" estimates a meal from one or more photos. On Android and iOS the label mode reads the camera picture continuously, on the phone, before any photo is taken. The photo flow can collect up to five photos of one meal, a note and optional details, then estimate once. Nothing is logged until the person confirms the review. With "All-in-one camera" on (the default for a new install), the sheet opens in a fourth mode, "Auto", which works out on the phone whether a photo is a barcode, a nutrition label or a meal.

## Availability

- Platforms: Android and iOS use `react-native-vision-camera` through `components/CameraView.tsx`. Web uses `components/CameraView.web.tsx`, which previews the browser camera and grabs the frame for the shutter; the browser asks for permission.
- The camera needs hardware: `useHasCamera()` reads the device list natively and is always true on web. With no camera, camera buttons are not shown; the widget opens Home.
- The label mode is on every phone: "AI label" with AI configured (`isAiConfigured`), "Label scan" without. On web it needs AI, because the browser text reader gives no positions and nothing reads the live picture there. "AI meal" needs AI and a provider that can read photos (`isAiMealPhotoEnabled`). So without AI a phone offers "Barcode" and "Label scan", and web only "Barcode".
- The AI meal estimate needs a provider that can read photos. Apple's on-device model cannot analyse meal photos, so the AI meal mode is simply not offered with it (the copy `food.aiCamera.onDeviceNotSupported` exists but no source reads it, so the person gets no explanation).
- Gallery pick needs no camera and no media permission (the system picker).
- All-in-one camera is on for a new install (first-run seeding, `database/seeders/prod.ts`). It stays off for installs that existed before and for a 1.x upgrade, unless switched on. It is changed in Settings → Tracking preferences → Nutrition → "All-in-one camera" (`all_in_one_camera`). With it off the three-mode camera is unchanged.
- Experimental or gated: none beyond the above.

## Sub-features

- Meal type: the camera keeps the meal it was opened from, or the one picked on its own Add food sheet. Without either, each review preselects the default meal described in [food-logging](food-logging.md).
- `barcode-scan`: live scan with no shutter; a result sheet shows the product. "Search barcode" lets the person type the number instead.
- `ai-label-scan`: a nutrition label. On phones the live picture is read (`live-label`), and there is still a shutter until a macro has been read. With AI configured the shutter and gallery photos go to the AI; without AI they are read on the phone, and a photo with nothing readable says "Couldn't read any values from that photo."
- `live-label`: the title is a small "Read a label", a status line says what is happening (ending, after about 16 reads without success, in a tip to add light or tilt the pack), and four tiles show energy, protein, carbs and fat, faded until they add up. Reads repeat about twice a second and are pooled. A reading counts as checked when the same figures add up to a printed energy in two reads: the phone buzzes and "Create custom food" opens with them, and the next read starts fresh. Android downloads its text reader on first use; the status says so.
- `label-check`: once one of protein, carbs or fat has been read, the shutter becomes a check button (testID `camera-confirm`) that opens "Create custom food" with whatever was read, to be completed by hand.
- `label-form`: the form opened from a reading shows the frame it came from (tap to zoom), a line saying whether the figures were checked, the values per 100 g (per serving, noted, if no weight is read), the barcode that was not found when there was one, and, with AI configured, "Fill it in with AI" (testID `label-fill-with-ai`), which crops the frame and sends it to the AI instead. Saving closes the camera. The name is always typed by the person.
- `label-energy-unit`: in "AI label" mode a button beside the context button shows "Auto", "kcal" or "kJ" and cycles through them; the context sheet ("About this label") has the same three under "Energy on the label", saved by "Apply context" (Cancel changes nothing), plus "Note about the label" (no description or quick tags). The unit choice is remembered until changed; it starts at "Auto", does not follow the Energy unit setting and does not change it. A note is dropped when the camera closes, and the meal's note is never sent with a label.
- A meal estimate reuses saved meals and foods found in the photo, at the amount read from the photo, and estimates the rest (on the phone's own AI: only your earlier picks and exact saved-meal names). See [food-logging](food-logging.md).
- `ai-meal-photo` in `quick` flow: shutter, estimate, review (the `ai_meal_camera_flow` setting value `quick`).
- `ai-meal-photo` in `detailed` flow (default): photos collect in a draft; "Your meal" sheet with photo strip, optional name, note, origin, added fat and tags; then one "Estimate". Before the estimate, byte-identical photos are sent only once; the draft strip and its photo limit still count each attachment.
- `gallery`: "Choose from gallery" adds a photo (up to the slots left in a meal draft).
- `auto`: title "Scan anything" (without a meal reader, "A barcode or a nutrition label" under it). Live product barcodes are detected. Musclog transfer codes are watched in Barcode and Auto the whole time the camera is live, also with a meal draft open or a capture running, when product barcodes pause. A photo or gallery image (one at a time) is cropped, then checked in this order: an open meal draft takes it; a product barcode opens the product; a Musclog transfer code opens the receive offer (other QR codes are ignored); without AI the choice sheet opens; otherwise the text is read on the device and a clear nutrition label goes to the label reader, a photo with hardly any text goes to the meal flow (detailed or quick), and anything in between, or a failed text read, opens the choice sheet.
- `mode-button`: with the setting on, one "Auto ▾" style button (testID `camera-mode-button`) replaces the mode picker and opens a "Camera mode" menu. The label mode and "AI meal" appear only when available.
- `auto-live-label`: on phones Auto reads the live picture too, about once a second and only for text that looks like a nutrition table; the status line, tiles and check button appear once a macro has been read.
- `photo-choice`: the "What's in this photo?" sheet acts on the same photo: Nutrition label, Meal, Type the barcode, Search food, Create food, Try another photo. It also opens after a failed label or meal reading, with the reason. When a kind of reading is unavailable it says why and links to AI settings.
- `read-as-meal`: after Auto read a photo as a meal, a "Read as a meal" notice with "Change" (`read-as-meal-change`) reopens the choice sheet, on the camera, in the "Your meal" sheet and, in the quick flow, on the meal review. Closing the sheet goes back to where "Change" was tapped. Picking "Meal" shows what that photo already produced (the kept review or the meal draft) with no second estimate. Picking anything else drops the guessed photo, and drops the review only when "Change" was tapped on it. The notice is not shown once a name, note, origin, added fat or tag is typed, so "Change" never discards typed details.
- `not-found-actions` (the smart camera): a barcode with no product, or a photo the scanner could not process, opens one dialog with "Read the label" (on phones, or with AI configured on web; in Auto it reads the same photo if there is one), "Search by name" and "Create food" (the barcode is filled in). Closing it resumes the camera. The food made from "Read the label", or from "Create food" on the choice sheet when that reading fails, keeps the scanned barcode.
- `widget-open-camera`: the home screen widget opens the `/app/camera` screen, which opens Auto when All-in-one camera is on, otherwise barcode scan with the text search sheet. Closing the camera goes Home, whether the app was closed or open before; leaving for AI settings stays there. Behind a nutrition or app lock the lock screen comes first, with a back button to Home.
- `processing`: progress text while analysing ("AI is analyzing your meal...") and a cancel control (`camera-cancel-processing`).

## User navigation

- Entry 1: Food diary → "Add food to <meal>" → "AI camera" (AI configured) or "Scan barcode" (camera present). See [food-logging](food-logging.md).
- Entry 2: the navigation bar's centre button opens the camera when its setting `nav_center_action` is `camera` (the other value is `voice`); The choice is listed in Visual settings (`VisualSettingsModal`, camera or voice; the default is camera).
- Entry 3: Home quick actions "scan_barcode" and "ai_photo" open the camera (home screen actions, see [home](home.md)).
- Entry 4: home screen widget (Android and iOS) with `open-camera`: `app/+native-intent.tsx` routes it to `/app/camera` (`components/camera/CameraLaunch.tsx`), which opens Auto when All-in-one camera is on, otherwise barcode scan. What's new adds `?mode=label` for label mode.
- Mode picker labels at the top of the sheet: "Barcode", "AI label" or "Label scan", "AI meal" (`food.aiCamera.modes`). The mode picker is hidden while a meal draft is open. In AI meal mode, the "Resume draft" or "Discard" offer sits between close and flash. The compact pill has extra left padding for the resume label while retaining the discard button’s padding.
- Titles per mode: "Snap your meal" (hint "Macros estimated by AI"), "Read a label" on phones ("Scan a label" on web), "Scan a barcode" (hint "Detected automatically"). Sheet title "Camera".
- Leave: the close control. Closing the camera keeps the meal draft, photos included; only on the web, where photos cannot be kept, does closing with a draft open reopen the draft sheet instead, unless an estimate is running.
- Permission: "Camera permission is required to use this feature" with "Grant permission".

- The camera offers the context button in AI meal and AI label mode while no photo draft exists, and in Auto with the quick meal flow (beside the text search button). In meal mode it opens `AINutritionTrackingContextModal` ("Add context for AI": description and quick tags), which My meals opens too; in label mode it opens `AILabelContextModal`.
- With All-in-one camera on, the centre button, the home screen widget and a voice command that names no mode open Auto. Buttons that name a mode ("Scan barcode", "AI camera", Home's scan and AI photo actions) keep that mode. Without camera permission, "Choose from gallery" stays available.

## User journeys

1. Barcode. Food diary → Add food → Scan barcode → hold the package in the frame ("Align the barcode inside the frame"). Expected: the product opens for review; "Add to <meal> · <day>" logs it. A code no source has shows "Food not found" with the code that was read; a lookup that failed shows "Couldn't look up barcode" with "Try again".
2. Label, live (phone). Camera → label mode → frame the nutrition table and hold still. Expected: the tiles fill in; when they add up to the printed energy the phone buzzes and "Create custom food" opens with them; type the name and save.
2a. Label, partly read (phone). Same with a macro line covered. Expected: the check button replaces the shutter; it opens the form with the other figures and the missing one empty.
2b. Label, AI. AI configured → label mode → shutter before anything is read. Expected: "Processing nutrients" then a review; log from the review.
3. Meal, detailed flow. AI camera → "Snap your meal" → shutter. The photo joins the draft and the sheet "Your meal" opens with "Add a photo" (count shown as "1 of 5 photos"). Add more photos from the + tile or "Choose from gallery", fill the optional fields, then "Estimate". Expected: "AI is analyzing your meal..." then the review; the logged meal keeps the first photo.
4. Meal, quick flow. Same, with `ai_meal_camera_flow` set to quick. Shutter goes straight to the estimate.
5. Discard. In the "Your meal" sheet choose the close control: "Discard this meal?" with "Discard" or "Keep editing". Discard clears the draft.
6. Error. A failed estimate shows "AI analysis failed. Please try again." and reopens the draft with its photos intact. If saving the reviewed meal fails, "Couldn't log the food. Try again." appears and the review stays open so it can be retried.
7. No camera permission. The sheet shows "Requesting camera permission..." then "Grant permission"; denying leaves the gallery pick available where the mode has one.
8. Camera failure. "Camera unavailable" with "Try again" (and "You can still choose a photo from your gallery." when the gallery works). An error Android recovers from by itself (`session/recoverable-error`) shows nothing and leaves the preview up.
9. All-in-one on. Settings → Tracking preferences → Nutrition → turn on "All-in-one camera" → Home → centre button (camera). Expected: the sheet opens with the title "Scan anything" and the "Auto" mode button.
10. Label from gallery. With All-in-one on, the camera sheet → "Choose from gallery" → pick a photo of a nutrition label. Expected: the label review opens, not the meal flow; nothing is logged until the review is confirmed.
11. Meal then Change. With All-in-one on, pick a meal photo from the gallery. Expected: it is read as a meal and the "Read as a meal" notice shows; "Change" opens the "What's in this photo?" sheet.
12. Barcode with no product. Scan a barcode that has no product. Expected: "Read the label", "Search by name" and "Create food" are offered, with the barcode filled in where it applies.
13. Camera permission denied. Deny camera permission in Auto. Expected: "Choose from gallery" still works.

## Programmatic interaction

- No route of its own: the sheet is a modal over Home or the Food diary. Open the Food tab (`/app/nutrition/food`) and use "Add food to …" → "AI camera".
- testIDs: `camera-cancel-processing` (the processing cancel control in `SmartCameraShell.tsx`), `camera-confirm` (the check button of a live label reading), `label-fill-with-ai`, and with All-in-one camera on `camera-mode-button`, `camera-gallery-without-permission`, `read-as-meal-change` and the photo-choice rows `photo-choice-label`, `photo-choice-meal`, `photo-choice-barcode`, `photo-choice-search`, `photo-choice-create`, `photo-choice-retake`. Shutter and photo tiles have none; use accessible text such as "Choose from gallery", "Add a photo", "Estimate", "Discard".
- The web camera needs the browser's camera permission; the modal fixtures at `/app/test/modals` are the source of the layout-audit and store captures for modal screens.
- Stored result: the logged meal's `nutrition_logs` rows, with `group_id` for a multi-food meal; no table changes until the review is confirmed.

## Verification

- After a barcode scan and "Add to <meal> · <day>", one `nutrition_logs` row exists for the product on the chosen day.
- After an AI meal estimate and confirm, the diary shows the meal (a group when it has several foods) and the first photo is attached to it.
- If saving a reviewed meal fails, the error appears and the review remains open with the estimate.
- Photo count: the draft never exceeds five photos (`MAX_MEAL_PHOTOS` in `utils/mealPhotoDraft.ts`); a refused add leaves the draft unchanged.
- Label scan: the review shows the label's fiber, and carbs include fiber (on a label that leaves fiber out they read higher than printed by that amount). The energy is read from the label's own text, in kcal or kJ, and shown in the person's Energy unit: on "Auto" a label printing both gives its kcal figure and a kJ-only label is converted; with "kcal" or "kJ" picked that figure is the one asked for, and a label that only prints the other one is still read in the unit it prints. A barcode whose digits are printed on the label is saved with the food unless another of the person's foods already has it; without one, or with a check digit that does not match, the food has no barcode.
- Keep-awake: the screen stays awake while a barcode scanner or the live label reader is running and during processing; it follows the system timeout in other modes.
- Live label: nothing is logged by a reading; the food is created only when the form is saved.
- Web: the shutter returns the current preview frame; scanning works only where the browser grants the camera.
- Auto: nothing is logged before the existing review is confirmed. Product rules for the label verdict are in `data/rules/nutrition.json` key `photoRouting`.
- Covered by tests: the draft reducer and photo sheet (`MealPhotoDetailsModal.dom.test.tsx`, `useMealCameraSession.dom.test.tsx`), the estimate hooks, the review rules (`mealEstimateReview.test.ts`), meal logging through the camera (`smartCameraMealLogging.test.ts`), keep-awake (`cameraKeepAwake.dom.test.tsx`), camera call-to-action guards (`cameraCallToActionGuards.test.ts`), shutter and warm-up (`cameraShutter.test.ts`, `cameraWarmUp.test.ts`), the error boundary (`CameraErrorBoundary.dom.test.tsx`), and the All-in-one additions: the routing rules (`photoRouting.test.ts`), the label text rules (`nutritionLabelText.test.ts`), the choice sheet (`PhotoChoiceSheet.dom.test.tsx`), the mode button (`CameraModeButton.dom.test.tsx`), the routing hook (`usePhotoRouting.dom.test.tsx`) and the sheet in Auto (`smartCameraAllInOne.dom.test.tsx`), and live label reading: the pure rules (`liveLabel.test.ts`, `liveLabelFields.test.ts`), the reader loop (`useLiveLabelReader.dom.test.tsx`) and the camera wiring (`smartCameraLiveLabel.dom.test.tsx`).

## Implementation references

- Camera device and permission: `components/CameraView.tsx` (`useUsableCameraDevice`, `useHasCamera`, `useCameraPermissions`), `utils/cameraAvailability.ts`, `components/CameraView.web.tsx`, `components/CameraErrorBoundary.tsx`.
- Sheet and modes: `components/modals/SmartCameraModal.tsx`, `components/modals/SmartCameraShell.tsx`, `components/SmartCameraModePicker.tsx`, `components/SmartCameraFrame.tsx`, `context/SmartCameraContext.tsx` (`openCamera` does nothing without a camera).
- Barcode: `components/modals/BarcodeCameraModal.tsx`, `components/modals/useBarcodeCameraModal.tsx`.
- AI meal photo flow: `components/camera/useMealCameraSession.ts`, `components/camera/MealPhotoDetailsModal.tsx`, `components/camera/useMealPhotoEstimate.ts`, `components/camera/MealDraftButton.tsx`, `components/camera/mealEstimateReview.ts`.
- Live label: `components/camera/useLiveLabelReader.ts` (snapshot, OCR, repeat), `utils/liveLabelSession.ts` (frames and photo kept), `utils/liveLabel.ts` (pooling, check, status), `components/camera/LiveLabelPanel.tsx` (status and tiles), `utils/liveLabelFields.ts` and `components/nutrition/LabelCapturePanel.tsx` (prefilled form); numbers in `data/rules/nutrition.json` → `liveLabel`.
- Label text: one name list for ten languages and Chinese; `services/labelOcr.ts`, `utils/cyrillicLookalikes.ts` (`docs/RESEARCH.md` → Label languages).
- Label photo: `components/camera/useLabelScanSession.ts` (AI, or code alone without AI); `utils/labelEnergy.ts` reads the energy, `utils/aiLabelProduct.ts` makes the AI reply the reviewed product, `FoodService.createFromAiLabel` saves it.
- Gallery: `utils/galleryImagePicker.ts`.
- Auto: `components/camera/usePhotoRouting.ts` (check order), `utils/photoRouting.ts` (verdict), `utils/nutritionLabelText.ts` with `data/nutritionLabelTerms.json` (on-device text), `components/camera/PhotoChoiceSheet.tsx`, `components/camera/CameraModeButton.tsx`, `components/camera/ReadAsMealNotice.tsx`, and `utils/barcodeScanner*.ts` (per-platform barcode reading).
- Widget entry: `app/+native-intent.tsx`; drained in `app/app/(tabs)/index.tsx`.

## Gotchas

- Intended: when the browser reports no camera at all (no camera device, or no `navigator.mediaDevices`), the permission gate says "No camera was found on this device…" (`food.aiCamera.noCamera`) with a Close button and no "Grant permission" button. Other denials keep the grant button (`utils/webCameraPermissions.ts` maps the no-camera case to `restricted`).
- Intended: the meal photos, name, note, origin, added fat and tags, and an estimate still waiting for review (with replaced foods and portion), are autosaved for 24 hours. Reopening AI meal mode offers "Resume draft" or "Discard". Resuming applies the photos or reopens the review. Logging or discarding clears the draft. Barcode and label modes never restore.
- Intended: barcode scanning has no shutter, and every still capture is cropped before it is processed.
- Intended: the first photo is the one saved with the meal; the other photos only inform the estimate.
- Intended: the Apple on-device model cannot read meal photos, so the AI meal mode is not offered with it.
- Observed: `food.aiCamera.onDeviceNotSupported` ("configure OpenAI or Gemini") is never read, so an Apple on-device user sees the AI meal entry disappear without an explanation.
- Intended: the camera never logs anything by itself; every estimate ends in a review.
- Intended: the live reader reads the whole preview, not only the framed area; the frame only helps with aiming.
- Intended: a label that prints no energy, or whose macros do not add up to it, is never marked as checked; the check button is the way to use it.
- Intended: once a macro is read the shutter is gone, also with AI configured; the AI is reached through "Fill it in with AI" in the form.
- Observed: with All-in-one camera off, the widget's `open-camera` opens barcode scan with text search; I found no widget action that opens an AI mode.
- Intended: the model only copies the energy text; code decides the unit (`docs/RESEARCH.md` → Reading a label's energy).
- Intended: a label scan also keeps the saturated fat, sugar and sodium (or salt) printed on the label; one that is not printed is left out. A cloud AI provider copies them itself.
- Intended: with on-device AI, or a local server that is sent the text, code checks the AI against the recognised text: energy, fat, carbs, protein, fiber and the weight are replaced by the printed ones when they add up to the printed energy, and saturated fat, sugar and salt are read there too. When nothing adds up, the AI's macros stay. On web the text comes without positions, so this works on fewer labels. A local server that is sent the photo gets none of it.
- Intended: a barcode in the photo wins over label text and over a meal.
- Intended: Auto never treats a barcode with no product as a meal.
- Intended: the phone recognizers read no Cyrillic; Russian is restored from look-alikes and reads less often.
- Observed: a blurry label may be read as a meal ("Change" recovers).
- Intended: on web, Russian labels read only with the app in Russian.
- Observed: on web the first text read downloads a language file.

## Verification status

- Source: inspected the camera components, the sheet and its modes, the meal photo draft and the widget entry.
- Tests: draft, estimate, review, keep-awake, call-to-action and shutter rules are unit or DOM tested, and so are the All-in-one routing, label text, choice sheet and mode button; no test drives the camera hardware.
- Runtime: exercised on web, 2026-12-24, All-in-one on, with a stand-in camera feed and stand-in AI and product replies: live barcode, transfer code, gallery barcode, label and meal photos, "Change", the mode button, denied permission with a gallery pick, and Russian at 360×640. Not exercised on a phone.
