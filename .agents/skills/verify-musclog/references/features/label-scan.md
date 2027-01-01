---
id: label-scan
title: Label scan
summary: Read a nutrition label with the camera, live on the phone or with AI, check what was read, and save it as a food.
area: food
platforms: [android, ios, web]
status: shipped
keywords: [nutrition label, label scan, ai label, ocr, text reader, label reader]
gates: [isAiConfigured, hasCamera]
sources:
  - components/modals/AILabelContextModal.tsx
  - utils/aiLabelProduct.ts
  - utils/labelEnergy.ts
  - utils/labelNutrients.ts
  - utils/liveLabel.ts
  - utils/liveLabelFields.ts
  - utils/liveLabelSession.ts
  - utils/liveLabelSupport.ts
  - services/labelOcr.ts
  - services/textReader.ts
  - services/textReader.ios.ts
  - services/textReader.android.ts
  - services/textReaderOffer.ts
  - services/OcrService.ios.ts
  - services/OcrService.android.ts
  - utils/textReaderFiles.ts
  - utils/offersLabelReader.ts
  - services/downloadedTextReader.ts
  - modules/ppocr/**
  - hooks/useCanReadText.ts
  - hooks/useHasDownloadedReader.ts
  - utils/ocrErrors.ts
  - components/nutrition/LabelCapturePanel.tsx
  - utils/labelTable.ts
  - utils/cyrillicLookalikes.ts
  - utils/labelWeight.ts
  - utils/ocrRows.ts
  - components/camera/useLabelScanSession.ts
  - components/camera/useLiveLabelReader.ts
  - components/camera/LiveLabelPanel.tsx
  - components/modals/TextReaderSettingsModal.tsx
  - app/app/onboarding/label-reader.tsx
tests:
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
  - components/camera/__tests__/LabelEnergyUnitButton.dom.test.tsx
  - services/__tests__/textReader.android.test.ts
  - services/__tests__/textReader.ios.test.ts
  - services/__tests__/textReaderOffer.test.ts
  - utils/__tests__/textReaderFiles.test.ts
  - utils/__tests__/ocrNativeErrors.test.ts
  - services/__tests__/OcrService.android.test.ts
settings: [label_energy_unit, use_ocr_before_ai]
testIds: [label-reader-continue]
related: [smart-camera, food-logging, food-database, ai-providers, on-device-ai, onboarding, settings, whats-new]
runtime: []
---

# Label scan

## Overview

The camera's label mode reads the nutrition table on a package and turns it into a food, so a product that no database has can be logged without typing its figures. On Android and iOS the phone reads the live camera picture itself, before any photo is taken, once it has a text reader. With an AI set up the mode can also send a photo to it. Nothing is saved until the person saves the food. The camera sheet around it is described in [smart-camera](smart-camera.md).

## Availability

- The label mode needs something that can read the label: an AI that reads photos, or the phone's text reader. It is "AI label" with AI configured (`isAiConfigured`), "Label scan" without. So without AI a phone with a text reader offers it, and one without it, and web without AI, does not. On web it needs AI, because the browser text reader gives no positions and nothing reads the live picture there.
- Text reader: nothing reads live, and "OCR before AI" is hidden, until the phone has one. On Android the phone's own is the Google Play services recognizer: the app checks for it at launch, which also asks Play services to fetch it. On iPhone it is a download or an import of one of two readers: the larger PP-OCRv6 (six files, about 40 MB) or the smaller PP-OCRv4 (four files, about 16 MB). Android offers the same two as an option: once one is installed every label read uses it, and ML Kit is used again when it fails or is deleted. One reader is kept: installing one removes the other, and starting a download or import stops the other's. Both are offered after onboarding and in Settings → Food and nutrition → "Label reader" (see [settings](settings.md)). Without it, an AI that reads photos gets the photo itself; on-device AI that reads only text cannot read labels; the choice sheet leaves out the label choice and, on iPhone, says the reader is not set up; Auto asks "label or meal?" instead of deciding from the text; and a widget or What's new link to label mode opens barcode scan.
- The camera needs hardware: see [smart-camera](smart-camera.md).

## Sub-features

- `ai-label-scan`: a nutrition label. On phones the live picture is read (`live-label`), and there is still a shutter until a macro has been read. With AI configured the shutter and gallery photos go to the AI (through the phone's text reader first when it has one and "OCR before AI" is on or the AI is on-device; straight to the AI otherwise); without AI they are read on the phone, and a photo with nothing readable says "Couldn't read any values from that photo."
- `live-label`: the title is a small "Read a label", a status line says what is happening (ending, after about 16 reads without success, in a tip to add light or tilt the pack), and four tiles show energy, protein, carbs and fat, faded until they add up. Reads repeat about twice a second and are pooled. A reading counts as checked when the same figures add up to a printed energy in two reads: the phone buzzes and "Create custom food" opens with them, and the next read starts fresh. Android downloads its text reader on first use; the status says so.
- `label-check`: once one of protein, carbs or fat has been read, the shutter becomes a check button (testID `camera-confirm`) that opens "Create custom food" with whatever was read, to be completed by hand.
- `label-form`: the form opened from a reading shows the frame it came from (tap to zoom), a line saying whether the figures were checked, the values per 100 g (per serving, noted, if no weight is read), the barcode that was not found when there was one, and, with AI configured, "Fill it in with AI" (testID `label-fill-with-ai`), which crops the frame and sends it to the AI instead. Saving closes the camera. The name is always typed by the person.
- `label-energy-unit`: in "AI label" mode a button beside the context button shows "Auto", "kcal" or "kJ" and cycles through them; the context sheet ("About this label") has the same three under "Energy on the label", saved by "Apply context" (Cancel changes nothing), plus "Note about the label" (no description or quick tags). The unit choice is remembered until changed; it starts at "Auto", does not follow the Energy unit setting and does not change it. A note is dropped when the camera closes, and the meal's note is never sent with a label.
- `text-reader` (Android and iPhone): two "Label reader" model cards, the larger first, each with "Download", "Pause", "Resume", "Import from files" and "Delete label reader". With one installed, the other's card says getting it replaces the installed one. They are on the screen after onboarding and in Settings → Food and nutrition → "Label reader". On Android the cards compare each reader with the built-in one (the smaller reads less than it), and deleting says label scanning goes back to that one. The smaller card says it cannot read Russian labels when the app is in Russian. The smaller reader an iPhone downloaded with 2.24.11 stays installed.

## User navigation

- Camera → the mode "AI label" or "Label scan" (see [smart-camera](smart-camera.md)). With All-in-one camera on, "Auto" reads labels too.
- What's new's "Try label scan" and the route `/app/camera?mode=label` open it.
- "Read the label" on the dialog of a barcode with no product.
- Downloaded reader: the screen after onboarding ("Scan nutrition labels" on iPhone, "Read labels better" on Android), Settings → Food and nutrition → "Label reader", and on iPhone the "Get the label reader" What's new page after an update.
- Titles: "Read a label" on phones, "Scan a label" on web.

## User journeys

1. Label, live (phone). Camera → label mode → frame the nutrition table and hold still. Expected: the tiles fill in; when they add up to the printed energy the phone buzzes and "Create custom food" opens with them; type the name and save.
2. Label, partly read (phone). Same with a macro line covered. Expected: the check button replaces the shutter; it opens the form with the other figures and the missing one empty.
3. Label, AI. AI configured → label mode → shutter before anything is read. Expected: "Processing nutrients" then a review; log from the review.
4. Download a reader. Settings → Food and nutrition → "Label reader" → "Download" on either card. Expected: a progress bar, then "Ready. Label scanning uses this reader."; on iPhone the label mode and its live reading are now offered, on Android labels are read with it from then on. Downloading the other one afterwards leaves only that one ready.
5. Import a reader. On its card choose "Import from files" and pick all of its files. Expected: the same ready state. Picking only some of them is refused and nothing is installed.
6. Delete the reader. "Delete label reader" → confirm. Expected: on iPhone without AI the label mode is no longer offered; on Android labels are read with ML Kit again.
7. AI without a reader. AI that reads photos set up, no text reader → label mode → shutter. Expected: the photo itself goes to the AI and a review opens.

## Programmatic interaction

- No route of its own in the camera: `/app/camera?mode=label` opens the sheet in label mode when it is offered, otherwise barcode scan. The onboarding screen is `/app/onboarding/label-reader` (query `nextRoute`).
- testIDs: `camera-confirm` (the check button of a live reading), `label-fill-with-ai`, `label-reader-continue`.
- Web has no text reader download and no live reading, so the web build cannot show the download states.

## Verification

- Label scan: the review shows the label's fiber, and carbs include fiber (on a label that leaves fiber out they read higher than printed by that amount). The energy is read from the label's own text, in kcal or kJ, and shown in the person's Energy unit: on "Auto" a label printing both gives its kcal figure and a kJ-only label is converted; with "kcal" or "kJ" picked that figure is the one asked for, and a label that only prints the other one is still read in the unit it prints. A barcode whose digits are printed on the label is saved with the food unless another of the person's foods already has it; without one, or with a check digit that does not match, the food has no barcode.
- Live label: nothing is logged by a reading; the food is created only when the form is saved.
- iPhone without the reader and without AI: the camera offers no label mode, and the choice sheet says the reader is not set up.
- Removing "Downloaded models" in Settings → Storage also removes the downloaded reader.
- Covered by tests: the pure rules (`liveLabel.test.ts`, `liveLabelFields.test.ts`), the reader loop (`useLiveLabelReader.dom.test.tsx`), the camera wiring (`smartCameraLiveLabel.dom.test.tsx`), the photo path with and without a reader (`useLabelScanSession.dom.test.tsx`), when each platform counts as ready (`textReader.ios.test.ts`, `textReader.android.test.ts`), Android's choice between the two readers (`OcrService.android.test.ts`) and when onboarding offers it (`textReaderOffer.test.ts`). The native engine loading the downloaded files is not covered by tests.

## Implementation references

- Live label: `components/camera/useLiveLabelReader.ts` (snapshot, OCR, repeat), `utils/liveLabelSession.ts` (frames and photo kept), `utils/liveLabel.ts` (pooling, check, status), `components/camera/LiveLabelPanel.tsx` (status and tiles), `utils/liveLabelFields.ts` and `components/nutrition/LabelCapturePanel.tsx` (prefilled form); numbers in `data/rules/nutrition.json` → `liveLabel`.
- Label text: one name list for ten languages and Chinese; `services/labelOcr.ts`, `utils/cyrillicLookalikes.ts` (`docs/RESEARCH.md` → Label languages).
- Text reader availability: `services/textReader.ios.ts` (downloaded or imported files, `services/localModels/installedTextReader.ts` over `localTextReaderStores`), `services/textReader.android.ts` (probes the Play services recognizer, or the download), `services/textReader.ts` (web: always able), `hooks/useCanReadText.ts`, `hooks/useHasDownloadedReader.ts`.
- Downloaded reader: `services/downloadedTextReader.ts` loads the files and maps lines, `utils/textReaderFiles.ts` picks the recognizer (Russian has its own) and thresholds; the engine is `@gutenye/ocr-react-native` on iPhone (`services/OcrService.ios.ts`) and `modules/ppocr` on Android (`services/OcrService.android.ts`).
- Label photo: `components/camera/useLabelScanSession.ts` (AI, or code alone without AI); `utils/labelEnergy.ts` reads the energy, `utils/aiLabelProduct.ts` makes the AI reply the reviewed product, `FoodService.createFromAiLabel` saves it.
- Offer after onboarding and in Settings: `services/textReaderOffer.ts`, `app/app/onboarding/label-reader.tsx`, `components/modals/TextReaderSettingsModal.tsx`; the files are `TEXT_READER_MODEL` in `constants/localModels.ts`.

## Gotchas

- Intended: the live reader reads the whole preview, not only the framed area; the frame only helps with aiming.
- Intended: a label that prints no energy, or whose macros do not add up to it, is never marked as checked; the check button is the way to use it.
- Intended: once a macro is read the shutter is gone, also with AI configured; the AI is reached through "Fill it in with AI" in the form.
- Intended: the model only copies the energy text; code decides the unit (`docs/RESEARCH.md` → Reading a label's energy).
- Intended: a label scan also keeps the saturated fat, sugar and sodium (or salt) printed on the label; one that is not printed is left out. A cloud AI provider copies them itself.
- Intended: with on-device AI, or a local server that is sent the text, code checks the AI against the recognised text: energy, fat, carbs, protein, fiber and the weight are replaced by the printed ones when they add up to the printed energy, and saturated fat, sugar and salt are read there too. When nothing adds up, the AI's macros stay. On web the text comes without positions, so this works on fewer labels. A local server that is sent the photo gets none of it.
- Intended: on iPhone the text reader is not part of the app; it is downloaded or imported, and until then label reading needs an AI that reads photos.
- Intended: ML Kit reads no Cyrillic; Russian is restored from look-alikes. The downloaded reader reads Cyrillic only with the app in Russian, so in another language a Russian label reads worse with it than with ML Kit (`docs/RESEARCH.md` → A larger text reader).
- Intended: a live reading takes longer to lock with the downloaded reader than with ML Kit.
- Intended: on web, Russian labels read only with the app in Russian.
- Observed: on web the first text read downloads a language file.

## Verification status

- Source: inspected the live reader, the label photo path, the text reader services and the screens that offer it.
- Tests: rules, reader loop, camera wiring, availability and offer are unit or DOM tested; no test drives camera hardware or the native text readers.
- Runtime: not exercised.
