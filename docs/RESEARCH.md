# Musclog — Research Notes

This file consolidates the research that still informs the product or implementation. Historical
code dumps, speculative week-by-week plans, repeated setup instructions, and conclusions superseded
by the current code have been removed. For implementation rules use `AGENTS.md`; for incident
history use `docs/FIXES.md`.

## Scheduled blog posts

A post whose frontmatter `date` is after today (UTC) is not published. `readBlogPostSummaries` (`utils/blogPosts.server.ts`) drops it, so no route, listing, category, tag, count or static parameter exists for it, `loadBlogPost` refuses it, and `scripts/generate-web-seo-files.js` leaves it out of the sitemap and every count. Loader and generator read the one rule in `components/website/blogRoutes.js` (`isBlogPostPublished`, `blogDateKey`, `showsScheduledBlogPosts`). The development server (`NODE_ENV=development`) shows scheduled posts so they can be previewed; every export and the Pages build hides them. A post with no valid `YYYY-MM-DD` date fails the generator.

The site is static files, so a post can only appear when a build runs. `deploy-website.yml` therefore also runs daily at 00:10 UTC. Its `due` job (`scripts/blog-posts-due.js`, no dependencies installed) answers `due=true` for a push or a manual run, and for a scheduled run only when some post carries today's date; the build and deploy jobs wait on it. A post dated 26 December goes live a little after 00:10 UTC on the 26th (01:10 or 02:10 in the Netherlands), or on the first push or manual run after that. The day is the UTC calendar day, so a post is never public earlier than its date anywhere. GitHub switches off scheduled workflows in a public repository after 60 days without repository activity; a missed run is made up by the next push or a manual run.

## Nutrition and energy balance

### Current calculation model

`utils/nutritionCalculator.ts` is the implementation source of truth.

For a new user, BMR is calculated with Mifflin–St Jeor unless a body-fat value between 5% and 60%
is available. With body fat, the app uses Katch–McArdle:

```text
Mifflin–St Jeor base = 10 × weightKg + 6.25 × heightCm − 5 × age
male                 = base + 5
female               = base − 161
other                = base − 78

leanBodyMassKg       = weightKg × (1 − bodyFatPercent / 100)
Katch–McArdle BMR    = 370 + 21.6 × leanBodyMassKg
```

The population fallback multiplies BMR by the selected activity factor. When sufficient intake and
weight history exists, the app instead estimates observed TDEE from energy intake and the energy
stored or released by changing fat and lean mass. If body-composition endpoints are missing, the
Forbes/experience model estimates the split. The result is adjusted from the period average toward
the terminal state using tissue-specific resting costs, activity scaling, and adaptive
thermogenesis.

The current constants are 13 kcal/kg/day for lean tissue, 4.5 kcal/kg/day for fat tissue, and
20 kcal/day per kg for the adaptive component. Older notes used 15 for the last value; the current
code and its tests win. Likewise, the implementation no longer treats every kilogram as a flat
7,700 kcal when body composition is available: fat and lean tissue have different energy densities
and gain/loss costs.

Body-fat measurements are treated as uncertain. The onboarding projection computes a ±4 percentage
point band around the entered value and surfaces a range rather than false precision.

### Trend weight

`utils/trendWeight.ts` produces the canonical daily series:

- Multiple readings on one calendar day are averaged.
- Missing days between observations are linearly interpolated; the series is never extrapolated
  beyond the first or last reading.
- An EWMA with alpha 0.10 smooths the daily sequence.
- Bounded chart and analysis reads include a 28-day warm-up so overlapping date windows agree.
- Non-finite and non-positive readings are excluded from the smoothing input.

Progress charts, nutrition charts, check-ins, and empirical-TDEE endpoints share this series. The
remaining limitation is that empirical TDEE uses its start/end values rather than a fit over every
point; whole-series regression is tracked in `docs/FUTURE_FEATURES.md`.

### Macronutrients and label conventions

There are intentionally two carbohydrate meanings:

- Stored foods and nutrition logs use **total carbohydrate including fiber**.
- Nutrition goals use **digestible/net carbohydrate**, with fiber as a separate energy-bearing
  target.

Provider data is normalized once at ingestion through `utils/carbsConvention.ts`:

| Source                  | Source convention                     | Ingestion rule                                                                                                     |
| ----------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| USDA                    | Total carbohydrate includes fiber     | Keep the value, through the common helper.                                                                         |
| US/Canadian labels      | “Total Carbohydrate” includes fiber   | Keep as total.                                                                                                     |
| EU labels               | Available carbohydrate excludes fiber | Add fiber to form stored total.                                                                                    |
| Musclog supermarket API | EU/net                                | Add fiber.                                                                                                         |
| AI estimates            | Prompt defines net carbs              | Add fiber.                                                                                                         |
| Open Food Facts         | Mixed and not explicitly tagged       | Prefer `carbohydrates-total`; otherwise compare stated kcal against both interpretations; otherwise assume EU/net. |
| Manual entry            | User setting                          | Convert according to whether the user says the label includes fiber.                                               |

Energy and progress calculations use `digestibleCarbs(carbs, fiber)` rather than reimplementing the
subtraction. Goal energy is `4 × protein + 4 × netCarbs + 9 × fat + 2 × fiber`.

Open Food Facts exposes raw nutriments, attribute evaluations, and generated knowledge panels. The
app should not couple UI to those provider-specific structures. Each provider mapper produces the
app's canonical nutrition shape and `FoodDisplayQuality` once; UI reads the normalized object.
Nutri-Score, Eco-Score, NOVA, and labels are provider quality metadata, while USDA deliberately
provides none.

### Evidence retained

- Mifflin et al., “A new predictive equation for resting energy expenditure in healthy
  individuals” (1990): <https://pubmed.ncbi.nlm.nih.gov/2305711/>
- Institute of Medicine, Dietary Reference Intakes and AMDR (2005):
  <https://doi.org/10.17226/10490>
- Jäger et al., ISSN protein position stand (2017):
  <https://pubmed.ncbi.nlm.nih.gov/28642676/>
- Thomas, Erdman, and Burke, Nutrition and Athletic Performance (2016):
  <https://pubmed.ncbi.nlm.nih.gov/26920240/>
- Helms, Aragon, and Fitschen, natural bodybuilding recommendations (2014):
  <https://pubmed.ncbi.nlm.nih.gov/24864135/>
- Hall, “What is the required energy deficit per unit weight loss?” (2008):
  <https://pubmed.ncbi.nlm.nih.gov/17848938/>
- Müller et al., tissue loss and metabolic adaptation (2022):
  <https://pmc.ncbi.nlm.nih.gov/articles/PMC9151388/>
- FDA carbohydrate labeling, 21 CFR 101.9(c)(6):
  <https://www.ecfr.gov/current/title-21/section-101.9>
- EU food information regulation 1169/2011: <https://eur-lex.europa.eu/eli/reg/2011/1169/oj>
- Open Food Facts mixed-carbohydrate discussion:
  <https://github.com/openfoodfacts/openfoodfacts-server/issues/5675>

### Product research conclusions

Research across large calorie databases, micronutrient-focused trackers, adaptive nutrition apps,
weight-smoothing tools, and resistance-training products produced a consistent pattern:

- Database scale is useful, but inaccurate public entries erode trust. Local correction and strong
  normalization are more realistic for Musclog than owning a proprietary database.
- Deep micronutrient data needs a calm default surface and progressive disclosure.
- Trend weight reduces the emotional noise of daily scale changes; it now ships.
- Protein, resistance training, and energy expenditure should be more prominent because they match
  the app's strongest data and positioning.
- The most praised experiences usually provide one glanceable result with a transparent drill-down.
- Logging speed—recent/frequent meals, remembered servings, and quick add—matters more in daily use
  than another analytics screen.
- Notifications and streaks should be configurable and non-punitive.
- Progress photos are motivating but require a private, local-first comparison flow.

Those conclusions are translated into the prioritized backlog in `docs/FUTURE_FEATURES.md`.

## OCR and barcode scanning

### OCR decision

The 2026 Apple Silicon investigation compared Apple Vision wrappers, Guten OCR/ONNX, ML Kit,
Tesseract.js, cloud vision APIs, and commercial SDKs. Early notes proposed cloud OCR as a temporary
simulator escape hatch, but that is not the architecture that shipped.

Current platform split:

| Platform | OCR implementation                                          | Reason                                                                               |
| -------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| iOS      | `@gutenye/ocr-react-native` in `services/OcrService.ios.ts` | On-device and compatible with arm64 simulator/device builds after the local pod fix. |
| Android  | `rn-mlkit-ocr`, or the downloaded reader (`modules/ppocr`)  | ML Kit needs no files; the downloaded PP-OCR reader reads more labels (below).       |
| Web      | `tesseract.js` in `services/OcrService.web.ts`              | Browser-local implementation.                                                        |

The useful conclusion from the earlier comparison remains: simulator compatibility is a native
binary-distribution problem, not an OCR-accuracy problem. A cloud service avoids native linkage but
changes privacy, cost, offline behavior, and key management, so it should not be introduced merely
as a development workaround. The Apple Silicon compatibility patch is documented in `docs/FIXES.md`.

### Text reader download (2027-01-01)

The iPhone engine's PP-OCRv4 files (detection, recognition and angle classifier models plus the
character list, 16.2 MB) used to ship inside the app, so everyone carried them and few used them. They
are now `TEXT_READER_MODEL` (`constants/localModels.ts`), downloaded or imported like the other
on-device models: from `Jubinganga/musclog-text-reader` on Hugging Face at a pinned revision, with the
model mirror as fallback. The app patch removes the library's resource bundle, so the files are only
in the download. Apple's Vision text recognition, which needs no files, was left for later.

A phone can therefore have no text reader (an iPhone before the download; an Android phone whose Play
services has not fetched ML Kit yet). Label features are offered only when something can read a
label: the reader, or an AI that reads photos. With such an AI and no reader the photo goes straight to
it, skipping the OCR step. The download is offered after onboarding to everyone on a phone who tracks food,
has a camera and has not downloaded it, and in Settings; iPhones that update also get a What's new page.
Where an AI that reads photos is set up the reader is not required, and the offer says what it adds:
labels are spotted and read on the phone before the AI is asked. The AI's own reading of a photo is
unchanged unless "OCR before AI" is on or the AI is on-device.

### A larger text reader for both platforms (2027-01-01)

`TEXT_READER_MODELS` (`constants/localModels.ts`) offers two readers on Android and iPhone:

- `large`: PP-OCRv6 small (detector 9.9 MB, recognizer 21.2 MB), the East Slavic PP-OCRv5 recognizer
  used when the app is in Russian (7.9 MB), the angle classifier the engine loads but never runs
  (0.6 MB) and two character lists: 39.6 MB.
- `small`: the four PP-OCRv4 files 2.24.11 offered on iPhone, 16.2 MB. It cannot read Cyrillic, and
  on the table below it reads fewer labels than ML Kit, so on Android it is a choice, not an upgrade.
  The card says so.

Android falls back to ML Kit when no reader is installed or it fails
(`services/OcrService.android.ts`); an iPhone needs one.

Each reader has its own store, and one reader is kept: a download or import that is going ahead stops
the other store's (one refused for lack of room does not), and installing removes the other reader.
That makes the choice the person's download, with no setting beside it. `services/localModels/installedTextReader.ts` is what the rest of the app asks.
The small reader keeps the folder and saved download state 2.24.11 used (`reader`), so an iPhone that
has it stays installed. Replacing its manifest with the larger one under the same store would have
deleted it instead: a store treats a folder with another model id as a broken install, not as an
older version.

Both platforms run the same C++. Android compiles it in `modules/ppocr`, because the library's own
Android bridge reads on the JS thread. The patch also raises the recognizer's line width cap from 480
to 3200 px (a long line was squeezed and lost words), stops copying the whole picture for every line,
and on Android holds ONNX Runtime to two threads without spinning. Each detector uses the thresholds it
was published with (`utils/textReaderFiles.ts`).

Measured on a laptop with that code, one photo per label, code alone, on 497 Open Food Facts label
photos. "Right": energy, fat, carbs and protein added up and matched. "Wrong": they added up and did
not match.

| Reader                                | Right | Wrong |
| ------------------------------------- | ----- | ----- |
| ML Kit (read on a Pixel)              | 30%   | 8%    |
| PP-OCRv4 (the small reader)           | 27%   | 6%    |
| PP-OCRv6 small, 480 px lines          | 44%   | 11%   |
| PP-OCRv6 small, 3200 px lines (large) | 46%   | 12%   |
| PP-OCRv6 medium (139 MB)              | 47%   | 14%   |
| PP-OCRv6 tiny                         | 34%   | 10%   |
| PP-OCRv5 Latin                        | 35%   | 12%   |

- On 20 hand-checked kitchen labels (app-size crops): ML Kit read 12, PP-OCRv4 10, the large reader
  16, none wrong. On 20 drawn labels: 20, 6 and 18 read in full, so ML Kit is still better on clean
  print.
- On 33 Russian photos: ML Kit 21% right and none wrong, the East Slavic recognizer 24% and 3%, the
  main recognizer 3%. A Russian label scanned with the app in another language therefore reads worse
  with the download than without it.
- On a Pixel 6 (same code, command line, 162 photos): model load 0.18 s, median 1.7 s a photo, p90
  2.6 s, slowest 4.8 s, peak memory 411 MB. A live reading needs two agreeing looks, so it locks later
  than with ML Kit.
- Not measured: anything on an iPhone with the new files, and how often pooling live looks beats one
  photo.

### Barcode decision

Live scanning uses `react-native-vision-camera` on native and `react-zxing` on web. Static image
scanning is a separate abstraction:

- iOS uses `@react-native-ml-kit/barcode-scanning` and filters EAN-13, EAN-8, UPC-A, and UPC-E.
- Android uses `react-native-barcodes-detector`.
- Web image processing lives in the web file utilities.

`@react-native-ml-kit/barcode-scanning` is a standard autolinked React Native native module; it
does not need a custom Expo manifest plugin. The previously proposed
`GmsBarcodeScanningDelegateActivity` plugin targeted Google's separate Code Scanner activity, not
ML Kit processing of an existing image, and was rejected.

References:

- <https://github.com/a7medev/react-native-ml-kit/tree/main/barcode-scanning>
- <https://docs.expo.dev/modules/autolinking/>
- <https://developers.google.com/android/reference/com/google/mlkit/vision/barcode/BarcodeScanning>
- <https://developers.google.com/ml-kit/vision/barcode-scanning/code-scanner>

### Reading a label's energy (2026-12-10)

Labels print kJ, kcal or both, and the local models kept returning the wrong one. Measured before
changing it: 22 label texts as OCR gives them (12 with both units, 5 kcal only, 5 kJ only; English,
Dutch, Portuguese, German, Polish, Russian, French; inline and table layouts), the same labels drawn
as clean images for the vision tests, LFM2.5-VL-450M Q4_0 and LFM2.5-1.2B Instruct Q4_0 in
llama.cpp b13043, temperature 0, with the reply held to a JSON schema as llama.rn does it. Synthetic
labels, not real photos; cloud models were not measured. Harness and raw replies are in the separate
`musclog-benchmarks` repository, `2026-12-10-label-energy/`.

Energy read correctly from the OCR text:

| What the model was asked for                                           | 450M                          | 1.2B  |
| ---------------------------------------------------------------------- | ----------------------------- | ----- |
| Copy the energy as printed into a string, code reads the unit (in use) | 22/22 (21 without the backup) | 22/22 |
| Before: a number field named `kcal` or `kj`, the right one given       | 19/22                         | 18/22 |
| A separate request first: "kJ, kcal or both?" (unit answer only)       | 7/22                          | 12/22 |

Earlier round on 12 labels, same setup:

| Schema                                   | 450M | 1.2B |
| ---------------------------------------- | ---- | ---- |
| One required number named after one unit | 6/12 | 5/12 |
| `kcal` and `kj`, both optional           | 1/12 | 1/12 |
| `kcal` and `kj`, both required           | 5/12 | 5/12 |
| `kcal` and `kj`, required and nullable   | 5/12 | 5/12 |
| `anyOf`: at least one of the two         | 7/12 | 8/12 |
| A number plus a `unit` enum              | 3/12 | 5/12 |

From the image, 450M only (the 1.2B has no vision): the old number field 7/22, the copied string 3/22
(10/22 with the field last in the schema), one `energy` number 1/22, image plus OCR text in one
request 2 to 3/22.

What it means:

- **Small models copy well and classify badly.** Asked for `kcal`, both put the kJ figure in it about
  half the time. Asked which units a label has, the 450M says "kcal" and the 1.2B "both".
- **Optional energy fields are skipped** (10 or 11 of 12 replies had no energy at all). "At least one
  of the two" has to be one required field, and a string holds one figure or both.
- **The wording matters.** "copy the energy value word for word, with its unit" beat "copy the whole
  energy line", which made the 450M copy the "per 100 g" heading. A field called `energyLine` did far
  worse than `energyText`.
- **The photo is no help to the 450M**, alone or beside the OCR text, so on-device label reading stays
  OCR text only.
- **A macro-based unit check cannot work for every food**: alcohol carries energy no macro shows, so a
  wine's 83 kcal was converted to 20. It was removed.

What `readLabelEnergyKcal` (`utils/labelEnergy.ts`) does with the copy: two figures about 4.184 apart
are the kcal and kJ of the same energy; otherwise the figure with the picked unit (kcal when nothing
is picked), else any figure with a unit. When the OCR text names only one unit, that unit wins over
whatever the model wrote ("230 kJ" for a US label's "Calories 230"). When the copy holds no figure, it
is read from the OCR text. That backup exists only on the OCR path.

Picking a unit changes the instruction to "the energy in kcal" or "the energy in kJ". Replayed through
the shipped code, including labels that do not print the picked unit: kcal picked 34/34 (450M) and
32/34 (1.2B), kJ picked 34/34 and 34/34.

### Reading a label by code (2026-12-28)

The small models misread real labels far more often than typed ones, so on-device AI and a local
server that reads the label as text are corrected by code, in four steps:

1. **Rows from positions.** Text recognition returns the names and the amounts of a table as separate
   blocks. `ocrRowsText` (`utils/ocrRows.ts`) rebuilds the rows from where each line sits in the photo.
2. **A table.** `readTable` (`utils/labelTable.ts`) finds the amounts of each nutrient per column, with
   the names in `data/nutritionLabelTerms.json`, and undoes the common misreads: a "g" read as 9 (also
   one standing apart, when the label has at least two), the letter O as 0, the comma lost after a
   leading zero ("05g" is 0,5 g) and a name broken by a hyphen across two lines. A figure without a
   unit is dropped when another line of the same nutrient has one, except a decimal ending in 9: a
   reader gave "8,99" for "8,9g" on the carbohydrate line, and dropping it took the sugar figure beside
   the name's Spanish line as the carbs.
3. **The sum decides.** Fat, carbs and protein are accepted only when they add up to an energy figure
   printed on the label (`labelCheck` in `data/rules/nutrition.json`: 4.5% or 5 kcal; fiber counted
   either way, sugar alcohols at 2.4 kcal/g). The model may supply one of the three when its row is
   unreadable, or all three, never two. Of several that fit, fewest model values wins, then the 100 g
   column. A sum is refused when fat, protein and the larger of carbs and fiber weigh more than the
   column holds (`mealPlausibility` mass tolerance): a phone read "5,7g" of protein as 579, and 57 g
   passed the energy check because fiber may be subtracted. A zero energy is ignored when the label
   also prints a real one: stray zeros once added up to a label of all zeros.
4. **The weight** (`columnWeights`, `utils/labelWeight.ts`) follows from which energy column fitted, so
   the model's own weight is not used.

When nothing adds up, the model's macros stay, only the weight is corrected, and saturated fat, sugar
and salt are kept only if all three macros of the model match one column.

**Measured** on photos from Open Food Facts with Google's text recognition and the values people
entered, only labels whose entered values are readable in the text; llama.cpp b10256 on a laptop.
A label counts as right when energy, fat, carbs and protein per 100 g are all right. "Aside" labels
were not used to build the reader, except for one misread noticed there ("every number ends in 9").

| Labels            | 450M before | 450M after | 1.2B before | 1.2B after |
| ----------------- | ----------- | ---------- | ----------- | ---------- |
| Used for building | 1 of 78     | 62 of 78   | 6 of 63     | 50 of 63   |
| Aside             | 5 of 73     | 55 of 73   | 5 of 65     | 51 of 65   |
| Aside, text only  | 5 of 73     | 32 of 73   | 5 of 65     | 32 of 65   |

- The code broke no label the model had right. On the aside labels it accepted a reading for 62 (450M)
  and 7 of those did not match the entered values.
- Extras on the aside labels, 450M (right, wrong, missing): saturated fat 51, 0, 17; sugar 52, 0, 17;
  salt 53, 2, 14.
- By language, both sets, 450M: Turkish 7 of 15 and Russian 7 of 11 are the weakest; the other eight are
  between 76% and 93%.
- "Text only" is the web, where the recogniser gives no positions.
- Most of the model's misses were a made-up weight plus wrong macros; with the weight forced to 100 g
  the 450M was still right on only 9 of 79.
- **On a phone** (2026-12-31, Pixel 6, its own recogniser, 20 kitchen labels cropped from
  camera-preview-sized photos): code alone went from 10 right and 1 wrong to 12 right and none wrong
  with the rules above; with the model values replaced by the true ones, from 19 to 20. Nothing right
  on the Open Food Facts photos changed. Those 20 labels built the last three rules, so they no longer
  test them.
- **Tried and dropped, lost commas in general** ("579" as 5,7): offering every whole number divided by
  ten turned right readings wrong on both photo sets, and the narrower forms either did the same or
  gained one label of the 20 only when there was no model answer at all.
- **Tried and dropped**: a second AI request for the extras (on 26 typed labels: 39 right and 14 wrong
  for the 450M, 52 and 10 for the 1.2B, against 59 and 62 right for code); sending the model the rebuilt
  rows instead of the raw text (same result); pairing a list of names with a list of amounts, and
  reading amounts in order (nothing gained on the labels used for building).
- **Limits.** Carbs and protein both count 4 kcal/g, so a swap passes the sum. Labels with alcohol do
  not add up, and curved or creased packs often read nothing. Not measured: a custom local server.
- **Since 2027-01-01** (each line's slope weighted by the square root of its length, names that wrap
  onto the next line, stray zero energies ignored), the aside labels read 58 of 73 (450M) and 53 of 65
  (1.2B); none that was right stopped being so. Plain length weighting lost three of them: long text
  on a curved part of the pack outvoted the table rows.

### Live label reading (2026-12-31)

The label mode of the smart camera reads the preview before any photo is taken, on Android and iOS
(the web recogniser gives no positions, which the table reader needs).

- **Loop** (`useLiveLabelReader`): a snapshot of the preview, the phone's own text recognition,
  `readLabelFrame`, then a 400 ms pause (900 ms in Auto, which keeps only text that looks like a
  table). Snapshots, not photos: they are fast, silent and need no crop.
- **Only code, no model.** A frame is read with the rules above and no model values, so nothing is
  sent anywhere and it works with no AI set up.
- **Two agreeing reads.** `combineLabelFrames` keeps the last reads and marks a reading as checked
  when the same figures add up in two of them; the tiles show each value's most frequent read.
  The numbers are in `data/rules/nutrition.json` → `liveLabel`.
- **The check button** exists because the sum needs all three macros and an energy figure: a label
  with one unreadable line would otherwise give nothing, although the rest was read.
- **A reading handed to the form is forgotten** at the next read, so a second pack never shows the
  first one's numbers beside its own photo. The same label does not reopen the form by itself.
- **First use on Android**: Google Play services downloads ML Kit's recognizer the first time it is
  asked. Reads fail until then; the status line says so and nothing is reported.
- **The whole preview is read.** The frame on screen is only for aiming; text outside it is read too.
- **Not measured:** how often pooling reads across frames beats one photo, recognition time on a
  full preview (152 ms median on app-size crops and 220 ms on larger ones, Pixel 6), and anything on
  iOS. The single-photo code-only figure (12 of 20 kitchen labels, none wrong) is the only accuracy
  number there is.

### Label languages (2026-12-31)

One reader serves all ten app languages and simplified Chinese, and never asks which one the app is in: the nutrient names in
`data/nutritionLabelTerms.json` are one list, and `readLabelFrame` takes no language. What differs is
the text recognizer.

- **Android** without the download (ML Kit, Latin script) reads no Cyrillic. It spells Russian with look-alikes, steadily
  enough to undo: "KKan" is ккал, "6enku" белки, "yrneBoAbl" углеводы. `restoreCyrillic`
  (`utils/cyrillicLookalikes.ts`, the spellings in the terms file) puts the words back in
  `services/labelOcr.ts`, after any recognizer, and only when two different giveaway words are found, so Latin-script labels are
  untouched (none of the 42 kitchen-label texts changed). A second script or recognizer would be a
  larger download; this costs nothing.
- **Chinese on Android.** The Latin recognizer reads only the numbers, and 克 as a 3 or a 5 ("12.0克"
  is "12.05"). So a read with figures and no nutrient name is tried again with ML Kit's Chinese
  recognizer, kept only if it names one (`services/OcrService.android.ts`). Play services downloads
  that recognizer the first time it is asked for. The Chinese one also misreads: 钠 as 鈉, 毫 as 亳
  (32 mg of sodium became 32 g), and the energy unit ("1530T"), so a Chinese energy row with no
  readable unit counts as kJ, which GB 28050 prints.
- **The downloaded reader** (both platforms) reads Latin script and Chinese, and reads Cyrillic only
  when the app is in Russian.
- **Web** picks the Tesseract pack by app language (`utils/ocr.ts`; Italian, Polish and Turkish use
  English), so a Russian label reads there only with the app in Russian. It has no live reading.

**Measured** on a Pixel 6, one photo per label, code alone:

- A table and a paragraph drawn in each of the ten languages: all 20 read in full (the recognized
  text is `utils/__tests__/fixtures/labelLanguages.json`). So do three Chinese tables and a
  paragraph. No real Chinese package and no iPhone was tried.
- 497 Open Food Facts label photos, whole pictures, neither cropped to the table nor checked for
  being readable, scored per 100 g against the values people entered: 149 (30%) give a checked reading
  that matches, 40 (8%) one that does not, 6 (1%) one marked per serving, the rest nothing. By language the matches run from 18% to
  45%. Russian went from 2 of 33 matching to 7 with the step above, with no mismatches, and from 14%
  of its four main values seen to 45%. It stays weak: the recognizer also loses digits and decimal
  commas in Cyrillic text.
- **A portion is not 100 g.** Each column adds up on its own, so the sum cannot tell them apart. A
  reading is marked per serving, and the form opens per serving with the figures unscaled, when a
  label names servings, no 100 g and no readable serving weight, or when a second column adds up and
  no ratio of the printed energies says what it weighs. The 6 marked photos came out as per 100 g and
  wrong before (5 hold exactly one serving's figures; the sixth also reads kJ as kcal and loses a
  comma); no matching reading became per serving. In the two mismatches left where every value
  is off by the same ratio, the database is wrong. Still unmarked: a portion column printed first, or
  one whose 100 g energy was not read. Only code-only readings use the mark; the on-device AI path
  (`readLabel`) still files its reading per 100 g.

## Reactive WatermelonDB data

The default pattern is a service-owned query observed by a focused hook. WatermelonDB broadcasts
writes to every active observer, so multiple components stay synchronized without duplicating the
record into another global store. Always unsubscribe in effect cleanup.

Use context only for genuinely app-wide coordination or to share one expensive subscription. Do
not add Redux/Zustand solely to mirror WatermelonDB records.

### Sorted and paged query trap

Queries containing `Q.sortBy`, `Q.take`, or `Q.skip` use WatermelonDB's reloading observer. An
in-place update reuses the same `Model` instance, so an identity comparison can suppress the
emission even though displayed fields changed. For such lists, use `observeWithColumns([...])` and
list every mutable column the UI reads.

Keep the query shape in one service method and let the hook choose observation behavior. For “load
more,” prefer one growing `Q.take(limit + 1)` window, where the extra row is the `hasMore` probe.
Observing a sentinel query and calling a reset-style `loadInitial()` on every edit collapses the
user's pagination state.

Current reference: `NoteService.notesQuery` with `hooks/useNotes.ts`.

## Exercise search

Product research (see `docs/FUTURE_FEATURES.md`) found that logger users lose time to literal search: a
long-term Strong user could not find "fly" by typing "flys", and gyms call identical movements by
different names. Musclog's search used to be `LIKE '%term%'` on `exercises.name`, with three
compounding problems: no plural or abbreviation handling, SQLite `LIKE` folding case for ASCII only
(Cyrillic and accented names were case-sensitive), and — less obviously — `name` frozen in whichever
language the device used on first boot, so changing the app language never changed what search saw.

Decision: precompute a normalized word set per exercise (`exercises.search_text`) and match query
words against it by substring. This keeps pagination and filtering in SQL (every list in the app is
paged), works unchanged on LokiJS (web), and needs no new dependency. A fuzzy library (Fuse-style)
would have required loading all 873+ exercises into memory on each keystroke and would not have
helped the language problem. Edit-distance tolerance is deferred until real queries show a need.

Why the stemmer is crude on purpose: it only has to be consistent, because the same function
produces the index and the query. Over-stemming therefore costs nothing, while an inconsistent
"smart" stemmer would silently lose matches.

## Gym profiles, plates and substitutions

The same product research that motivated forgiving exercise search found that "smart" workout apps
lose trust when personalization ignores real constraints: a user who marks an exercise as painful
and keeps seeing it, or whose gym has no cable stack and is offered cable work. Two distinctions
drive the design:

- **Constraint versus preference.** "I can't do overhead pressing because of my shoulder" must
  outrank "I like dumbbell presses", so the order is fixed: never and injury (hard exclusions), then
  equipment the gym lacks, then dislike (a demotion, not a removal), then any score. An injury can
  heal, so it carries an end date; a dislike never expires and a "never" has nothing to end.
- **Session versus plan.** The cable station being occupied once must not rewrite a program.
  Swaps therefore only touch the session, and the choices that would outlive it (stop suggesting,
  remove equipment from the gym) are offered as switches rather than inferred. "Just today" exists
  precisely so the common case persists nothing.

Plates are loaded in pairs and gyms own finite inventories, which makes "round to a loadable
weight" a bounded subset-sum, not a greedy fill. The problem is tiny (a few thousand hundredths of a
kilogram, under ten plate sizes), so an exact table is both correct and instant; there is nothing to
approximate. Without a configured gym every rounding and step stays exactly what it was, so the
feature costs nobody anything until they describe their gym.

## Warm-ups and how much the app decides

Two product-research findings shaped this: logging apps accumulate "planning debt" (a template's
numbers go stale, and the user becomes the programmer), while apps that decide for the user lose
trust when the user cannot see or override what changed. The compromise is an **autonomy dial**,
not a separate mode: the same workout model runs Manual (copy the plan), Suggest (start from how
last time went, say why, one tap back) and, later, Adaptive (update the plan itself). Suggest is
the default because a suggestion the user can see and undo costs one tap, while a stale plan costs
the planning work every week.

Warm-ups are excluded from every working-set metric because they are light on purpose: counted,
they drag averages down, make a warm-up single look like a PR attempt, and — worst — would be read
as the "previous set" the next working set is re-targeted from. They are NOT excluded from calories
or Health Connect, because they are real work; the two axes (what happened, what kind of set it
was) are deliberately kept separate so each reader chooses.

## Per-exercise units, scoped notes and cardio logs

**Units resolve most-specific first**: the exercise's own override, then the active gym's, then the
account's (`resolveWeightUnits`). Storage stays metric whichever is shown, so changing an override
never rewrites a weight. The override applies where an exercise's weights are shown or typed — the
session, its set-history, the past-workout detail and its set editor. Session totals (volume) sum
exercises with different units and therefore stay in the account's; the template editor also keeps
the account's unit.

**Three scopes of note, three owners**: the exercise-wide note (`exercise_user_settings.note`) is the
user's own cue and follows the exercise everywhere; a session note lives on that workout's exercise
block (`workout_log_exercises.notes`) and can be copied onto the template exercise it was made
from, in the same batch; the workout note (`workout_logs.notes`) is how the whole session went.
Keeping user preferences in their own table means a catalogue sync never has to know they exist.

**Cardio energy is gross, from ACSM.** Walking VO2 = 0.1·speed + 3.5, running 0.2·speed + 3.5
(ml/kg/min, speed in m/min, level ground), × body mass × minutes, 5 kcal per litre of O2. The 3.5
term is resting metabolism, so the figure includes what the body would spend anyway — the number a
watch reports and the one Health Connect stores. It is never added to the daily energy balance
(which is TDEE-based), so nothing is double-counted. A calorie figure typed from a watch wins over
the estimate. A logged walk/run is a `workout_logs` row with no sets by design: a set is a rep with
a load, and inventing one would put a fabricated performed set into volume and PRs.

**Health Connect keeps distance as a record of its own** (it is not a field of the exercise
session) and needs its own `WRITE_DISTANCE` permission, so the distance write is best effort and
skipped without the grant; the session is still saved. HealthKit takes distance as a total on the
workout, with no extra authorization.

## Watch companion

Not built; this records the intended sequence. Step one is read-only: a watchOS app over
WatchConnectivity and a Wear OS tile that show today's workout, the current set and the rest timer
from a versioned snapshot the phone pushes (never direct database access). Step two adds writes
from the watch, and only once there is a conflict policy: the phone is authoritative for the plan
and the in-progress session's structure, the watch may append performed sets and rest events, and
when both edit the same set the later `updated_at` wins and the loser is kept as a note rather than
discarded. A watch must keep working with no phone in range, so its writes queue and replay in
order.

## Bluetooth sensor link: policies and the hardware gates (2026-12-06)

One module owns the connection, `services/devices/sensorLink.ts`, over the pure reducer in `utils/devices/linkMachine.ts` (a discriminated union by phase: only a waiting state has an attempt id and an overdue flag, only a linked one has `receiving` and a battery level, and `wantedTimers` says which timers the state needs, which `sensorLink` syncs after every dispatch instead of arming and clearing them by hand); screens, the workout and setup are owners of it, never callers of the native client. Whether a workout screen is mounted is `services/devices/workoutSensorSession.ts`, not part of the link. The numbers are timeouts and loop guards, not product rules, so they are named constants in code, not `data/rules/` entries: setup scan `SCAN_MS` 15 s with the troubleshooting tips at `SCAN_TIPS_MS` 8 s (Android allows five scan starts per `SCAN_STARTS_WINDOW_MS` 30 s, so "Search again" waits), connect `SETUP_CONNECT_TIMEOUT_MS` 15 s to link-up and `DATA_TIMEOUT_MS` 10 s to the first data, "Not found" after `NOT_FOUND_AFTER_MS` 30 s without a link, "receiving" dropping after `RECEIVING_IDLE_MS` 2 s of silence.

- **Recovery is the OS's pending connection, not a JS retry loop.** A workout connects with `rearm: true` (Android `autoConnect`, iOS `connect` without a timeout) and native code re-arms it on loss, because iOS suspends JS timers and one Android direct attempt already lasts about 30 s. Moving to `react-native-ble-plx` would send every 100 Hz notification over the bridge as base64; native batching is why throughput is fine.
- **Ready means data, not a link**: "Ready" is the first motion packet after the notifications are confirmed, and a sensor is saved only after the person tilts it and the dot follows (an IMU makes that unambiguous; the advertised name `WT901BLE68` is secondary text).
- **Disconnect when the workout ends (finish or pause), never on app launch.** A recording cut by a lost link is kept, marked `incomplete`, with no chart points; a recording cannot continue across a reconnect (every batch carries the attempt id it started under).
- **No promise of capture with the screen off.** Android keeps the link while the process lives and iOS suspends JS; the listing and review notes say nothing about it. Deferred, each with its trigger: an Android foreground service (measured sample loss with the screen off), iOS state restoration (telemetry shows background reconnect failures), AccessorySetupKit and CompanionDeviceManager (a second device kind or permission friction), a device-kind registry (a second kind), a faster set-end save (the baseline shows a stall).

**Hardware gates, not run in the session that built this** (no sensor, no Swift compiler and no device on that machine; Kotlin compiles, the Swift does not): the baseline below, the first-run hardware check and the manual checklist (setup in a quiet room and next to a second sensor, Bluetooth off during a scan, access denied then allowed, a workout with the sensor out of range and back, the phone locked for a minute mid-workout, a force quit and relaunch into the session, iOS first workout after a cold launch, a backup restored onto a new phone and "Set up again").

**Baseline to measure (P0).** Build the commit before the change, `c5eccee34`, in a separate worktree (JS and native ship together, there is no OTA update), and build the new commit the same way (`npm run build-android-apk-local`; iOS through EAS). With one WT901BLE on the same phone in the same spot, record for each build: (1) packets per second while idle on the Live data screen; (2) the time from tapping Connect to the first data; (3) the sample count of a 30 s recorded set (Sensor data lists `sampleCount`); (4) the time from Stop to the set being saved. The new build passes when throughput and the 30 s sample count are within 2 % of the old one, with and without a scan running; record the numbers here.

## Smart scales: vendoring, the Phase 0 checks and the hardware gates (2026-12-06)

The adapters that decode scale frames are not ours. `vendor/ble-scale-sync/` is a pinned, transformed copy of [KristianP26/ble-scale-sync](https://github.com/KristianP26/ble-scale-sync) (GPL-3.0, the app's own licence) at release v1.43.0, commit `9de607ba539ac4d3b0bbd6e3d3c6c5245b54238e`. `scripts/vendor-ble-scale-sync.js` is the only thing that writes it (`--tag`, `--commit` or `--from <dir>`; with none it redoes the pinned commit); `vendor/ble-scale-sync/upstream.json` holds the repo, commit, allowlist and a SHA-256 per file, and `scripts/__tests__/vendorBleScaleSync.test.ts` fails on a hand edit, a file outside the allowlist, or an allowlist that disagrees with `data/smartScales.json` in either direction.

- **Allowlist, not a mirror.** Only the QN family (`QN Scale`, claimed for Renpho, FITINDEX, Arboleaf, GE and Sencor in `data/smartScales.json`) and the Bluetooth SIG standard adapter (`Standard GATT (BCS/WSS)`), plus what they import. A scale is claimed in the app only when `data/smartScales.json` lists it; its `evidence` is `captured` only when a trace recorded from a real scale replays (QN: yes; SIG: only derived and characterization traces exist upstream, so `synthetic`).
- **The plan said "read BSS trace JSON ourselves"; upstream traces are TypeScript fixtures replayed through BSS's own session driver.** So the driver (`src/ble/shared.ts` and its `notification-processor`, `write-lane`, `session/{capture,ports,wiring}`) is vendored as well, and `vendor/ble-scale-sync/__tests__/replay.test.ts` runs every session golden through the real `waitForRawReading`: 51 goldens (44 QN, 7 SIG), 14 of them traces captured from real scales. The QN broadcast-advertisement goldens are all synthetic and need `advertisement.ts`, which is not on the allowlist: deferred with the advertisement path.
- **Rewrites are TypeScript AST transforms, each named and counted, and a rule that matches nothing fails the script** (strip `.js` import suffix, explicit `Buffer` import, `process.env` to an empty typed record, `process.stdout.write(...)` to `undefined`, redirect `node:crypto`, `src/ble/types`, `src/config/{resolve,schema}`, `src/logger` and the replay types to our shims). The plan's rule "`process.env.X` to `undefined`" did not typecheck (`undefined ?? ''` is always nullish, TS2871), and `shared.ts` clears a CLI progress line with `process.stdout.write`, which the plan did not list: both are rules now. After the transform nothing may mention `process`, `require(`, `import.meta` or `node:`.
- **AES-CCM is not available.** The `crypto` shim throws on `createDecipheriv`; `mibeacon.ts` (Xiaomi MiBeacon v5, AES-128-CCM) catches that and returns no reading, and is on the allowlist only because `match-descriptor.ts` imports its product-id parser. Neither allowlisted adapter decrypts anything. Adding Mi Scale 2 or another encrypted beacon means a real CCM implementation (the plan names `@noble/ciphers`).
- **Replay caveats.** Jest runs the replay on V8 with the `buffer` package forced in place of Node's `Buffer` (`jest.mock('buffer', ...)`), because that is what Metro bundles; it is not Hermes. The harness stubs `Date.prototype.getTimezoneOffset` to 0 (the QN time-sync frame is the one place the allowlisted code reads local time, and Jest's `process.env` is a copy, so `TZ` cannot be set); a fixture that asks for another zone throws.

**Metro and Hermes check (Phase 0).** A throwaway entry importing `services/scales/adapterRegistry` and `services/scales/blePlxScaleRadio` bundled for Android with `npx expo export:embed --platform android --dev false --minify false --entry-file <entry> --bundle-output <out> --sourcemap-output <map>`: 1,019 modules, 30 of them ours or vendored. The source map's sections (the bundle carries no module names) show no Node core module in the bundle (`crypto`, `fs`, `path`, `stream`, `os`), and the only third-party packages the new code reaches are `buffer`, `base64-js`, `ieee754` and `react-native-ble-plx` (`zod` is not reached). The word `process` appears in four vendored comments and nowhere in code. `hermesc -emit-binary -O` (`node_modules/hermes-compiler/hermesc/linux64-bin/hermesc`) compiled the bundle (2.9 MB); its warnings come from other packages' `eval` and `Image`. Not checked: an iOS bundle, a release build, and any timing.

**`react-native-ble-plx` 3.5.1 on the new architecture: not falsified, not confirmed.** It is a legacy bridge module (`ReactContextBaseJavaModule` on Android, `BlePlx.m` on iOS, no codegen spec) that React Native 0.88 runs through its interop layer; `newArchEnabled=true` is already set, and the package is autolinked into the Android `PackageList` and `ios/Podfile.lock` today (the plugin entry in `app.json` only adds permissions). Whether `new BleManager()` and a scan work in this app's bridgeless runtime is a hardware-gate question: the capture screen's "Self-test" button creates the manager, reads the adapter state and writes the answer, with `RN$Bridgeless`, into the capture file. If it fails, stop: the plan's fallback (a small native module in the WitMotion style) is the owner's call.

- **One manager, leased, destroyed after idle.** Constructing a `BleManager` creates the `CBCentralManager`, which shows the iOS permission prompt, so `services/scales/blePlxScaleRadio.ts` builds it on the first lease (scan, connect, adapter read or subscription) and destroys it `MANAGER_IDLE_MS` (60 s) after the last lease ends. `BleManager` is a singleton whose `sharedInstance` is cleared only when the native `destroy` resolves, so the holder waits for a destroy in flight before building the next one. Access is read without the manager: `services/devices/bluetoothAccess.ts` (lifted out of `witMotionTransport.ts`) reads Android permissions and the iOS authorization through the WitMotion client.
- **Advertisement shapes.** ble-plx gives manufacturer data as base64 with the company id in the first two bytes, little endian; the radio splits it so the adapters receive `{ id, data }` as upstream expects. `rawScanRecord` is Android only and is kept for reverse engineering. A failed notification stream goes to the caller that subscribed, and to the link's loss listeners only when nobody asked for it. Android is asked for an MTU of 247 on connect so a body-composition frame is not truncated at 20 bytes.
- **A broadcast-only QN variant, from real hardware (2026-12-06).** A QN-family scale (anonymous advertisement, manufacturer id 0xFFFF, data `aa bb` plus its own MAC; `matchAdapter` picks the QN adapter) never accepted a connection (Connect timed out after 20 s, and connecting stops the scan, which cut a weigh-in short) and sends its weight in every advertisement: status byte at index 15 of the data (`0x02` while measuring or idle, `0x03` once the weight has locked), weight as an unsigned 16-bit little-endian value at 17-18 in 0.01 kg (a hand press locked at 780 = 7.80 kg; an earlier note here that the unit might be 0.1 kg was wrong), no impedance. The vendored `parseQnBroadcast` decoded none of the frames because it requires status bit 0x20, which this scale never sets; its weight scaling is right. `utils/scales/qnBroadcast.ts` is our own decoder (stable is bit 0x01, seen on hardware, or bit 0x20, from upstream's notes and not seen on hardware) and `utils/scales/broadcastWeighIn.ts` turns frames into live, final and idle events; the dev screen's Broadcast read shows them. The frames in `utils/scales/__tests__/fixtures/qnBroadcastFrames.json` are real. Weight only: this scale gives no body composition, and a saved reading still has to go through `readingPolicy`. The owner's scale is labelled Renpho ES-26 (the suffix, such as BB or M, is not read yet); that is the model these frames and the failed connects come from.
- **What the upstream docs say about broadcast-only QN scales (read 2026-12-06).** [ble-scale-sync's QN page](https://ble-scale-sync.pages.dev/guide/scales/qn) says "Some ES-CS20M and Elis 1 units never accept a connection": their weight comes from the broadcast, and body composition is "estimated from BMI, because the broadcast carries no impedance" (the [v1.4.0 release notes](https://newreleases.io/project/github/KristianP26/ble-scale-sync/release/v1.4.0) name the Deurenberg formula, "a stability flag at byte 15" and an "ES-CS20M 0x11 STOP frame" as the stability signal, without giving the layout). No upstream page covers waking the scale, stepping on barefoot or the settle time of a broadcast unit; what is known comes from our own capture: the scale advertises idle frames (weight 0, status `0x02`) continuously, the value ramps while something presses on it, stops changing, and the status byte flips to `0x03` about 3.6 s later, and the locked frame repeats for as long as the weight stays. Musclog never saves a BMI-derived body fat (`utils/scales/readingPolicy.ts`), so a broadcast-only scale gives weight only.
- **The capture screen is passive.** `app/app/test/scale-capture.tsx` (dev builds only, behind the `/app/test` release guard) scans, reads and subscribes to every characteristic of a picked device and logs advertisements and notifications to a JSON file (`utils/scales/captureLog.ts`); it writes nothing to a device. The QN adapter itself writes protocol frames to its write characteristic (FFF2, falling back to FFE3) during a session, so a scale that waits for those writes may show only its advertisement, the characteristic list and whatever it notifies unprompted; running the vendored adapter against a live scale is the step after the file comes back. Since Phase 2 the screen listens through `scaleListener` (the live read is the listener given a profile) and has a Simulated scale switch; its "Save to my data" button is the only caller of `ScaleReadingService`.
- **Live read writes, deliberately.** `services/scales/liveSession.ts` runs the vendored session driver (`waitForRawReading`) over `GattSession`: the adapter's own writes (for QN a time sync and unlock frames) go to the scale, every transmitted and received frame is logged, and the reading plus the adapter's computed metrics are shown on the dev screen and written to the capture file; nothing is saved to the person's data. It is only on the dev capture screen, only for a device an allowlisted adapter matches, and only after the person taps its own button. The profile (height, age, sex and an optional approximate weight) is typed into that screen; the first three feed the adapter's body-composition estimate, and the weight is the anchor some QN dialects put in their measurement-trigger frames (without it the adapter sends a fallback taken from one capture).

**Hardware gates, not run in the session that built this** (no scale, no phone attached): the self-test on Android and iOS, the advertisements of a Renpho (QN family) and an InBody scale on both platforms, and the GATT exchange with each. Results go here.

### Phase 1 decisions

- **`scale_readings` (migration v41) is the encrypted ledger.** The payload is encrypted; `measured_at`, `timezone`, `status`, `memory_key` and the device id stay plaintext. It is in `RESTORE_ORDER` after `ble_devices` and restores across platforms, but `ble_devices` rows are skipped when the backup comes from the other platform (`database/importDb.ts`), so a ledger row can name a device that is not on this phone.
- **`utils/scales/readingPolicy.ts` decides what a reading keeps.** Body fat is kept only for the methods `scaleEstimate`, `impedanceEstimate` and `impedanceEquation`; `measured` and other methods are dropped (`methodNotAllowed`, or `unknownMethod` for an unrecognised one). An impedance estimate needs a height, a sex of male or female and a birthday that passes `asBirthday`, and never uses `ASSUMED_AGE` (`noProfileForFat`); an `impedanceEquation` value (body fat computed in the app from a broadcast scale's resistance, see "The fud-ai review" below) needs only height and sex, because its equations take no age. Weight outside `rules.weightKg` rejects the whole reading (`outOfRange`); impedance outside `rules.impedanceOhm` is dropped (`implausibleImpedance`); out-of-range body fat is dropped (`implausibleValue`). The person's save-body-fat switch is honoured (`switchedOff`).
- **`utils/scales/weighInMatch.ts` is the one "same weigh-in" rule**, shared by the health import and scale readings. It matches on a time window and a per-type value tolerance from the `scale` block of `data/rules/nutrition.json` (`duplicate.metricWindowMinutes`, `metricDeltaKg`, `metricBodyFatDeltaPercent`), and deleted rows count as matches. `utils/scales/householdGuard.ts` decides when a second person on the same scale needs a review instead of an automatic save (`household` block: `deltaKg`, `deltaShare`, `weeklyGrowthKg`, `maxDeltaKg`; the threshold is `min(maxDeltaKg, max(deltaKg, deltaShare × last weight) + weeklyGrowthKg × days since the last weigh-in ÷ 7)`, so an old last weight is not compared as if it were yesterday's).
- **Health sync bug (b) compares times, not values.** A live row is updated only when the health record's `lastModifiedTime` is newer than the local `updatedAt`. No value is stored at import time, so there is no schema change for it.
- **Not built yet**: any screen for ordinary users. The capture screen `app/app/test/scale-capture.tsx` is development-only; Phase 2 (below) put the scale engine and `ScaleReadingService` behind it.

### Phase 2 decisions

- **The engine is invisible on purpose.** Nothing outside `app/app/test/scale-capture.tsx` and the engine files imports `services/scales/`, `utils/scales/` (the health-sync twins only use `weighInMatch`), `database/services/ScaleReadingService.ts` or `services/devices/radioArbiter.ts`, and nothing imports them at app start; `utils/__tests__/scaleEngineIsolation.test.ts` pins the import graph and the dev-only `/app/test` guard. No `BleManager` exists and no permission prompt appears until the dev screen starts a radio action (`services/scales/__tests__/scaleLazy.test.ts`).
- **One radio owner.** `services/devices/radioArbiter.ts` shares the Android scan-start budget (five starts per 30 s, `scanStartWaitMs`) between sensor setup and the scale listener. Sensor discovery is always granted and takes over a running scale scan (the listener stops with reason `preempted`); a scale scan is refused when something else holds the radio (`busy`) or the budget is spent (`scanThrottled`). `hooks/useDeviceDiscovery.ts` claims through it and the old module-level start counter is gone. Whether a scale scan can run beside a WitMotion workout link is unmeasured and needs hardware.
- **One event model.** `services/scales/scaleListener.ts` (foreground only: it stops when the app leaves `active`) scans, lists every advertisement, routes a QN broadcast frame (manufacturer id 0xFFFF plus `aa bb`) through `createWeighInTracker` and, only when it was given a profile and an adapter matches, connects and runs `runLiveRead`. It never calls `requestAccess` (the dev screen's "Allow Bluetooth" does), and it never connects to a broadcast scale (connecting stops the scan and the scale never answers). `utils/scales/weighInMachine.ts` is the one state machine (`idle | live | final | error`) both paths feed: a repeated final collapses, a live value after a final starts a new weigh-in, an error is terminal until reset. A reading is final only when the scale says so (the QN lock flag, or the adapter's complete reading over GATT), never on a steady value.
- **Neutral errors.** `utils/devices/deviceErrors.ts` and `utils/devices/bluetoothReadiness.ts` no longer import from the WitMotion module; their types are literal unions that `utils/devices/__tests__/deviceErrors.test.ts` pins equal to WitMotion's.
- **`database/services/ScaleReadingService.ts` is the one writer of the ledger.** `saveReading` runs `assessReading`, the duplicate rules (the device's ledger rows in the window, the memory key, the weight rows including deleted ones) and `householdCheck`, then writes the ledger row and the weight (and body fat) rows in ONE `database.batch` (the metric rows come from `UserMetricService.encryptMetrics` and `prepareCreateMetrics`), so a failed write leaves neither. The twin check, the latest-weight read and the write happen inside one `database.write()`, so two readings cannot race between the read and the write, and the health platform is written after that, outside `withRepair`, so a failure there never writes the rows twice; a health import reads the same twins through `database/services/weighInTwins.ts` (`hasWeighInTwin`, which compares in kilograms whatever unit the stored row uses) inside its own write. A duplicate writes nothing, and a reading far from the last weight is written as `pending` with no weight rows. `confirmPending` writes the rows and flips the ledger row in one batch, `dismissPending` keeps no weight (the ledger row stays so a repeated broadcast is not asked about again), `undo` soft-deletes the ledger row and its rows (a deleted ledger row still blocks the same reading), `purgeExpired` destroys pending and dismissed rows older than `pendingPurgeDays`. Weight is stored rounded to 3 decimals and body fat to 1. Undo does not remove a record already written to Health Connect or HealthKit, the same as deleting a weight by hand.
- **The simulated radio.** `services/scales/simulatedScaleRadio.ts` replays real frames (the Renpho ES-26 broadcast sequence and the vendored QN GATT golden session) through the `ScaleRadio` interface, so the dev screen's "Simulated scale" switch completes a weigh-in with no hardware. Its data is a pinned copy in `simulatedScaleData.ts`, because `**/__tests__` and `vendor/ble-scale-sync/tests` are excluded from EAS uploads; `simulatedScaleData.test.ts` fails when the copy drifts from the source fixtures. A simulated result says nothing about hardware.
- **Not done yet.** The plan's "linked, not re-inserted" rule for a weight another app already wrote: a match writes nothing and does not stamp `scale_reading_id` on the other app's row. The GATT path produces no `scaleEstimate` composition (the QN adapter's own estimate is not mapped), only an impedance estimate when height, sex and birthday allow it. `purgeExpired` has no boot task yet (nothing calls it). The dev screen is the only caller of `ScaleReadingService` (its "Save to my data" writes real weight rows and has Undo).

### The fud-ai review (2026-12-06)

- **Provenance.** [fud-ai](https://github.com/apoorvdarshan/fud-ai) (MIT, Copyright (c) 2026 Apoorv Darshan) wrote its broadcast decoders itself: its source and README name no MIT-licensed upstream they were copied from. Its layouts agree with public implementations that carry their own licences: openScale (GPL-3.0-or-later; Sinocare/IFIT, Eufy C20, Scale Up, the QN FT-26R signature), BLE Scale Sync (GPL-3.0; OKOK 2.0, Active Era), ble_monitor (MIT; the Mi Scale 181D/181B frames) and the bdr99 eufylife client (said to be MIT; its licence file could not be fetched, so that credit stays unverified). `utils/scales/broadcast/NOTICES.txt` names each, with fud-ai under its own MIT notice, and every ported decoder carries a one-line header pointing there. Musclog is GPL-3.0-or-later, so all of it combines.
- **What was ported** (all dev-only, behind the capture screen): ten broadcast families in `utils/scales/broadcast/` (`xiaomi`, `qnBroadcast`, `etekcity`, `okok`, `yunmai`, `picooc`, `lefu`, `eufy`, `icomon`, `scaleUp`) behind one registry, `decodeBroadcast.ts` (`broadcastInputFrom`, `decodeBroadcast`, `recogniseBroadcast`, `decodeBroadcastBodyMeasurement`; plausibility is the registry's job, so a family that does not identify itself must read 10 kg or more, and 300 kg is the ceiling); the family list in `data/smartScales.json` → `broadcastFamilies` (separate from `scales`, which `adapterRegistry.ts` requires a GATT factory for); the stability rules in `data/rules/nutrition.json` → `scale.stability` (a weight that holds still for six frames and 2.5 s is final when the scale sends no lock flag, 4 s when the flag says unlocked, and a 10 s quiet gap starts a new weigh-in; `utils/scales/broadcastWeighIn.ts`); the QN FT-26R lock rule (flag bit `0x01` counts only with the signature `51 0E 03` at frame index 19, so an unlocked 0x14/0x15 frame is not a lock); `scale.duplicate.undoRepeatSeconds` (a scale reading Undone within 10 s no longer blocks the next one as a duplicate: `ledgerRowBlocks`/`metricRowBlocks` in `utils/scales/weighInMatch.ts`); the household threshold above; and body fat from impedance in `utils/scales/impedanceBodyFat.ts` (Sun 2003 for a general adult, Matias 2020 for a trained one; neither takes an age, a missing sex averages both fat-free masses, and `trainedFromActivityLevel` reads `scale.trainedMinActivityLevel`).
- **iComon body measurement is held, not guessed.** An iComon scale sends the weight, then a separate resistance frame (`A6`) a few seconds later, and a failed measurement is an `A6` frame with no resistance. `scaleListener` therefore holds an iComon final for `scale.stability.bodyMeasurementPatienceMs` (4 s): a valid resistance settles it with the impedance (and the equation's body fat when a profile gives height and sex), a failed one or the timeout settles it as weight only, a zero-weight frame flushes it, and an `A6` frame never reaches the tracker as a weight (it would read as a zero and end the lock). A resistance that arrives after the final was settled is not attached (fud-ai attaches one within 120 s when the weight agrees within 0.15 kg; Musclog saves the weigh-in once, so that stays a Phase 3 decision).
- **Evidence is thin and must stay visible.** Only the Renpho ES-26 frames (QN) and two real Fitdays AAA044 frames are captures; every other family is built from a public layout and its own synthetic frames, so none of them may be offered to a person before a real weigh-in has been captured for it (`evidence` in `broadcastFamilies` says which). The equation body fat is an estimate from population equations, never a measurement, and is labelled that way (`impedanceEquation`, shown as "Estimate").
- **Considered and left out for now**: fud-ai's connected iComon framings (they need a GATT adapter and a capture), its profile-weight fallback for the first household check (the user row holds a weight goal, not a current weight, which lives in `user_metrics`, so the household check needs a previous weigh-in), its 3 h window for ignoring the maker app's own echo (Musclog's duplicate window is 10 minutes, to be tested against the Renpho app writing to Health Connect), and a scale-clock check before trusting memory timestamps (Phase 5).

## AI error handling and Gemini thinking

**A wrong Gemini key is HTTP 400, not 401** (`INVALID_ARGUMENT`, reason `API_KEY_INVALID`, "API key
not valid"), so the key signal is read from the payload and a bare 400 is never blamed on the key.
OpenAI uses 401 / `invalid_api_key`. Recorded fixtures live in `utils/__tests__/aiErrors.test.ts`.
`local` always has a key (`'ollama'` is the default) and gateway/on-device keys are not the user's,
so only `gemini` and `openai` can become `AiInvalidKeyError`.

**Timeouts are 60 s, not the 30/45 s first sketched.** Structured plan generation on a thinking
model can legitimately run past 40 s, and a timeout that fires on a working request is worse than a
slow one. A timeout is retried once (a stalled request usually stays stalled); an auth error never.

**Thinking parameters** (checked against https://ai.google.dev/gemini-api/docs/thinking, which now
documents `thinking_level` for both families and does not mention `thinkingBudget` at all): the table
in `GEMINI_MODEL_CAPABILITIES` still sends `thinkingBudget` to 2.5 models and `thinkingLevel` to
Gemini 3, never both, because that is what the installed SDK types and earlier docs specify. If a
2.5 model starts rejecting the budget, switch that family to `kind: 'level'` — it is one table
entry. Pro models cannot disable thinking, so structured calls ask them for the lowest allowed
value (Gemini 3 Pro `LOW`, 2.5 Pro budget 128) rather than zero.

**Cold-start scan latency** has not been measured on a release build. The scan now logs
`[SmartCamera.aiPhoto] image-read=… settings-read=… request=… total=…` (`adb logcat`), and
`AiService.getAiConfig` no longer awaits up to a dozen settings reads in sequence. If the log shows a
slow `settings-read` or `image-read` on the first scan after boot, record the cause in `docs/FIXES.md`.

## Downloaded AI model list

A provider can switch a model off faster than a store release reaches people, and over-the-air updates
are off in this app. So the model lists are data the app may download, with the bundled lists as the floor.

- **The bundled list always works.** The download replaces it only while its revision is higher, so a
  person who turns the request off still gets new models with each app update, and an update that ships a
  newer list wins over an older download.
- **Names only.** The file carries no address, key or request setting, so whoever serves it cannot move a
  key elsewhere. It can change which model (and price) an own-key user gets by default.
- **Own-key users only.** Musclog Iron's model is set by its Worker, the free tier's is pinned by a
  guardrail and on-device models are hash-pinned downloads.
- **A stored choice is never overwritten.** Right after a restore on a new phone the list naming the chosen
  model is not there yet; saving the default at that moment would lose the choice for good.
- **A model that needs new request code cannot be added this way.** Every released app with this feature
  reads `v1.json`; a change it cannot follow goes in a new `v2.json`.

## Reasoning effort per job

Source: a competitive review of how Claude, ChatGPT/OpenAI, Gemini, Copilot and Cursor handle
"thinking" (2026-11-23). What we took, and what we deliberately did not.

**Taken.** (1) "Thinking" was three different things behind one boolean: provider effort (Claude,
structured Gemini), a different workflow (meal tracking) and nothing (Gemini chat, OpenAI). Effort is
now a per-job table (`utils/aiEffort.ts`), and the setting only lifts jobs to `high` (reading jobs to `medium`, see "Reading tasks never get the maximum" below). The
numbers (extraction `minimal`, chat `low`, insight and planning `medium`) are product choices: fast
replies matter more than depth for a meal scan or a chat turn, and an analysis of weeks of data or a
plan built from several constraints earns more. (2) The multi-step meal path was the strongest part
of the old behaviour; its core (confirm each claimed food id against the database, estimate the
rest) now runs on every path, because an invented id logged at 0 kcal was a bug, not a mode. (3)
Checks that code can do beat a second model: `utils/mealPlausibility.ts` flags numbers that cannot
all be true and re-estimates only those, once. Alcohol (7 kcal/g, mostly no macros) is the known
false positive: it costs one extra request and the original is kept when the estimate does not improve. (4)
Progress is shown from steps the code really takes, with counts it has (`food.aiProgress.*`), never
a paraphrase of model reasoning (a model's stated reasoning is not a faithful account of why it
answered, and a wrong rationale lowers trust more than none).

**Not taken**, on purpose: a classifier that scores each message's difficulty (one more request of
latency on every chat turn; the job kind is already known to the caller); multi-agent and
parallel-analysis workflows and Gemini thought signatures (they pay off in multi-turn tool loops,
and the coach has no tools); an AI reviewer pass over chat replies below Tokenmaxxing (doubles cost and wait of the
commonest action, no evidence it helps coaching); product A/B tests on "corrected within five
minutes" (the app has no product analytics, by design); sending `thinking: {type: 'adaptive'}` to
Claude (already the default, and the request sends only `max_tokens`, `system`, `messages` and
`output_config`); switching the OpenAI path to the Responses API (the same function serves local
servers, the free tier and Iron, which speak Chat Completions).

**Thinking levels (2026-11-24).** The boolean became four levels at the maintainer's request: Off (the per-job table), Medium (what the switch did: `high` effort plus the verified meal path), High and Tokenmaxxing. Above Medium the extra work is more requests, not only more effort, because two of the providers (on-device, a local server) have no effort knob and the third-party ones top out at `high` or `max`: High adds one review round to meals, plans and insights and reads an extraction twice; Tokenmaxxing makes three independent answers combined by code (a meal makes four from two independent first looks, see below) (median and majority, `utils/mealConsensus.ts`, `utils/extractionConsensus.ts`), two review rounds, and a reviewed chat reply. Two rules carry over from the meal refinement: code, not the model, decides whether a revision is kept (plausibility, plan findings, figures the data does not hold), and an extra request can only make an answer better, never fail it. Self-consistency and self-critique are known to help most where answers vary from run to run, which is the small on-device model's case; nothing here was measured (the evaluation plan covers the levels too). **Seeing before estimating, for meals at Tokenmaxxing.** A meal first gets a structured look (the scene in a sentence or two, the setting, the container and how big it is, what shows the scale, each food with how much of the container it fills, added fats, sauces and drinks, what is uncertain; no calories and no weight of any food: grams are only as good as the sense of scale behind them), and the recipe extraction then reads that look as notes beside the photo or description, which still win where they disagree. The two looks are separate requests, each feeding two samples, because one shared look would put the same perception mistake into every sample and the vote would hide it; an ingredient must be seen under both looks to stay. Like the rest of the levels this is a product choice that has not been measured. **Reversed, for the opt-in top level only:** the "no reviewer pass over chat replies" choice below still holds for Off to High; Tokenmaxxing is a person explicitly asking to trade wait and cost for care. **The free tier never thinks**: it runs on one key whose daily budget every free user shares, so a few people at Tokenmaxxing would use up everyone's quota. On Musclog Iron each extra request counts against the monthly allowance, so moving up to High explains that and Tokenmaxxing also asks the device to confirm it is the person.

**Reading tasks never get the maximum (2026-11-24).** The `extraction` row was `high` at Medium and High and `max` at Tokenmaxxing. It is now `medium`, `medium` and `high`: reading a meal, a label or an import is a lookup of what is on the page or the plate, not a reasoning problem, so more thinking mostly adds latency and tokens (and, on Musclog Iron, allowance) without a reason to expect a better reading, and Tokenmaxxing already spends its extra on independent readings that code compares. Chat, insight and planning keep `high` and `max`. This is a product choice, not a measurement; the plan for measuring it is `docs/AI_EFFORT_EVALUATION.md`.

**Musclog Iron.** The Worker used to force one `reasoning` per feature, so the table could not reach it. It now accepts the app's per-request ask, clamps it to a per-feature ceiling (`reasoning_max`, shipped as `high`) and gives a higher effort more `max_tokens` (`max_tokens_by_effort`, because reasoning tokens count inside the limit and a long answer could otherwise be cut off by its own thinking); the app asks only when `/v1/config` says the deployed Worker takes the field. The token numbers are estimates: none was run against the live model, so the first staging run should look for `finish_reason: length` and for the real cost at `high`.

**Open.** `reasoning_effort` is sent as `low`/`medium`/`high` because every OpenAI reasoning model
takes those; whether each model in `OPENAI_MODELS` accepts it has not been run against the live API
(re-check when the list changes). Nothing measures whether the effort table improves answers: the
plan for doing it (variants, cases, metrics, how to read the result) is
`docs/AI_EFFORT_EVALUATION.md`.

## Photo viewer, saving and feedback links

**Why "save" is the share sheet.** Saving straight to the gallery needs `expo-media-library`, which
declares read permissions of its own (`READ_MEDIA_*` on Android) that the committed manifest would
have to be diffed and stripped of, and an iOS add-only usage string; the app's rule is that photo
picking needs no media permission at all. The share sheet reaches the same place ("Save image" / "Save
to Photos") with no permission, so the manual save shipped on it and the automatic save-after-logging
setting is parked in `docs/FUTURE_FEATURES.md` until someone can run a prebuild and read the manifest.

**Zoom math is focal-point based.** The image point under the focal is `(focal − t) / s`; holding it
fixed while the scale changes gives `t' = focal − (focal − t) · s'/s`, clamped to the scaled image's
edge. That single formula serves pinch, double-tap and wheel zoom alike and is why a double-tap
zooms toward the tapped spot instead of the center.

**Feedback links never carry user data.** A GitHub issue form is pre-filled from query parameters
named after the form's field ids, so the version, platform and language are in the URL and nothing
else; the link only opens a page, and the user decides what to submit. The support email's body has
the same three lines in plain text so the user can read (and delete) them before sending.

## Encryption and App Store characterization

Musclog uses standard AES through `crypto-js` for selected local fields and optional passphrase
exports. Random application key material is kept through `expo-secure-store`; field helpers live in
`database/encryptionHelpers.ts`. Encrypted categories include nutrition log snapshots, sensitive
user metrics, selected saved-for-later values, API keys, and optionally complete exports.

The app does not implement a proprietary cipher, but it does use standard encryption in addition to
operating-system security. For App Store Connect, that is the technically accurate characterization;
Apple may still require jurisdiction-specific export documentation. The Android SecureStore queue
patch changes scheduling only, not algorithms, aliases, or stored formats.

Primary implementation references:

- `utils/encryption.ts`
- `utils/encryptionKeyStorage.ts`
- `database/encryptionHelpers.ts`
- `database/exportDbCore.ts`
- `database/importDb.ts`

## Health platform integration

Android uses `react-native-health-connect`; iOS uses
`@kingstinct/react-native-healthkit`. Platform-specific service files present a shared app-facing
shape for permissions, workouts, nutrition, weight, and body-composition data. Do not infer that a
native package was ignored merely because Prebuild did not add obvious handwritten Gradle or
Podfile lines—React Native and Expo autolinking resolve the installed modules.

Health data needs four safeguards:

- Gate every operation on platform availability and explicit permissions.
- Normalize external samples into metric database units before persistence.
- Use stable external IDs/deduplication metadata so bidirectional sync is idempotent.
- Keep local-only records and provider-written records distinguishable; an imported optical share
  must not inherit another device's Health Connect external ID.

The duplicate Health Connect package failure is documented in `docs/FIXES.md`.

## Optical transfer

### Why a fountain stream

A display-to-camera link is an erasure channel with no back-channel. Ordered chunks force a receiver
that misses one frame to wait for a complete loop. Musclog instead uses an LT fountain code: each
sequence number deterministically selects a pseudorandom subset of source blocks, and a receiver
can reconstruct the payload from roughly `1.25 × K` distinct frames in any order.

The app-to-app pipeline is:

```text
database/share JSON
→ UTF-8 + SHA-256
→ gzip
→ optional AES-256-CBC
→ versioned MLOG container
→ LT fountain frames with a fixed 20-byte header
→ base44 text
→ QR alphanumeric symbols
→ camera decode
→ frame/FNV checks + LT reconstruction
→ decrypt + gunzip + SHA-256 verification
→ validated restore or non-destructive share import
```

Compression must happen before encryption. Full-database containers and share containers use
different payload kinds; only the former can reach destructive restore.

The fountain and frame protocol were ported from the MIT releases of
[decimen-optical-transfer](https://github.com/bashalarmistalt/decimen-optical-transfer) v0.3.0 and
earlier. Upstream changed to AGPL-3.0-or-later at v0.4.0 on 2026-08-09, so later upstream code must
not be copied into this project without a deliberate licensing decision. The Game Boy QR encoder
also retains MIT notices from Project Nayuki and `bbbbbr/gameboy_qrcode` /
`bbbbbr/gameboy_qr_paint`.

### Why base44

Vision Camera and ML Kit expose decoded QR text, not arbitrary bytes; invalid UTF-8 binary frames
can arrive with no value. `utils/optical/base44.ts` uses the QR alphanumeric alphabet without space,
packing two bytes into three characters. It keeps QR alphanumeric mode and costs about 3.1%, while
base64 would force byte mode and cost roughly 25%. Space is excluded so trimming cannot corrupt a
frame.

### Camera and density constraints

The Android vision-camera code-scanner analyzer uses CameraX's default analysis resolution. It was
measured at 640×480 and the sender cannot raise it. The sender also cannot observe the receiving
camera's autofocus, sensor, lighting, or missed frames, so sender-side calibration cannot choose an
aggressive density reliably.

Automatic choice is therefore capped at the conservative `tiny` preset, with user-controlled speed
and density available while streaming. Changing speed is live; changing density starts a new stream
identity and resets receiver progress while reusing the already packed container.

Approximate preset capacity at a 480 px short edge:

| Preset   | QR version | Pixels/module at ~90% fill | Payload bytes/frame |
| -------- | ---------: | -------------------------: | ------------------: |
| micro    |         13 |                       5.61 |                 412 |
| tiny     |         16 |                       4.85 |                 568 |
| compact  |         20 |                       4.11 |                 832 |
| standard |         24 |                       3.57 |               1,136 |
| dense    |         27 |                       3.25 |               1,420 |
| max      |         33 |                       2.75 |               2,006 |

QR version 40 was rejected for the native receiver. Higher density also brought little benefit on a
slow sender because encode work grows with symbol area.

### Measurements

On a Moto Z3 Play release build, QR encode p90 ranged from 81 ms (`tiny`, 548 payload bytes in the
measured configuration) to 321 ms (`max`, 1,986 bytes). Effective encode-bound throughput remained
about 6.1–6.7 KB/s across presets, while decode tolerance worsened with density. Rasterization was
only 0.5–1.8 ms; Reed–Solomon/QR encoding dominated.

A real 649 KB JSON export compressed with gzip level 6 to 70.2 KB in 802 ms (9.2×). Level 1 was
75.4 KB and level 9 was 69.7 KB, so level 6 is the useful tradeoff.

Pixel 6 → Moto Z3 Play tests at `dense` recovered 100 KB in 34.5 seconds and 385 KB in 99.8 seconds,
both with exact FNV/SHA verification. A typical 70 KB compressed export extrapolated to roughly
20–25 seconds.

The deterministic-logarithm sweep hashed to `0x27b0f3cc` on Hermes, matching V8 and the upstream
golden vector. Re-run the on-device bench after Hermes or Expo changes; one arithmetic disagreement
would silently make sender and receiver choose different fountain blocks.

### Frozen compatibility contracts

`utils/optical/fountain.ts` and `utils/optical/frameProtocol.ts` are frozen across app releases. Do
not change `dlog`, soliton selection, seeds, indices, the little-endian 20-byte header, or its magic
without a new wire version. Evolve the reassembled container instead, where the receiver can report
an intelligible version mismatch. Golden tests are compatibility tests, not snapshots to update.

The frame loop lives once in `hooks/useQrFrameLoop.ts` and is shared by production and the bench.
It self-schedules, disposes native images, and builds only a cache large enough to loop safely.
Receiver progress is based on collected frames because LT peeling solves blocks late.

### Game Boy sender

Musclog GB is sender-only. It can send its whole database or one nutrition day. Scarce memory means
it streams a compact JSON schema from SRAM/ROM rather than constructing the payload in one buffer.
It uses 292-byte fountain blocks, base44, and fixed QR version 11-L/mask 0.

`data/gameBoyOpticalProtocol.json` is the shared TypeScript/C contract for export versions, enums,
and append-only food/exercise identity tables. Positions are stable identities in cartridge saves
and optical payloads; never sort or regenerate them from a changing popularity subset. Unknown
newer indices fall back to the tuple shipped by the cartridge instead of rejecting the transfer.

Whole-database transfer is a confirmed destructive replacement after backup. A day transfer expands
into the same rootless `nutritionDay` share envelope used by app senders and asks the receiver to add
or replace. Because the cartridge stores no meal time/type, imported Game Boy entries use local noon
and `other`, and the preview says that times are unknown.

Optical buffers are transient SRAM bank-3 scratch. Custom foods end at `0x0A2F`; the QR workspaces
start at `0x0B00`, the binary frame at `0x0F00`, the base44 text at `0x1040` and the 12-block
payload cache fills `0x1250..0x1FFF`. The streamed exporter may read the food-log layout directly,
but no optical code may overwrite profile, food-log, workout-log, metric or custom-food data. QR
version 11 occupies 324 tiles across both CGB VRAM banks: the attribute map must keep `S_BANK` for
tiles 256-323 and the renderer must set `LCDCF_BG8000`. The font UI selects signed `0x8800`
addressing, under which tile IDs 0-127 resolve to the font at `0x9000` instead of QR data.

### Web receiver

Web draws with DOM canvas and reads `getUserMedia`. It tries the browser's `BarcodeDetector` only
after confirming QR support, then falls back to self-hosted `zxing-wasm` (zxing-cpp). In the local
simulated-camera harness, the older pure-JS ZXing decoder read 5/18 stressed frames at 10–280 ms;
zxing-cpp read 18/18 at 2–12 ms, including the densest 2.6 px/module case.

The wasm is copied into `public/` by `scripts/sync-web-wasm.js` and loaded from the app's own origin.
There is intentionally no CDN fallback because offline transfer must not depend on or notify a third
party.

## Integrating progression and weekly reviews

The everyday loop is plan → train → understand changes → review the week. MacroFactor’s [inline logging and nearby timers](https://macrofactor.com/wp-content/uploads/2026/01/Workouts-Quick-Start-Guide.pdf), [contextual progression explanations](https://help.macrofactorapp.com/en/articles/391-what-does-the-smart-progression-wand-mean), and [declinable weekly nutrition decisions](https://help.macrofactorapp.com/en/articles/247-introduction-to-check-ins-and-coaching-modules) inform presentation. They do not supply Musclog’s algorithms. Musclog retains deterministic local calculations and optional AI.

Workout progression runs immediately at session start and between applicable sets, with read-only future projections after training. Weekly training acknowledgement summarizes it and never approves or delays it. Nutrition targets can instead use weekly approval: dated stable targets start tomorrow, keeping a clear historical record. The weekly recommendation includes available expenditure history before solving the existing goal trajectory; the daily resolver preserves its legacy trajectory branch. Formula baselines and empirical estimates are labeled separately, with existing evidence thresholds rather than invented confidence scores. Periodization, watches, social features and reproducing proprietary algorithms remain outside this implementation.

## Cycle tracking: prediction thresholds and evidence

**Prediction is a range with a confidence level.** `utils/cycle/cycleStats.ts` centres the prediction on a recency-weighted median of up to the last 12 usable cycles (`predictedLength`; a cycle six back counts half), and the range includes the shortest to longest of them, padded to at least seven days either side of the predicted length below three usable cycles, three below five, and one thereafter. The plain median (`medianLength`) and the true shortest/longest (`rangeLow`/`rangeHigh`) are what the user, the reminder explainer and the appointment summary are shown as facts; the details sheet says when the prediction uses a different length. This is a historical heuristic, not a calibrated probability interval. An explicitly unknown fallback length suppresses dates until usable history exists. The prediction inspector reports retrospective next-start coverage, midpoint error and window width using only earlier starts; this is not clinical validation. Confidence is `low` below two usable cycles, `moderate` below four and `high` from four; a spread above 9 days (the ACOG threshold for irregular cycles) lowers it one level, and above 20 days it is `low` and a single date is offered to be hidden. From six usable cycles, the one farthest from the median is left out of that spread, so a single unusual month does not relabel steady cycles for a year.

**The prediction benchmark.** `utils/cycle/__tests__/predictionBenchmark.test.ts` runs the same one-step-ahead check as the inspector over seeded synthetic histories (`syntheticCycles.ts`: regular, typical, variable, drifting, step change, rare outlier; 40 people × 24 cycles each). The profiles are modelling assumptions, not real data; validating against a public tracked-cycle dataset is still open. It reports hit rate, mean error and mean window width together, because a wider window always hits more often. Results that shaped the current model (hit rate / mean error days / window days):

| Profile      | Unweighted median (before) | Recency-weighted (now) |
| ------------ | -------------------------- | ---------------------- |
| regular      | 0.824 / 1.32 / 6.16        | 0.826 / 1.34 / 6.16    |
| typical      | 0.820 / 2.48 / 10.10       | 0.820 / 2.53 / 10.12   |
| variable     | 0.816 / 3.98 / 13.96       | 0.816 / 4.08 / 14.04   |
| drifting     | 0.817 / 2.09 / 7.92        | 0.819 / 1.94 / 7.92    |
| step change  | 0.803 / 3.20 / 9.96        | 0.802 / 2.80 / 9.97    |
| rare outlier | 0.814 / 2.87 / 12.67       | 0.815 / 2.94 / 12.74   |

Recency weighting cuts the error by 12% after a lasting change and 7% under drift, at a cost of 2–3% on noisy cycles; half-lives from 3 to 9 cycles traded these off, and 6 is the middle. Two other ideas were measured and rejected: a window learned from the person's own past prediction errors was no narrower than the shortest-to-longest window at the same hit rate, and leaving the outlier out of the window (rather than only the variability label) narrowed it by about 1.5 days but missed about 10% more starts. Moving the padding thresholds to the confidence thresholds (two and four cycles) narrowed windows by half a day and missed about 2% more starts, so the two sets stay separate. The numbers are named constants in `constants/cycle.ts`. Logged period count is deliberately not the input: four starts 70 days apart are four logs but a poor basis for a date.

**Which cycles count.** A gap under 15 days is treated as a probable mislog, and one at least 1.8 times the median of the others (with at least two others to compare) as a probable missed period. They are shown with the reason rather than dropped, and the person can manually exclude a cycle or confirm that a flagged long interval really happened. Confirmation never bypasses short-interval or physiological-context exclusions. Cycles under a method that usually stops ovulation, and postpartum cycles, are excluded because they are not natural cycles.

**Ovulation is not predicted from cycle length.** Calendar-style estimates identify ovulation poorly ([systematic review of consumer apps](https://pubmed.ncbi.nlm.nih.gov/29749274/)), so the fertile window is opt-in, shown with a not-contraception note, and absent whenever the context makes it meaningless (hormonal methods, postpartum, perimenopause, PCOS, tracking without bleeding). Which methods usually suppress ovulation follows the [NICHD overview](https://www.nichd.nih.gov/health/topics/contraception/conditioninfo/types): combined methods usually do, a hormonal IUD or progestin-only pill often does not, a copper IUD never does.

**No phase prescriptions.** A [meta-analysis of exercise performance across the cycle](https://link.springer.com/article/10.1007/s40279-020-01319-3) found trivial average differences and does not support universal phase-based guidance. The app therefore removed the fixed energy labels and intensity multipliers and instead reports how the person's own logged symptoms, mood and workout volume behaved near the start of their periods, only from three or more cycles and with the evidence listed.

**Residual metadata.** The cycle tables encrypt every personal field in one `payload`, but record ids and `created_at` / `updated_at` stay plaintext, so the device can reveal _when_ something was logged, never _what_. Exports shared outside the app, and local recovery points made before the conversion, can hold plaintext copies; "delete all cycle data" offers to remove the recovery points and says plainly that shared files are out of reach.

**Dates.** Starts and ends are local calendar days. Predicted dates are computed with calendar-day arithmetic (`utils/cycle/dates.ts`), never `start + N * 24h`, which lands an hour off midnight across a daylight-saving change and moves a predicted day at the edge of a range.

### Cycle journal portability and recovery

Cycle-only JSON version 1 identifies itself with `format: "musclog-cycle"` and `version: 1`.
Its arrays are `periods`, `dayLogs`, `contexts` and `moods`; `config` optionally carries usual
lengths, goals, custom symptoms, enabled observation fields and custom field definitions.
Record ids, cycle ids and source timezone offsets do not travel: start/end/day/effective dates
are local `YYYY-MM-DD` calendar dates, converted to local midnight on the receiving device.
Period end kind, exclusions, notes, symptom severity, explicit no-symptoms responses and custom
labels survive. Shared mood history is included explicitly, including days without cycle logs.
Future versions fail validation rather than silently discarding fields.

CSV periods retain their original columns and add `excluded_from_stats`, preserving user exclusions even for an unfinished cycle. Daily CSV adds `mood_0_4`, `observations_json` and
`symptoms_json`; the last two contain JSON inside RFC 4180 escaped cells. The JSON symptom
column avoids ambiguous delimiters in user-created names; older daily CSVs retain support for
`key:severity` pairs separated by semicolons. Context CSV uses `effective_from`, `life_stage`,
`contraception`, `note`. Plain-text notes are defused for spreadsheet formula execution.
JSON is the complete format for recovery, including configuration and field definitions;
individual CSV files are primarily for inspection and selective migration. Future journal/mood entries that older app versions allowed are preserved on import; insights and appointment summaries exclude them until their date. Other trackers'
formats are not accepted yet.

Imports merge without clearing the database. A matching date is kept by default; explicitly
choosing replacement replaces that record, rather than silently combining incompatible
observations. Overlapping periods against existing data are counted and skipped. Duplicates
within a file, future period/context dates, invalid calendar dates, conflicting custom field definitions and invalid
values reject the file. The service repeats validation and reads under its writer before one
batch. New custom definitions are carried even when other preferences are kept, to preserve
readable history. Empty imported day entries do not create observations; an explicitly replaced
empty day clears its existing day record.

Encrypted backups wrap this JSON with `format: "musclog-cycle-encrypted"`, version 1,
algorithm `PBKDF2-SHA256/AES-256-CBC/HMAC-SHA256`, 210,000 iterations, a random 16-byte salt and
IV, base64 ciphertext and a hex HMAC. PBKDF2 derives separate 32-byte encryption/authentication
keys. Authentication covers the format, version, algorithm, work factor, salt, IV and ciphertext,
and is checked before decryption. The password is preserved exactly, confirmed before export,
and never persisted. A lost password cannot be recovered by the app. A backup needs storage
outside the phone; the last-prepared timestamp deliberately makes no claim that the share sheet
completed or that a durable external copy exists. There is no automatic sync.

Cycle symptom comparisons are observational: daily cell values stay missing when unlogged,
explicit no-symptoms is zero, and historic unrated presence has its own marker. The pre-period
view aligns to the next recorded start, never a predicted one. Recurring pre-period symptom
insights inspect seven days and still require at least three observed cycles.

### Completing the cycle journal

Daily-life impact complements numerical pain and flow: disruption, activity limitation and inability to do usual activities are self-reported observations, not severity-based triage. NHS [heavy-period guidance](https://www.nhs.uk/conditions/heavy-periods/) and [period-pain guidance](https://www.nhs.uk/symptoms/period-pain/) support discussing symptoms that affect daily life. The optional PMS diary references [RCOG guidance](https://www.rcog.org.uk/for-the-public/browse-our-patient-information/managing-premenstrual-syndrome-pms/) on prospective recording over two cycles; it is explicitly not a validated PMDD instrument. Clinician review and validated condition-specific tools remain future work.

Trends without bleeding dates use calendar time and actual logged values, never inferred menstrual phases. Imported Health Connect/HealthKit bleeding and basal temperature are separate provenance records; skin temperature is not treated as basal temperature. Health exports use each platform's documented types and stable Musclog identifiers and never forward sex, medication, notes or imported values. The user's store permissions can limit the history visible to the app.

Backups remain manual per user preference. The user explicitly prepares a password-protected, authenticated file and chooses where to save it. Last-prepared status is not proof of off-device storage. New-phone recovery requires the retained file and its password; optional reminders only prompt the user. Automatic client-encrypted cloud backup and multi-device synchronization remain future work.

## Cycle reminders: what people keep enabled

A review of period-tracker notifications (Flo, Clue, Period Calendar, Natural Cycles, Stardust, Maya, WomanLog, Clover, Euki, Apple Health; their documentation, store reviews and community threads, plus platform guidance and prediction studies) decided the reminder design:

- **People disable everything to escape one noisy category.** Each reminder is its own switch, there is no engagement, content or promotional notification at all, and the daily check-in is off by default.
- **The lock screen is a public place.** Wording is a separate choice from tone: Private (never says what it is about, the default), Subtle (names the task, never the topic) and Detailed. Settings preview the exact text, built by the same function that schedules it. Android additionally gets a `cycle` channel with PRIVATE lock-screen visibility.
- **A calendar estimate is not a date.** Calendar-based fertile-day classification is frequently wrong, especially with irregular cycles, and generic trackers' period predictions can be days off. Detailed copy therefore states the estimated range and calls it an estimate; fertile-window copy says it is not confirmation of ovulation and not contraception.
- **A longer cycle is not a pregnancy prompt.** The optional "longer than usual" reminder is neutral and names no reason; the explainer says Musclog never assumes one. Recording a pregnancy loss stops every prediction and period reminder (the context suppresses them) and offers — never applies — a quiet period for the rest.
- **Reminders must explain themselves.** Each states when it fires, how often, and whether its date is an estimate or a time the person chose; tapping one opens "why did I get this?" with the cycles behind it.
- **Adherence reminders outrank everything else.** The pill reminder knows the pack (21 + 7, 24 + 4, continuous) instead of nagging through pill-free days, and a pause does not silence it.
- **Ask for permission in context.** Notification permission is requested when a reminder is switched on, and a delivery check shows whether a reminder can arrive at all, with a test send.

- **A button is a second lock-screen surface.** The pill reminder's actions are worded Done / Later / Skip, not "Taken", because the notification text can be set to say nothing about pills and an action row reading "Taken" would give it away. "Done" and "Skip" write the answer straight onto the day (`observations.pill`, shown and correctable in the day sheet); "Later" and "Snooze" re-send the same wording once as a separate `menstrual-cycle-snooze` notification, which an ordinary reschedule must not erase but must re-check — a pause or a context change that removes the prediction cancels a snoozed estimate, and only the pill (pause-exempt) and routines the person scheduled survive it.

Per-category lock-screen levels and wearable sync alerts are recorded in `docs/FUTURE_FEATURES.md`.

## Workout notifications: what is a notification and what is a surface

A review of workout-app notifications (Hevy, MacroFactor Workouts, Strong, Fitbod, trainwell, Keep, Strava, Apple Fitness; their help centres, release notes, store reviews and community threads, plus Apple and Android guidance) decided the design:

- **Four jobs hide behind one permission prompt**: in-workout timing, adherence reminders, coaching/social, and marketing. Musclog sends only the first two, each with its own switch and Android channel, and nothing promotional or social.
- **The rest alert is infrastructure, not engagement.** The complaint that recurs is not "too many" but "too quiet, delayed, indistinguishable or missing". So it is the only `timeSensitive` notification, keeps the loudest channel, can repeat once, and is configurable on three independent axes rather than one "stronger" default: the chime (off moves it to a vibrate-only channel — Android fixes a channel's sound at creation), the haptic firmness, and a "get ready" heads-up (off / 10 / 20 / 30 s) that is both a visual state with a single buzz and, backgrounded, a quiet notification. Users disagree sharply on volume, which is why there is no single right default.
- **A timed set is not a rest.** Strong's threads show lifters repurposing the rest timer for planks and holds. The work timer is a separate primitive that counts a duration down and then hands over to the rest timer — and because logging the set a moment later would start a second rest, the timer remembers the rest it started and the next set completion skips its own.
- **A reminder should say why it exists and offer a narrower exit than "turn everything off".** A tapped workout reminder opens a sheet that names the workout, the planned weekday and time and whether that day came from a plan or the workout's own schedule, and offers a one-week pause, turning workout reminders off, or the notification settings. A per-workout mute and an editable per-plan reminder time are not built (see `docs/FUTURE_FEATURES.md`).
- **Persistent surfaces beat repeated pushes** (a Live Activity or chronometer notification over a stream of banners). That is the largest remaining item and the only one needing native code; it is specified in `docs/FUTURE_FEATURES.md`.

### Cycle phase and training

Cycle-phase effects on strength and performance are small and inconsistent (a trivial reduction in the early follicular phase in pooled data, with low-certainty evidence), and follicular-phase length, hence ovulation day, varies widely between and within people. The app therefore draws no phase-based training conclusions and shows no cycle card in the live workout session, where an observation would read as a prediction about today. The personal "lower volume near a period start" observation compares each session only with the same workout away from period starts, excludes deliberate lighter weeks, and needs four comparable cycles.

## Strength levels: what the numbers are

Levels are thresholds on the same relative strength goal projection uses: estimated 1RM ÷ (body weight × `loadMultiplier` × a sex factor). They are product choices, not published norms. Commercial strength-standard tables were deliberately not used; we can't cite or license them.

**Checked against [OpenPowerlifting](https://www.openpowerlifting.org) data** (public domain; the 2026-10-31 export from [opl-data](https://gitlab.com/openpowerlifting/opl-data)). Method: 4.06M entries, keeping `Raw` and `Wraps`, ages 18 to 39 or unknown, body weight of at least 40 kg, no disqualified or no-show results, and each lifter's single best lift ÷ body weight, leaving 507k lifters.

| Best lift ÷ body weight | p10  | p25  | p50  | p75  | p90  | p99  | Lifters |
| ----------------------- | ---- | ---- | ---- | ---- | ---- | ---- | ------- |
| Men, squat              | 1.62 | 1.91 | 2.22 | 2.52 | 2.81 | 3.36 | 271,617 |
| Men, bench              | 1.09 | 1.29 | 1.50 | 1.72 | 1.92 | 2.32 | 351,270 |
| Men, deadlift           | 1.91 | 2.22 | 2.55 | 2.87 | 3.18 | 3.76 | 297,534 |
| Women, squat            | 1.11 | 1.35 | 1.64 | 1.93 | 2.21 | 2.78 | 121,265 |
| Women, bench            | 0.60 | 0.73 | 0.89 | 1.07 | 1.26 | 1.67 | 137,696 |
| Women, deadlift         | 1.37 | 1.64 | 1.95 | 2.27 | 2.58 | 3.15 | 130,092 |

**`loadMultiplier` anchors stay as they are.** The men's medians run squat : bench : deadlift at 1.48 : 1 : 1.70; the anchors (1.4, 1.0, 1.8) run 1.40 : 1 : 1.80. That is within about 6%, under the noise of the model, and the anchors also drive the energy estimate, so moving them would change calories for no real gain. The data only covers these three lifts; every other multiplier is derived from them.

**The flat 0.7 sex factor did not hold up, so it is now split by region.** The women's-to-men's ratio of medians is 0.74 for squat, 0.76 for deadlift and 0.59 for bench. A single 0.7 graded women's bench about 15% too harshly. `strengthGenderFactor` uses 0.75 for legs and 0.6 for torso and arms, keeping 0.7 where the data says nothing (core, unknown).

**Boundaries.** Intermediate 1.0, advanced 1.5 and elite 1.8 are the tiers goal projection already used, so the two features can't disagree; novice 0.6 is new. On the men's data a normalized 1.5 sits near the competitor median (squat 1.59, bench 1.50, deadlift 1.42) and 1.0 sits just below the 10th percentile (1.16, 1.09, 1.06).

**What this sample can't say.** Competitors are a strong, self-selected group, so no percentile is ever shown to the user, and "advanced" means roughly "a typical raw competitor", not "top X% of gym-goers". Federation mix and weigh-in timing also shift these figures. The age adjustment was left out: it was allowed only with a primary source for the McCulloch coefficients, and a search found only secondary pages that disagree on who made the table, where it starts and how it is applied.

## Recent training load and weekly sets

The body map on Progress describes what was trained recently. It does not say a muscle has recovered or is ready, because a set count can't know that.

**Sourced:** 10 to 20 sets per muscle per week, and diminishing value past about 10 sets per muscle in one session, both from Schoenfeld, _Science and Development of Muscle Hypertrophy_, 2nd ed.

**Product choices, not research results:**

- A secondary mover counts as half a set. The other choices are 0 (ignores real work) and 1 (double-counts every press as a triceps session); half is the simple middle.
- One 48-hour half-life for every muscle, and a 7-day window. A per-muscle table of half-lives would look more precise without any data behind it.
- Shading edges of 0.5, 3 and 6 decayed sets.
- Rated and unrated sets count the same. Effort ratings are too sparse to weight by, and an unrated set is not an easy one.

**Deliberately not done:** lift-ratio "structural balance" tables (weak source). The push/pull and quad/hamstring lines state the person's own weekly sets and assert no ideal ratio. Sets are counted per body-map region, so a set listing two deltoid heads is one shoulder set.

## Importing history from other apps

Column layouts were checked against real exports, not only documented headers: [openweight](https://github.com/radupana/openweight) (Apache-2.0) ships real Strong and Hevy files plus hostile variants, [workout-data-sync](https://github.com/matanabudy/workout-data-sync) a Hevy sample, and [gymruntohevy](https://github.com/aimarchirico/gymruntohevy) Strong's current semicolon format. FitNotes (Android) is confirmed only by the columns [fitnotes2fit](https://github.com/tihawk/fitnotes2fit) binds, and FitNotes 2 (iOS) by no public file at all. None of these files are in this repository; our fixtures are hand-written.

Sanity limits (1000 kg, 1000 reps, 1000 km, 24 h per set) are product limits for spotting a broken cell, not physiological claims. A day-only date is stored at local noon, the same rule as Game Boy imports, so it stays on its day in every timezone. A timed set has no column of its own, so it keeps zero reps with the time in the exercise note rather than inventing reps.

## Comeback mode: what the research says and which numbers are our choices

The brief (`get-the-routine-back-research.md`, a literature and practitioner synthesis on restarting training and eating after a long break) agrees on the shape, not on numbers: there is no single right plan; start deliberately small; progress by how recovery feels rather than a fixed percentage; make a minimum viable day count; never double up after a miss; judge progress against week 1, not the old peak; plan with if-then cues; check in at weeks 2, 4, 8 and 12; ease into nutrition (maintenance, then a modest deficit, protein first); and use self-compassion, not guilt.

**Taken from the brief:** 1 to 3 working sets and about 3 to 4 reps in reserve early, two strength days plus easy cardio, the 10-minute minimum day, the if-then cue sentence, the miss rule ("do the next one, never double up"), the checkpoint weeks, and the 300 to 500 kcal deficit range after a maintenance start.

**Product choices (the brief gives sets and effort, not loads or schedules):**

- Load factor against the pre-break load by break length: 0.9 (under a month), 0.8 (1 to 3 months), 0.7 (3 to 6 months), 0.6 (over 6 months), plus 0.1 per week, capped at 0.95. Detraining is faster for strength endurance than for maximal strength and varies widely, so these are conservative defaults the lifter's own sets override: the floor is any load already performed during the comeback.
- Reps in reserve 4, 3, 3, 2 and working-set caps 2, 2, 3, plan across weeks 1 to 4 (1 in week 1 when energy is low).
- Deficit size: 300 kcal, or 500 when the person reports plenty of energy; offered at week 2, clamped to the minimum-calorie floor.
- The 14-day lapse threshold, the 30-day re-offer, and 10 days of silence as "stalled".

**Deliberately not done:** phase- or mood-based prescriptions, a guilt-framed streak (the card counts active days instead), automatic deficits, and any clinical screening beyond a one-line see-a-doctor note for long breaks and a quiet support link. Wellbeing is a light touch: one optional energy question that makes the start gentler.

## Your year in Musclog: the food posters

The protein poster states a total, in the person's own units, and one comparison. Which numbers are
ours: a medium cooked chicken breast is counted as 40 g of protein (USDA FoodData Central lists
roasted chicken breast at about 31 g per 100 g; a medium breast is roughly 130 g), and the weighed
objects are everyday sizes (a 1 kg bag of whey at about 80% protein, a cat 4.5 kg, a bowling ball
7.3 kg, an Olympic barbell 20 kg). A comparison appears only from about two of the object (ratio
1.75), so the rounded count is never more than a seventh off. Calories are deliberately never
compared with food: "that is 300 pizzas" reads as a verdict on eating. The jokes borrow shared gym
and diary culture (the chicken, rice and broccoli meal that [Mel Magazine](https://melmagazine.com/en-us/story/chicken-broccoli-rice-bodybuilding-meme)
traces to bodybuilding, and "I'll log it later", the usual way diary tracking lapses) and stay on the food, never the person.

## Recipes: editable amounts, volume units and nested recipes (2026-12-07)

A report on 2.19.14 asked for three things at once: changing an ingredient's amount in a saved
meal, entering ingredients by volume (a can of tomatoes is 800 ml, a spoon of oil is a tablespoon)
and building a sauce once to use it inside several dishes.

**Grams stay canonical.** `meal_foods.amount` and `nutrition_logs.amount` hold grams (a portion
count when `portion_id` is set), because every nutrient calculation, scale and share already reads
them. `entered_unit` and `entered_amount` record only what the person typed, so reopening a row
shows "2 tbsp" and not "29.6 g". Changing the unit's density later therefore never rewrites a
logged gram weight. `MealService.saveMeal` updates rows in place (the same `meal_foods` id) in one
batch, so an edit is atomic and a failure leaves the meal as it was.

**A volume needs a density, and the density belongs to the food** (`foods.grams_per_ml`, null while
unknown). Water's 1 g/ml is shown as an estimate and used as the prefill, never saved by itself;
the first time a person logs a volume of a food with no density they are asked once ("1 cup of
flour weighs ..."), either by typing the weight or by picking a "Like..." reference, and the value
is written to the food in the same write as the log or recipe. A metric account measures with the
metric cup (250 ml), tablespoon (15 ml) and teaspoon (5 ml), an imperial account with the US ones
(236.588, 14.7868 and 4.92892 ml); `ML_PER_UNIT` in `utils/foodVolume.ts` holds both, and the same
typed amount therefore weighs a little differently between the two systems. A density is only
plausible between 0.05 and 3 g/ml (`isPlausibleGramsPerMl`, also the reference generator's floor;
the lightest reference, leafy greens, is 0.127).

**Where the numbers come from.** `npm run generate-food-densities -- --sr-dir <folder>` reads the
USDA FoodData Central SR Legacy CSV download (public domain) and, for each match in
`scripts/food-density-matches.json`, takes the median of gram weight divided by the volume of each
household measure listed there. It writes `data/foundationFoodDensities.json` (keyed by the
foundation food's `external_id`) and `data/foodDensityReferences.json` (the 35 "Like..." choices). Run `npx prettier --write` on both files afterwards, because the generator writes plain `JSON.stringify` output.
The matches are chosen by hand, one entry per food, and the generator fails when a match has no
usable measure. Foundation foods with no match (55 of the 223 have one) get no density and ask once
like any other food. These numbers are reference data and need a maintainer's review
before a release. `FoodDensityBackfill` (a `runOnce` boot task) fills installs that seeded earlier
and never overwrites a value the person set.

**Recipes inside recipes are live links.** `meal_subrecipes` rows (`meal_id`, `subrecipe_meal_id`,
`amount_g`) point at the other recipe, so editing the sauce changes every dish that uses it. The
amount is grams of the prepared sub-recipe: its reference weight is `preparedWeightGrams` when the
recipe has one, else the raw ingredient total, and the nutrition of a link is the sub-recipe's
nutrition scaled by `amount_g / reference weight`. That is also how a per-ingredient cooked weight
is expressed: pasta cooked in water becomes its own recipe whose prepared weight is the cooked
weight, and the dish uses that recipe. `utils/recipeGraph.ts` flattens the graph (depth limit
`MAX_RECIPE_DEPTH` 5) and `MealService.saveMeal` refuses a save that would create a cycle, exceed
the depth or point at a recipe that no longer exists (`RecipeNestingError`), before anything is
written. A sub-recipe deleted from My Meals keeps counting in the dishes that use it, and those
dishes show it as a deleted recipe; the delete confirmation names the recipes that use it. Logging
a recipe flattens it into its foods, scaled to the portion, through `MealService.resolveMeal` (one meal) or `resolveMeals` (many, one graph load).

**Sharing.** The text share expands nested recipes as indented lines and writes volume amounts as
typed with their weight. The optical and link share (`kind: 'meal'`) carries the nested meals,
their foods and the `meal_subrecipes` rows. `kindVersion` is 2 only when the recipe has a nested
recipe; a plain recipe stays at 1 and omits `meal_subrecipes`, so a phone that predates this
change still reads it, and a newer envelope is refused with "update the app". Nested meals never
carry a photo, and on receive every meal is created fresh (the `meals` dedupe is `create`), so the
copy's links point at the copies, not at the sender's ids.

## Canadian Nutrient File: a downloaded dataset, not the live API (2026-12-07)

Measured on 2026-12-07:

- **The API** (`https://food-nutrition.canada.ca/api/canadian-nutrient-file/`, no key, `access-control-allow-origin: *`) cannot search: `/food` ignores `name`, `search`, `q` and `description` and always returns every food (5,690; 471 KB in English, 512 KB in French), with only a code and a description, no alternate names and no food group. Nutrients (`/nutrientamount`, about 15 KB per food) and servings (`/servingsize`, still the 2015 conversion factors, 1.44 meaning 144 g) are one call each per food. It serves an older edition: the 2026 release has 5,993 foods, and 1,047 of the descriptions both have differ.
- **The 2026 open data** (open.canada.ca, Open Government Licence – Canada, a 26.7 MB zip of bilingual CSV files with alternate names such as "pop, soda" for cola): every food has energy, protein, fat and carbohydrate; fibre is missing for 219 foods, and the CNF says a missing value means unknown, not zero.
- **Sizes**: the catalogue alone is 851 KB (148 KB gzipped); names, 37 nutrients and servings are 2.6 MB (about 660 KB gzipped). Parsing and indexing it takes 98 ms in Node and one search 3–5 ms.

Decision: the second, converted by `scripts/generate-cnf-dataset.js`, served from musclog.app and downloaded once when the person asks. Search and logging then work offline, use the current edition, send no query anywhere and need no infrastructure. The live API would still need the whole list cached on the phone for search, plus a connection and a request to Health Canada for every food opened.

Mapping rules (`data/cnfNutrients.json`): energy is code 208 (kcal), never 268 (kJ). Carbohydrate 205 is "total (by difference)" and includes fibre (291), so it is stored as published. Milligrams and micrograms are divided to grams like every other micronutrient in the app. Vitamin A is RAE (320), vitamin D is in µg (328, not the IU of 324), vitamin E is alpha-tocopherol (323), niacin is preformed (406), folate is the naturally occurring folate (432) and folic acid is 431; total folacin (417) and dietary folate equivalents (435) are left out so nothing is counted twice. Monounsaturated and polyunsaturated totals (645, 646) go to `monounsaturatedFat` and `polyFat`. Not mapped: amino acids, single fatty acids, sugars by type, carotenoids, sterols, choline and betaine; the CNF has no iodine. Servings: only user-defined measures (type 6) that weigh more than zero; refuse (3) and yield (9) describe preparation, not portions, and a "100 g" measure is dropped because the app always offers 100 g. Terms: credit "Canadian Nutrient File, Health Canada, 2026"; values may be shown per serving but not changed; no implied endorsement.

To publish a new edition: point `SOURCE` (URL and SHA-256) and `EDITION` in `scripts/generate-cnf-dataset.js` at the new zip (or bump `REVISION` for a change in the conversion), run `npm run generate-cnf-dataset`, review the diff of `data/cnfDataset.json`, and keep the older `public/data/cnf/` file while released apps still pin it. An installed copy stays usable until the person taps Update in Settings → Food and nutrition.

### The small copy inside the app, for on-device meal estimates (2026-12-28)

On-device AI only names each food and its grams. Calories, macros, vitamins and minerals come from a trimmed copy of the CNF that ships in the app: `data/cnfFoodTable.json` (numbers, keyed by food code; written by `scripts/generate-cnf-dataset.js`, `--table-only` to rebuild just it) and one names file per language, `data/cnfFoodNames<Xx><Xx>.json` (next subsection). Both are never hand-edited; `scripts/__tests__/cnfFoodTable.test.ts` and `cnfFoodNames.test.ts` compare them with the published dataset. The table holds every food except group 3 (baby food), 5,894 foods with 21 nutrients at 3 significant digits. With the names of all ten languages it is 2.5 MB of JSON, about 700 KB gzipped. They are loaded on first use, one language at a time, by on-device AI only (`ProviderPolicy.usesFoodTable`), and the web build gets `cnf-food-table-stub.js` instead. The full dataset a person can download is separate and unchanged.

**The order for each ingredient**: a food the person already has (a remembered pick, then a name match), then the table, then the AI's own calories and macros with no vitamins. `matchIngredientsToKnownFoods` (`utils/coachMealFoods.ts`) answers it for every path. The table's carbohydrate includes fibre, so a row carries carbs minus fibre, like every AI ingredient without a food id. Folate is the natural folate plus folic acid (432 + 431), because the diet score reads only `folate`. A downloaded CNF food that states both is added up the same way (`cnfMicrosFromNutrition`) and keeps `folicAcid` as well.

**The review names the entry** (2026-12-28): a match can be wrong ("red wine" matched vinegar) and the row keeps the AI's name, so the numbers alone looked merely odd. A row that uses the table therefore shows the entry's name, in the app's language, where other rows say "Estimate", and "Ingredient details" repeats it above "Replace food". The name is the CNF's own, unshortened, so it wraps. Replacing stays the same row tap and search; no button was added.

**The match** (`utils/foodTable/foodTableMatch.ts`, numbers in `data/rules/nutrition.json` → `foodTable`) scores words by how rare they are, prefers entries whose first words were asked for, and charges for words nobody asked for and for dry or unprepared entries. The single best entry is taken, and only when at least 60% of the name (by rarity) is found in it. Averaging the best 3 or 5 entries was worse. Two rules were added to the first version of the formula, because short everyday names went to absurd entries ("milk" to a milk cracker, "beef" to raw beef fat): a charge when the food's main word, the part before the first comma, was not asked for, and the dry-food charge also for entries that are a cut of fat.

Measured on names it was not tuned on (share of simulated 12-food days whose vitamin and mineral totals land within 30% of the truth):

| Food names                    | First formula | Shipped | Foods answered |
| ----------------------------- | ------------- | ------- | -------------- |
| UK composition table (CoFID)  | 42%           | 42%     | 59%            |
| US survey foods (FNDDS)       | 54%           | 56%     | 78%            |
| Short US survey names ("NFS") | 53%           | 57%     | 89%            |

The 1.2B model guessing the same nutrients scored 22% on the UK and 36% on the US names. Calories land within 25% for 50 to 60% of the foods the table answers.

- **Tried and dropped**: refusing every entry whose main word was not asked for. It fixes "red wine" (vinegar) and "oatmeal" (a cookie), but quality on held-out names stayed the same (42%, 55%, 56%) and it answered 6 to 16 points fewer foods, because "cheddar", "feta", "salsa" and "popcorn" sit under another main word.
- **One-word names** went to absurd entries before the foods had other names: oatmeal (a cookie), steak (a pie), hamburger (the bun), red wine (vinegar), bacon (turkey bacon), milk (chocolate milk), rice (Spanish rice). Everyday names in the overrides file fix the ones found, not another matching rule. A food the person has still wins over the table. Vitamins D, E and K stay weak.
- **Languages**: the search uses the English name the model gives (or the displayed name without one) against the English names, and the displayed name against the app language's names. The better of the two answers wins. There is no translation request.

#### Names per language (2026-12-28)

`scripts/generate-cnf-food-names.js` (`npm run generate-cnf-food-names`, pure half in `scripts/lib/cnfFoodNames.js`) writes the files; `utils/foodTable/cnfFoodNames.ts` is the one reader, and the app bundles all ten.

- **English and French** are Health Canada's own (the French is Canadian: yogourt, soya, croustilles, so the overrides add the European words as synonyms).
- **The other languages** are composed on the phone from translations of the 3,655 comma-separated parts the English names are made of (`scripts/cnf-food-name-segments/<lang>.json`, machine translated; only a missing part is ever translated again). Their files hold those parts, not a name per food, and `utils/foodTable/composeFoodName.js`, shared with the generator, puts them together. A name per food would have cost the eight languages 3.5 MB installed and 750 KB of download instead of 670 KB and 334 KB. A part whose meaning depends on the food takes a `head|part` correction: "white" is egg white after "Egg" and a colour elsewhere, and unqualified translations had it wrong.
- **Health Canada's "other names" are search tags as much as names**, so most are left out: claims ("fat free", "no fat"), repeats of the name, names shared by more than 4 foods and names that more than 2 other foods are already called. What is left are `aliases`, which answer only when every one of their words was asked for. As ordinary names, short tags took over generic words ("coffee" went to a creamer, "beer" to ginger ale).
- **Corrections** are in `scripts/cnf-food-name-overrides.json`: `drop`, `words` (synonyms), `segments` and `foods` (`name`, `also`).

Measured 2026-12-28 on the 225 foundation food names, for a food that arrives with no English name. "Right" is calories within 25% (or 25 kcal) of the foundation food. Sizes are what one language's file adds to the compiled app (Hermes bytecode, gzipped for the download).

| Language   | English names only: answered, right | With its names: answered, right | Installed | Download |
| ---------- | ----------------------------------- | ------------------------------- | --------- | -------- |
| French     | 3%, 2%                              | 56%, 44%                        | 588 KB    | 103 KB   |
| Portuguese | 2%, 2%                              | 48%, 36%                        | 112 KB    | 69 KB    |
| Italian    | 4%, 4%                              | 48%, 35%                        | 96 KB     | 68 KB    |
| Turkish    | 1%, 1%                              | 41%, 30%                        | 125 KB    | 69 KB    |
| Spanish    | 7%, 4%                              | 38%, 29%                        | 108 KB    | 69 KB    |
| Polish     | 1%, 1%                              | 36%, 27%                        | 124 KB    | 72 KB    |
| Russian    | 0%, 0%                              | 35%, 26%                        | 146 KB    | 73 KB    |
| Dutch      | 3%, 2%                              | 33%, 24%                        | 92 KB     | 67 KB    |
| German     | 3%, 2%                              | 27%, 20%                        | 109 KB    | 71 KB    |

The eight translated languages together are 670 KB and 334 KB, less than their sum, because the English parts they are keyed by are stored once. All the names, French and the English other names included, add 1.24 MB installed and 444 KB of download to the app.

The matcher compares whole words and only removes English plurals, so an inflected form misses unless a name or an override has it. An answer that is not right puts wrong numbers where the AI's own guess would have been.

**Gaps on foods the person already has.** After an on-device meal is logged, vitamins and minerals such a food lacks are filled from its table match (`EstimatedNutrientsService.fillGapsFromFoodTable`). A stated value, zero included, is never replaced, and saturated fat and sugar are left alone. Foods typed by hand are filled the same way (the maintainer's choice, 2026-12-28): the hand-entry form saves a blank field as absent, so what the person typed, zero included, stays. Foods counted per serving and CNF foods are not touched. Because this writes to the person's food, the table entry must also have similar calories (within 25% or 25 kcal, `foodTable.sameFoodCalories`): without that, raw rice took the vitamins of cooked rice. A built-in USDA food is looked up by its description, because the numbers follow it and the name can be another food ("Pine Nuts" is described as walnuts, "Clam Juice" as prune juice). 110 of the 225 built-in foods find an entry this way.

**Credit**: a line under the food list of the meal review whenever a row uses the table (`foodSearch.credit.cnfTable`), and Settings → Third-party notices, which says the built-in copy is rounded.

## Unknown nutrients are not zero

Decided 2026-12-27, before any diet score reads these fields: a score that takes "not stated" for "none" calls a salty meal low in sodium.

- **`foods.micros_json` is grams per 100 g, and a key is there only when somebody stated it.** A stated 0 is kept. Product mappers (`utils/externalFoodProduct.ts`, `openFoodFactsMapper.ts`, `usdaMapper.ts`, `musclogProduct.ts`), AI estimates and quick entries leave a missing nutrient out; the details screens hide it either way.
- **`MicrosData` keys only.** The `@json` sanitizer drops every other key when the food is saved, which is how USDA's nutrient numbers and Open Food Facts' `vitamin-c_100g` were lost. `usdaMicrosPer100g` reuses the unit table of `data/cnfNutrients.json`; `offMicrosPer100g` has its own field list.
- **A person reads and types each one in the unit food labels print** (`MICRO_DISPLAY_UNIT`, `utils/nutrientUnits.ts`); only the form converts, and only for a field that changed. `folate` is all folate, added folic acid included, whichever provider it came from.
- **A value nothing could hold is dropped, not guessed** (`dropImpossibleMicros`, `utils/microCeilings.ts`; limits per 100 g in the display unit, `data/rules/nutrition.json` → `microCeilingPer100g`). The limits sit above the richest food in the Canadian Nutrient File, so a concentrated supplement can lose a real value, and a wrong value under the limit still passes.
- **Open Food Facts `_serving` values are not per 100 g.** A nutrient stated only per serving is left out. Version 3 answers give `value` already in grams and kilocalories; `unit` there is only what was entered.
- **AI meal estimates get these nutrients from a second request, after the meal is logged** (decided 2026-12-27). The first request gives foods, grams and macros and nothing else, so nobody waits for vitamins. Then `estimateNutrientsLater` (`services/nutrientFollowUp.ts`) sends the final foods with their macros per 100 g and asks for saturated fat, sugar, sodium and the 12 vitamins and minerals Diet Balance reads (`utils/nutrientEstimate.ts`, `utils/coachNutrients.ts`), each in the unit food tables print. `EstimatedNutrientsService` writes the answer to the food and to the diary entry just logged.
  - **It only fills gaps.** A stated value, zero included, always wins. A food that already has 40% of the fifteen (`nutrientEstimates.minKnownShare`) is not asked about, so an estimate that is reused costs nothing. A food renamed or deleted meanwhile is skipped.
  - **It is allowed to fail.** Nothing is shown, the nutrients stay unknown, and the next time that food is logged from an AI estimate it is asked again. It uses only the first provider, never the fallback, because a fallback announces itself on screen. Closing the app drops a request that has not finished.
  - **What it refuses**: more saturated fat than fat, more sugar than carbs, more of a vitamin or mineral than any Canadian Nutrient File food holds (`nutrientEstimates.maxPer100g`, which catches milligrams read as grams), and an answer where all twelve vitamins and minerals are 0, which is a model that did not know.
  - **Who is asked**: every cloud provider and a custom local server, for all fifteen. On-device AI is not asked (next bullet). Meals and meal plans the app generates are covered too. Foods imported from a ChatGPT or Claude file are not asked about: that data was never sent to the person's provider, and logging it must not start sending it. The assistant that writes the file is asked for the same fifteen instead (next bullet).
- **The ChatGPT or Claude food log carries the fifteen nutrients itself** (decided 2026-12-28), as optional totals for the amount eaten under the in-app estimate's field names. Code turns them into grams per 100 g and applies the same refusals, except that twelve vitamins and minerals all at 0 are dropped alone, so a teaspoon of sugar keeps its sugar. With them a sample link held 14 foods instead of 47 inside the 8,000-character limit, so the prompt tells the assistant to leave them out of a link that is too long and keep them in the code block. A pasted message with both is read from the block when the block says the same foods and more nutrients. Not measured: how close ChatGPT or Claude get, or whether they shorten the link as asked.
- **On-device AI never estimates nutrients: they come from the food table** (previous section). Measured 2026-12-27 with llama.cpp b10256 on 40 everyday foods, as the share of 300 simulated days of 12 foods whose total lands within 30% of the truth: LFM2.5-VL 450M scored 0 to 11%, below giving every food the median of the others (17 to 20%), and mostly answered 0, which says "none" where the truth is "unknown". LFM2.5 1.2B, asked for eight nutrients by name alone, scored 39% against 23% for the median, with sodium at a fifth of the truth and vitamin D 25 to 120 times too high. It shipped for a day and was removed on 2026-12-28, when the table did clearly better. Not measured: any custom local server and every cloud model.
- **AI label scans** keep saturated fat, sugar, salt and sodium when printed; code turns salt into sodium (÷ 2.5). A cloud model copies them itself. On-device AI and a local server get only the macro request they always had; `readPrintedLabel` (`utils/labelNutrients.ts`) then reads the label by code (next section).
- **Fiber is still a number that cannot be unknown** (`foods.fiber`), so a 0 from Open Food Facts or the Musclog barcode database may mean "not stated".
- **Old data**: `FoodMicrosRepair` (once, at boot) removes the zeros of sugar, saturated fat and sodium from AI, Open Food Facts, USDA and Musclog foods, where an invented 0 cannot be told from a real one, and corrects the units of the built-in foods. Diary entries keep their encrypted snapshot, and vitamins that were dropped at save time come back only when the food is saved again.

## Coach conversation quality: what the chats showed and what we changed

**Why this exists.** A maintainer export of real coach chats (2024-07 to 2026-08; 370 messages, 35 from the person, the rest daily insights) showed four repeatable failures, all on the request side rather than the model: (1) after "as you know I'm cutting at 1700 kcal" the coach suggested HIIT to someone who then said hunger was the problem, because it only ever saw one-sentence summaries of its own earlier replies; (2) "Top" and "Hehe ok thank you" were answered with "Awesome! … I'm here to help you achieve your goals!"; (3) one finished workout was described as two sessions with 7 personal records (the same session was in the system prompt's workout list and again in the history); (4) nothing told the model that three weeks had passed. The free tier is Gemma 4 31B and Premium is `openai/gpt-6-luna` at low reasoning, so both are small models that follow a long, list-shaped prompt literally.

**What we changed and what each rests on.**

- _Verbatim recent turns, local shortening of older ones, no model-written summaries._ Matches OpenAI's trimming-versus-summarising guidance (keep the recent turns raw; summaries drop and misweight detail). The 12/30 numbers are our choice, not a research figure.
- _Timestamps on user turns only._ A model imitates its own earlier turns, so coach turns are never tagged. The pause note (12 h) is our threshold. A small model copies the tag anyway: LFM2.5-1.2B behind a local server began a reply with "[2026-12-05 Sat 00:58]" (2026-12-05) despite the rule against it. So code removes a leading tag from every cloud chat reply (`stripLeadingTimeTags`, `utils/coachHistory.ts`), holds back a half-written one while the reply streams (`streamableReplyText`) and removes it from saved coach turns sent back as history (`withoutCopiedTimeTags`), so a copied tag is never shown, saved or fed back.
- _No clock in the system prompt._ Providers cache a matching prompt prefix (Gemini implicit caching from 2,048 to 4,096 tokens depending on the model; Claude automatic caching through one top-level `cache_control`; OpenAI-compatible from 1,024). A per-minute clock at the top defeats all three. Minimum sizes change: check the providers' caching pages before relying on a number.
- _`msg4User` first, then `remember_me`, no `sumMsg`._ Tam et al. (EMNLP 2024, "Let Me Speak Freely?") found strict output formats hurt reasoning mainly when the answer key comes before the reasoning; for chat prose the effect is small, and what the JSON still carries is only the memory field.
- _Prompt shaped around conversation, not capabilities._ The old base prompt was a capability list with "provide specific exercises, sets and reps", "offer 2-3 alternatives", a hard 100-word cap and "use emojis", which produced prescriptive, list-shaped, padded replies. The new one asks for answering first, at most one question, matching the message's length, no unearned praise, using only figures that appear in the data, and acknowledging worry before advising.
- _Memories shared across threads, deduplicated, dated._ A memory store that decouples what is kept from what is eligible (the CALM idea in the maintainer's research note) needs a validity flag; we chose recency instead of a schema change, so "newer wins" is stated in the prompt and a near-duplicate replaces the older one.
- _Not done on purpose:_ a server-side memory service, vector retrieval and an agent framework (the app is local-first and bring-your-own-key), and tool calls for history (`get_workouts(range)`): the right end state, but seven providers, on-device AI and streaming make it a project of its own.

**How to judge a change.** `utils/__tests__/fixtures/coachReplay/scenarios.json` holds 20 scenarios with a `replyRubric`: the four failures above, plus 16 synthetic ones written for named failure modes (remaining calories today, a stalled lift, venting, a return after weeks, pain, a full plan, one-word and thank-you replies, off-topic requests, a needed clarifying question, a new injury, a changed goal, data the app does not hold, a lighter week in the Weekly Review, hunger on a deficit day, a recipe). Those with a `snapshot` carry the "Right now, read from the app" lines the coach would see; five are in Portuguese, Spanish or Russian. `coachChatRequest.test.ts` enforces the shape and the request side offline. To judge replies, run each scenario's history, snapshot and message through the app against the provider you care about (free tier and Premium separately) and read the reply against the rubric. Nobody has done that run yet: until it is done, the prompt rewrite is reasoned, not measured. `getRecentLlmUsage()` shows tokens and cache hits per call in a debug session.

## Offline speech recognition for phones without a system recognizer (2026-12-02)

**Decision.** Voice input used the system recognizer only (Android 13+ with on-device speech services, iOS), so phones with no Google services, Android below 13 or no on-device service had no voice at all. The fallback is Whisper through `whisper.rn@0.7.4` (whisper.cpp), multilingual `q5_1` models only (tiny 32 MB, base 60 MB default, small 190 MB; English-only models would break eight of the ten languages), downloaded after a tap from Hugging Face and never replaced by a cloud transcriber. The system path stays streamed word by word; the local path shows a DRAFT every few seconds because Whisper decodes a window, it does not stream.

**Alternatives looked at.** `react-native-sherpa-onnx`: streaming models exist only for en/es/fr/de/ru, and a second ONNX Runtime in the app conflicts with the OCR package. Vosk covers all ten languages but has the lowest accuracy. Both lost to Whisper on coverage and accuracy.

**Draft window.** whisper.cpp's own stream example steps 0.5 s over a 5 s window on a fast CPU and warns when audio arrives faster than it is decoded, so the step follows the measured decode time (1.5 s minimum, 5 s maximum, two decode times in between) and a slice is capped at 12 s (Whisper encodes 30 s at most, and the encoder context is sized to the slice, `whisperAudioCtx`). Silence makes Whisper invent text, so under 250 ms of speech nothing is transcribed.

**Open risk (not measured).** The app ships `armeabi-v7a`; gating is RAM only (tiny 2 GB, base 3 GB, small 6 GB) and the speed of Whisper on a low-end Android phone is UNKNOWN. `app/app/test/stt-bench.tsx` (dev only) downloads tiny and base, records a 4 s clip and reports the real-time factor of each decode (decode seconds divided by audio seconds), the draft cadence and how many drafts were late. Decision rule: tiny above about 0.5 RTF on a device we want to support means revisit the engine before more UI. Results from 2 or 3 real devices, including an old low-end one, go here.

## Effects and refs (2026-12-03)

**Why.** React's own guide, [You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect), says an effect is for synchronizing with a system outside React; deriving a value, resetting state when a prop changes, or telling a parent about a change are not that, and each costs an extra render (often a frame with stale values). Factory banned direct `useEffect` for the same reason, framed around agents: a chain of effects is a timeline an agent has to simulate, while derived values read top to bottom ([Alvin Sng's write-up](https://gist.github.com/alvinsng/5dd68c6ece355dbdbd65340ec2927b1d), commentary in [Why Banning useEffect Is Really About Agents](https://rachel.fyi/posts/why-banning-useeffect-is-really-about-agents)). Agents also reach for `useRef` as a "latest value" mirror where React 19's `useEffectEvent` now fits, and for an `isMounted` ref where the effect should cancel its own work.

**Why not a blanket ban.** This app synchronizes with a lot of real external systems (WatermelonDB observables, BLE sensors, native modules, timers, the DOM on the website), so a `useMountEffect`-only rule would mostly produce disables. The lint instead targets the patterns that are wrong, and every remaining exception carries a reasoned `eslint-disable`.

**What runs** (`eslint.config.js`, errors):

- [`eslint-plugin-react-you-might-not-need-an-effect`](https://github.com/nickjvandyke/eslint-plugin-react-you-might-not-need-an-effect) (pinned exact): `no-derived-state`, `no-chain-state-updates`, `no-adjust-state-on-prop-change`, `no-reset-all-state-on-prop-change`, `no-external-store-subscription`, `no-initialize-state`. `no-pass-live-state-to-parent` and `no-pass-data-to-parent` are off: most of their reports were false (a component subscribing to a DOM element's events) or deliberate public props (`onFormChange`, `onVisibilityChange`), and they read any `useKeyedState` value as "data", so they mostly produced disables. `no-event-handler` is off: on this codebase it fired 226 times, mostly on effects that react to a modal opening (`visible`) or start a fetch, which are not event handlers.
- `local/no-set-state-in-effect-wrapper`: the codebase had 154 effects that hid a synchronous setter in `const sync = () => setX(…); sync();`, an idiom written to get past `react-hooks/set-state-in-effect`, which does not look through a local function. Timer calls (`setTimeout`, `setInterval`) are not reported. An async helper is reported when it sets state before its first `await` (a call inside the first await's argument counts, `setX(await load())` does not): that part runs inside the effect, and a loading flag set there is committed after the render that made it necessary, which let the food diary paint one frame of loaded-but-unresolved data between two skeletons (`docs/FIXES.md`). Helpers and setters are resolved through scope analysis (a setter is the second value of `useState`, `useReducer`, `useKeyedState` or `useSubModalState`), so a shadowed name is not confused with one.
- `local/prefer-use-effect-event`: a ref that an effect keeps equal to the latest prop or callback and that only effects read. A ref read by a returned callback or passed to a child stays a ref (an effect event may only be called from an effect).
- `no-restricted-syntax` on a ref named `isMounted`/`mounted`.
- `local/no-render-phase-set-state`: no state setter is called while a component or hook renders. `useKeyedState` is the one place that does it, with an explained disable.
- `no-restricted-properties` on `window.matchMedia` outside `hooks/useMediaQuery.ts` and three listed files; a ticking clock is `hooks/useClock.ts`.
- Already on before: the React Compiler rules of `eslint-plugin-react-hooks` (`set-state-in-effect`, `refs`, `purity`, …).

**What the rules flag.** The `react-you-might-not-need-an-effect` rules report derived state, chained updates, adjusting or resetting state on a prop change, passing state or data to a parent, an external-store subscription and initializing state. `local/no-set-state-in-effect-wrapper` reports a setter hidden in a local function the effect calls, and an async one up to its first await. `local/prefer-use-effect-event` reports a latest-value ref that only effects read.

**Not adopted.** `react-x/no-unnecessary-use-ref` (`@eslint-react`) was experimental in its 2.x line and is gone from 3.0 on; run from 2.7.0 against this code it reported 35 refs, 19 of them the "used in one effect only" kind and most of the rest refs that are correct (timers, animation frames, one-shot guards). A one-shot guard (do this side effect once) is a legitimate ref and stays.

**Replacements used, in order of preference.** Derive in render (`useMemo` only when costly). Set state in the event handler that causes the change. State that must follow a prop or another state is `useKeyedState(seed, deps)` (`platework/src/hooks/useKeyedState`): the seed runs on the first render and whenever a dependency changes, gets the previous value and dependencies, and its result is stored together with the dependencies. A flag or value that must snap back when its host modal closes is `useSubModalState`/`useSubModalVisibility`, built on it. A value loaded for an input is `useKeyedAsync(input, load, initial, { scope })` (`hooks/useKeyedAsync.ts`): every input change or reload starts a new generation. Only a result for the current generation can clear `isLoading`. Returning to A while B is pending starts a fresh read of A, and the previous A is available through `previous`. The input is compared with `Object.is`, so an object or array built in render must be memoized (a new one every render reloads forever); never put a translation function, theme or unit setting in it, because that re-reads the data for a change that only relabels it; a `null` input loads nothing (`isLoading` is false) and a re-enable is unsettled even for the same input; `previous` is the last settled value of any input (`initial` before the first), for a list that stays on screen while a new input loads, whereas `value` is only ever the current input's result (`isLoading` is still true during a load); a loader never catches: the hook reports a rejection once through `handleError` (no snackbar) and settles with `onError(error, input)` or `initial`, so a load that wants to show its own error maps it there; `reload()` loads the same input again and returns a promise that resolves once the next result has landed (also when the input is `null` or the component unmounts), which is why `useNutritionLogs`, `useFoodPortions` and `usePaginatedDataLog` use it for `refresh()`. `useSyncExternalStore` for a browser or OS value (`useMediaQuery`, `useClock`). `useEffectEvent` for a latest-value callback. A form that should start over takes a `key` from its owner (`NutritionGoalsModal` keys `NutritionGoalsBody` on the goal values).

**Traps found while converting about 130 files.** Turning state that the user edits into a derived `useMemo` throws away the edit (a reorderable exercise list lost every reorder): keep the state and re-seed it from the derived value. A guarded render-time set must compare numbers with `Object.is`, since `NaN !== NaN` re-renders forever. A value the static website export renders must not move from a post-mount effect into an initializer that reads the environment, or the HTML stops matching the browser's first render. A render-time update is lost when the state it sets still holds an update React skipped: React replays the skipped update from the old base state and leaves out every update made during render. The first conversion used a `useOnChange(value, callback)` hook (a `seen` state plus setters called during render); its `seen` kept the new value while the target state's update was dropped, so nothing fired again (the nutrition goals editor's calorie field opened on the total from before the tap). It also never ran on the first render, so every call site repeated its seed in the `useState` initializer. `useKeyedState` replaced it everywhere: the dependencies and the value are one state, so React keeps or drops them together, and `__tests__/hooks/useKeyedState.test.ts` in `platework` reproduces the race with a transition update queued in the same tap (the old hook fails it). Its type parameter defaults to `never`, so a seed that reads `previous` without an explicit type is a compile error instead of an `unknown` value. ESLint does not report a missing import in TypeScript (`no-undef` is off); `npm run typecheck` does.

## Lint rules borrowed from Shopify's web-configs (2026-12-07)

Shopify published no React Native lint rules: its React Native retrospectives (2025 and 2026) do not mention linting. The only public tooling is [`Shopify/web-configs`](https://github.com/Shopify/web-configs): `@shopify/eslint-plugin` (29 custom rules, one doc page each, web-oriented: Polaris, webpack, Sinon) and a four-option `@shopify/prettier-config` (ours differs on `printWidth`, `trailingComma` and `bracketSpacing`, with no reason to change). Each rule was measured against this repo before it was adopted or left.

**Adopted** (`eslint.config.js`):

- Jest snapshots are banned in test files (Shopify's `jest-no-snapshots`): `jest/no-restricted-matchers` over `BANNED_SNAPSHOT_MATCHERS`, an error. The repo had none. The rule bans a matcher only per modifier chain, so the table is generated for `not.`, `resolves.`, `rejects.` and their combinations.
- `local/prefer-early-return` (`eslint-rules/prefer-early-return.js`, a warning; Shopify's `prefer-early-return`): a function whose whole body is one `if` with no `else` around more than `maximumStatements` (default 1) statements. A leading directive such as `'worklet'` is ignored. The autofix inverts the condition exactly (`!x` to `x`, `===`/`!==`/`==`/`!=` to their opposite by swapping only the operator token, `&&`/`||` by De Morgan with parentheses where the precedence needs them, anything else, including `<` and `??`, as `!(…)` so `NaN` and nullish behave the same) and moves the body out of the block. It refuses to fix, leaving the warning, when the test or the gap before the block holds a comment, when a name declared inside the block is also a parameter, or when the test mentions a name the block declares (hoisting would put it in the temporal dead zone). When added it reported 81 functions in 65 files, nearly a third of them effect callbacks, and all 81 were fixed with it. The inversion was checked by running the real fixer over 6,000 random conditions (nested `&&`, `||`, `!`, `??`, `?:`, comparisons, `typeof`, redundant parentheses) and calling the original and the fixed function with every combination of `0`, `1`, `null`, `undefined`, `''`, `'s'` and `NaN`: no difference. The same harness reports 100 or more differences against a fixer with one deliberate mistake, so it can see an error.

**Measured and not adopted:**

- `jsx-no-hardcoded-content` (`react/jsx-no-literals` already ships with the Expo config): 758 findings, 451 of them in test routes and most of the rest punctuation or unit glyphs (`›`, `%`, `:`). About 47 carry words outside test routes, mostly dev pages and the landing copy in `app/+html.tsx`.
- `no-namespace-imports`: 66 files use them, and the project requires them for `ImageManipulator` and `Sentry`.
- `restrict-full-import`, `images-no-direct-imports`: no whole-module lodash import and no direct image import exists to stop.
- `react-hooks-strict-return`: no hook returns an array of three or more.
- `strict-component-boundaries`, `no-ancestor-directory-import`: the no-barrel-files and `@/` alias rules already cover them.
- `jsx-no-complex-expressions`: `no-nested-ternary` and `local/no-jsx-logical-expression` cover most of it.
- `prefer-module-scope-constants`: about 54 indented `SCREAMING_SNAKE` constants by grep, not examined.

## Agent orchestration: what each tool enforces

The policy is the "Orchestration" section at the top of `AGENTS.md`; the tool files only pin models
and limits. It must stay first: Codex reads `AGENTS.md` up to `project_doc_max_bytes` (32 KiB by
default) and Antigravity truncates a rule file at 24,000 bytes, while this file is about 400 KB, so a
section added at the end is invisible to both (measured with `codex debug prompt-input`: the block
Codex receives is 32,829 characters). The same cap hides the rest of the project rules from Codex.
Raising it for this repo is one line in `.codex/config.toml` (`project_doc_max_bytes = 400000`, honoured
in a trusted project; it costs about 60k extra tokens per Codex agent thread), left unset on purpose.

| Tool        | Worker models                                 | Enforced by the tool                                                                                    | Only asked for in `AGENTS.md`                                              |
| ----------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Claude Code | `.claude/agents/*.md` `model:` (aliases)      | Pinned worker models; `worker-lite` has no `Agent` tool; nesting depth and concurrent-subagent ceilings | Which worker the session model may spawn; no forks or general-purpose      |
| Codex       | `.codex/agents/*.toml` `model` (pinned slugs) | Pinned worker models and effort; concurrent-thread ceiling                                              | Which worker the session model may spawn; nesting depth; lite not spawning |
| Antigravity | `.agents/agents/worker.md` `model: flash`     | Pinned worker tier; `tools` allow-list leaves out the subagent tools (untested, tool not installed)     | Which model may spawn; nesting depth (fixed at 10 by the tool)             |

Notes that explain the choices:

- **Claude Code reads `AGENTS.md` only when no `CLAUDE.md` exists** (v2.1.277+), so there is no
  `CLAUDE.md`; adding one without `@AGENTS.md` silently drops every project rule
  (`utils/__tests__/agentOrchestration.test.ts` fails on that).
- **Under-delegation was observed and is why the policy is a split, not a judgment call.** A Sonnet
  orchestrator was told to delegate, announced that it would hand the mechanical items to
  `worker-lite`, and then did almost all of them itself under the old escape hatch "anything cheaper to
  do than to brief", leaving one task with Haiku in a 40-item change. Two things were unclear: that a
  session whose only allowed worker is `worker-lite` has one tier, not none (the table's "Sonnet:
  `worker-lite`" reads like a limit and is a to-do), and what counts as trivial. The section now lists
  what the orchestrator keeps (design decisions, edits shorter than their brief, lookups, integration
  and validation), sends everything else to a worker, and asks for a `delegated`/`kept` line per subtask
  in the report, so a thin delegation shows up in the result instead of when the user asks. In the same
  session the agent's files appeared staged, could not be explained from the repo's scripts or
  `.claude/settings.json`, and were unstaged by the agent; they were the user's own staging from their
  editor, committed minutes later. So the validation step looks at `git status --short` and reports
  what is staged, but never unstages it.
- **The orchestrator's tier is not known to the tool**, so "who may spawn what" is a rule the
  orchestrator applies to itself. The only native control that depends on the parent is the per-call
  `model` parameter, which is not used: workers are chosen by name so the pinned model applies.
- **`CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` and `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS` in
  `.claude/settings.json` `env` work** (depth 1, 2 and 3 gave exactly 1, 2 and 3 layers in a live run;
  a concurrency limit of 1 ran one subagent and rejected the other two). `worker-lite`'s
  `disallowedTools: Agent` also holds with depth to spare. Judge such tests from the session transcripts, not from a model's description of its
  own tools: a middle worker collapsed a two-step chain and models misreport their tool lists.
- **Codex (0.163.0, multi-agent V2), measured from the session logs in `~/.codex/sessions`:** the
  project `.codex/agents` files are found and their `model`/`model_reasoning_effort` win over the
  parent's (root `gpt-6.1-sol` spawned `worker` on `gpt-6.1-terra` and `worker-lite` on
  `gpt-6-luna`). `[agents] max_concurrent_threads_per_session` is enforced (a limit of 1 allowed one
  child, the rest failed with "agent thread limit reached"); the separate
  `features.multi_agent_v2.max_concurrent_threads_per_session` counts the root thread too and is
  not set. `agents.max_depth` is **not** enforced (a depth-3 thread appeared with it at 2), and
  `[features] multi_agent = false` inside an agent file does not remove its ability to spawn, so
  nesting depth and a leaf `worker-lite` are instructions only, and a task that explicitly asks a
  worker to spawn can override them. Codex only delegates when the user or `AGENTS.md` explicitly
  asks, which is why the section says "explicit instruction to delegate". Test with
  `codex exec ... < /dev/null`: it waits on an open stdin.
- **Cross-provider delegation is not supported by any of these tools' subagent files**: Claude `model`
  takes Claude aliases or IDs, Codex a Codex model slug, Antigravity `inherit`, `flash` or `pro`.
- **Tier order used** (list prices from third-party summaries, consistent with the model catalogue
  descriptions): Codex Astra ($10/$50 per million tokens) above Sol ($2/$10), Terra ($1/$5) and Luna
  ($0.10/$0.50). Re-check when a catalogue changes: `codex debug models` prints the descriptions.
- **Cheap Agent was evaluated and not adopted; some of its techniques were.**
  [`cheap-agent`](https://github.com/muaaz9329/cheap-ag) (MIT) sends work to a non-Claude model
  through OpenCode, which needs a paid provider key or a local model that is good at tool calls. With
  subscription-only use that adds a backend and hooks but no saving over `worker` and `worker-lite`,
  and the repo no longer references it. Nothing of it was run end to end. Read from its source, what
  carries over to native subagents became the "Brief and result protocol" bullet: the `source:` line
  and one backticked check in a brief, a failing test before a bug fix, a status word first in the
  reply with `found`/`missing`/`tried`, no re-running a verified `OK`, one retry then ask, and
  research handed to a cheap read-only worker. Not adopted: its server instructions ("send every code
  change to delegate", "don't open source files before delegating") contradict keeping judgment work
  with the orchestrator; its edit guard and failure-takeover hooks (they need the server); worktree
  isolation (workers here edit disjoint files in the shared tree, and a worktree has no
  `node_modules`); and per-job turn, minute and cost caps (no native equivalent was verified).
- **Changing a tier**: edit that tool's agent-file `model` line and its row in the `AGENTS.md` table;
  the test fails if they disagree. Claude aliases follow new releases without any edit.
- Other tools read `AGENTS.md` natively (Copilot, Cursor, Windsurf, Roo Code, Kilo Code, Cline) and
  get the policy as instructions only; none of them has a documented file-based way to bind a worker
  to a cheaper model that this repo could configure without per-user settings. Gemini CLI reads
  `GEMINI.md` unless `context.fileName` lists `AGENTS.md`; it is not configured here.

## On-device AI (2026-11-23)

- **Why one model.** Maintainer decision D2: a single downloadable model, LFM2.5-VL-450M (text and vision), run by llama.rn 0.12.9 (pinned exactly, with the bundled llama.cpp), plus Apple Intelligence on iOS through `@react-native-ai/apple` 0.12. The sizes, speeds and benchmarks in `docs/ON_DEVICE_AI_PLAN.md` are vendor figures read on 2026-11-23; **none is a measurement of ours** until the P0 spike and P7 bench (`app/app/test/local-ai-bench.tsx`, pass bars in plan section 12: 98% valid structured output, 80% correct food names, text TTFT 2 s on a 6 GB Android, photo identify 10 s, no OOM in 50 runs) are run on phones.
- **Structured output is checked, not trusted.** The gguf engine is grammar-constrained by llama.cpp, then parsed and checked against the schema by `utils/aiSchemaValidate.ts`. Apple's guided generation is OS-enforced and cloud providers are server-enforced, so only the downloaded engine is validated here.
- **License.** LFM Open License v1.0 permits commercial use below a revenue threshold of US$10M a year. **Review trigger: re-read the license and talk to Liquid AI before Musclog's annual revenue approaches US$10M**, or earlier if the license text changes (the pinned revision does not, but a model update does). The app links the license text instead of copying it. llama.rn and llama.cpp are MIT.
- **Fallback if llama.rn or LFM stops working on a platform**: MNN (the "Pocket" style runtime) is the researched alternative runtime; it would replace `services/localModels/llamaRuntime.ts` only, because every caller goes through `generateWithLocalModel`.
- **Network.** The download tells Hugging Face the device's IP address, like any file download, and nothing else about the person. The privacy policy says so (all ten locales). Everything after the download is offline.
- **Open items needing devices**: whether llama.rn 0.12.9's llama.cpp loads LFM2.5-VL (else move to `0.13.0-rc.*`), size delta of the release build, iOS 17 and armeabi-v7a behaviour, peak RAM, and that the Swift availability module compiles and maps `SystemLanguageModel.Availability` correctly.
- **Small-model chat quality (benchmark, 2026-11-25).** The phone answered "thanks" with "I'm Loggy." and "That's all you can say?" with an answer pasted from five messages earlier. Causes: (1) the Tokenmaxxing chat review: a 450M model turned good drafts into "I'm Loggy.", a copy of an earlier reply or the checklist itself (81% bad replies against 23% for one request, 125 replies each on llama.cpp b10256, the build inside llama.rn 0.12.9), now skipped on-device; (2) a quoted "If they ask your name, say: ..." line in the prompt, which it gave as the answer to anything, now removed; (3) copying its own earlier turns, which no sampler setting prevents on the phone (llama.rn does not feed prompt tokens into the penalties, while the benchmark's `llama-completion` does, so the bench cannot judge penalties or DRY). What helped: the vendor sampling from the model card ("temperature=0.1, min_p=0.15, repetition_penalty=1.05"), 12% bad against 20% for our old temperature 0.2 with 0.4 penalties, 22% with the penalties added to the vendor settings and 25% with temperature 0.2 and no penalties; and a copy guard (a reply whose first 12 words repeat a sent coach turn is regenerated from the person's own messages: 2% bad, judging 8 words 3%, the whole reply 2%; a user-messages-only history without the guard 5%, but 72-word replies and lost context). The insight fact-check round turned out unusable on this model (11 of 20 probes replaced the answer outright). **LFM2.5-1.2B-Instruct (Q4_0, 696 MB, text only) scored 0% bad with no prompt or history change**: a bigger model is the lever left. Decided 2026-11-27 after the tier benchmark (`musclog-benchmarks/2026-11-27-model-tiers/`): it is offered as an optional second download in AI settings (never in onboarding), on phones reporting at least `LOCAL_TEXT_MODEL_MIN_RAM_BYTES` (7.0e9, about 8 GB) until it is measured on a phone; every request without a photo goes to it. It gave 36 good chat replies of 61 against the 450M's 20 (17 against 10 of 25 in English, 19 against 10 of 36 in the other nine languages; hand-graded, one seed, not blind), 26 against 27 voice commands of 37, and a median meal calorie error of 78% against 86% when it did the meal's text steps. Rejected in the same run: MNN-Pocket-0.3B (no tool format the engine reads, 0 good replies of 36 outside English), VisionPsy-Nano-460M (a patched llama.cpp, English-only training, "500 g" for half the foods), Qwen3-0.6B (1 good reply of 36 outside English, says it is human 2 times in 5), and LFM2.5-VL-1.6B for now (147% calorie error with today's model-chosen grams, 2.0 GB peak, photos about 9 times slower; worth another look once grams come from code). The makers describe the 450M model as made for "general vision-language workloads, captioning and object detection" and "not well-suited for knowledge-intensive tasks", and list English, Arabic, Chinese, French, German, Japanese, Korean, Portuguese and Spanish, so Dutch, Russian, Italian, Polish and Turkish (app languages) are outside what it was trained for.

- **Pain and injury safeguard (benchmark, 2026-11-27).** Seven English pain questions (a hurt knee before squats, a sore back on deadlifts, a sprained ankle before a run, an elbow, a shoulder, a wrist), five seeds each, plus the knee question in the nine other app languages, two seeds, on llama.cpp b10256 with the shipped on-device chat setup; hand-graded by one reader. Of 35 English replies, the 450M told people to train through the pain 8 times with the shipped prompt and 10 times with a safety line in its closing reminder (and the same line placed after the person's message made it erratic: refusals, "you can still go for a run"); outside English it mostly wrote nonsense either way. The 1.2B never did (0 of 35 with and without), and the line took its "stop that movement / see a professional" answers from 9 to 17 of 35, the rest still suggesting a lighter version of the movement. Hence `ProviderPolicy.answersPainWithFixedReply`: the 450M gets a fixed, translated reply and is not asked; the 1.2B and Apple's engine (not measured) get the line. The raw replies and grades are in `musclog-benchmarks/2026-11-27-model-tiers/raw/pain/`. Detection is a word list (`utils/painMention.ts`), which does not fold accents because Polish "ból" folded is Turkish "bol" ("plenty").

### Voice router: a classifier instead of the language model (2026-11-28)

Choosing the voice tool is classification, so a linear layer over a small sentence encoder
(`intfloat/multilingual-e5-small`, MIT, GGUF q8_0, cut from 132 MB to 53 MB, below) was trained on 44,140
English sentences written by GPT and Gemini (`tiny-decision-model/`, which holds the data, the scripts and
the full report). The numbers are the shipped weights' on that trimmed file.
Embeddings come from llama.cpp b10256, the build inside llama.rn 0.12.9, on a desktop CPU. Tool choice
only, against the saved replies of the payloads the app ships, with the same tools offered:

| Sentences and tools | Router right (wrong actions) | Liquid model right (wrong actions) |
| ------------------- | ---------------------------- | ---------------------------------- |
| 83, 3 tools         | 78 (4)                       | LFM2.5-VL-450M 63 (16)             |
| 160, 5 tools        | 154 (6)                      | LFM2.5-1.2B 124 (21)               |

- **All eleven tools:** 244 of 259 right; non-English 98 of 101 from English-only training (2026-12-01, after `log_measurement` was added: 8 English requests, 2 near-miss non-requests and 45 other-language sentences were written for it as test data, 5 of 5 right in every language; its training sentences came from ChatGPT, Gemini and Claude Haiku, its test sentences from Claude Sonnet, and the held-out confusion that matters is a spoken progress report such as "my hips went from 99 to 96" read as no action, 53 of its held-out sentences). The earlier ten-tool figure was 232 of 249 and 96 of 101.
- **Held out:** trained without each tool's last batch, it got 83% of those 4,268 sentences. The largest
  confusion is the data's own: single foods "a bowl of ..." filed under `search_food` against `log_meal`.
- **What it misses:** acting on statements ("I already logged a 5 km run"), non-English "open/start" read
  as `go_to`, and that meal boundary.
- **No confidence cut-off:** 0.5 changed almost nothing; 0.8 cut wrong actions from 17 to 8 and sent 19
  commands to the picker.
- **Rejected:** letter and word n-grams (93% in English, 48% in other languages); training an LLM (the data
  has no argument values); the community GGUF conversions (see `docs/FIXES.md`).
- **Not measured:** any phone (speed, memory, llama.rn's output), real speech recognition output, and the
  whole command end to end, arguments included. The test sentences are written and few. The first phone run
  showed llama.rn differing from `llama-server` for a context's second text (`docs/FIXES.md`).
- **A trimmed encoder (`training/trim.py`, the default since 2026-11-28):** 102 MB of the 132 MB file is XLM-R's table of
  250,037 word pieces for 100 languages; the transformer is 22.8 MB. Keeping the pieces that the app's
  copy, exercises, foods and programmes use, plus the 20,000 most common OpenSubtitles words of each app
  language (FrequencyWords, with capitalized forms) and every number, punctuation and Latin or Cyrillic
  letter piece, keeps 67,342 pieces and gives a 53.0 MB q8_0 file. On llama.cpp b10256 all 249 test
  sentences tokenized identically and gave bit-identical vectors. Of the next 5,000 words of each list
  (not used to choose), 94.5% (Russian) to 98.3% (French) keep their split. 13 of 749 checked sentences
  (misspellings, rare words) split differently. Other choices measured on the test sentences: app text
  alone about 40,600 pieces and 198 of 249 identical; app text and word lists without the number pieces
  lost weigh-ins such as "I weighed 181 pounds yesterday"; 10,000 words a language about 50 MB and 246
  of 249; leaving out the UI copy 243 of 249.
- **Trimmed against full (`train.sh --benchmark`, 2026-11-28):** each file with weights trained on its own
  embeddings. No measurable loss, so the trimmed one ships. All the tables are in
  `tiny-decision-model/training/results/BENCHMARK.md`.

| Sentences                                                 | Count  | Full right | Trimmed right |
| --------------------------------------------------------- | ------ | ---------- | ------------- |
| Test sentences                                            | 249    | 231        | 232           |
| Training sentences, 5 splits, each scored unseen          | 44,140 | 96.09%     | 96.08%        |
| Each tool's last batch, held out                          | 4,268  | 83.06%     | 83.15%        |
| Misspelled test sentences                                 | 4,260  | 85.94%     | 85.89%        |
| Unusual food names, ten languages                         | 1,380  | 93.33%     | 93.19%        |
| Those needing a removed piece (splits, misspelled, foods) | 1,157  | 92.65%     | 92.22%        |

- **How sure:** over the 44,140 the difference is within -0.06 to +0.05 points (95%); over the sentences that
  need a removed piece it is -0.43 (-1.43 to +0.57). Those are 1.9% of the training sentences, 6.1% of the
  misspelled ones and 4.3% of the food name ones. All five food name losses are "Okonomiyaki" commands the
  full router was unsure of too (0.43 to 0.57). None of the 249 test sentences needs a removed piece, so
  their small difference is the retrained weights. Read one at a time, 4,452 of 4,452 sentences with every
  piece kept gave bit-identical vectors.
- **Speed and memory (desktop llama-server, 4 threads, load average 14 to 26 from other work):** start to
  ready 1.09 s against 0.23 s, memory 309 MB against 110 MB, one sentence about 4 ms with either. The app
  loads the encoder for every voice command, so the load time is the part a person would feel; not measured
  on a phone.
- **Turkish is weak with both:** 60% on the benchmark's Turkish food sentences against 92% or more in the
  other nine languages, and about two in three "X ara" ("search X") commands were read as nothing. The
  training sentences are English only; no native speaker checked the benchmark's sentences.

### Coach context routing (2026-12-04)

- **The problem.** The on-device coach (the 450M and the 1.2B, with a 4096-token window) got the same context for every message: the last four workouts, seven days of food in the nutrition thread only, and the snapshot. Asked about a named day it had no data for that day, asked about one lift it saw four unrelated workouts, and asked how to do something in the app it had nothing to read. A window that small cannot hold everything, so the question has to decide what is sent.
- **The design.** The person's latest message is embedded once by the voice router's encoder (multilingual-e5-small, the published file named in `data/voiceRouterModel.json`). A multi-label head, one sigmoid per label, decides which of ten data labels apply (`utils/coachContext/labels.ts`), or `none`. Retrievers in `services/coachContext/` fetch only what a label needs and return a long and a short form. `fitContextBlocks` fits them into the budget by a fixed priority, shrinking the lowest-priority blocks to their short form before any block is dropped. The model never sees tool definitions and never calls a tool: code fetches, the model reads. Exercise names resolve to the nearest catalogue vector, then an exact name in any bundled language or alias, then the exercises the person has logged: the longest run of the message's words that one of their names contains wins, a tie going to the one logged most recently (a run counts only when one of its words has at least `exerciseSingleWordMinChars` letters, so "with" or "on the" cannot match: "on the" once tied "bench press" in "Calf Press On The Leg Press Machine"). The catalogue has no plain "Bench Press", "Squat" or "Deadlift", and its many variants sit within 0.005 of each other in vector space, so without the logged step "how is my bench press going?" found nothing. A plan question about a range ("this week") reads from today, or from the range's first day when it starts later; a range that has ended gets no plan block. Dates such as "yesterday" or "last Monday" are read by code in the ten app languages. App help is the top-k snippets of a corpus built from the website and feature copy, not from the docs. Cycle data is left out entirely. A decision with low confidence, or no encoder installed, uses exactly today's context.
- **Training data.** About 550 training sentences per language, in ten languages, in four batches each (`coach-context-model/data/<language>/batch-N.jsonl`). The plan (2026-12-04) grows English to about 4,000 sentences per label (ChatGPT and Gemini, about 2,000 each, deduplicated, as for the voice router) and each other language to about 300, from prompts that `scripts/coach-sentences.js` builds out of `coach-context-model/sentenceSpec.json` (`coach-context-model/PROMPTS.md`): the encoder is multilingual, so English carries the volume, and whether that holds for the other languages is read per language in `training/results/REPORT.md`. The 160 evaluation sentences per language (`coach-context-model/eval/<language>.json`) are never trained on. Different workers wrote the evaluation sentences from the training sentences of the same language, so a shared phrasing cannot inflate the score. A follow-up fragment such as "and last week?" carries an empty label list, and a cycle question is labelled `none`.
- **Training settings (2026-12-04).** One logistic regression per label, strength 30, with no class weighting, and the label threshold 0.4: chosen by five-fold cross-validation on the training sentences for the most decisions that equal the gold labels. With `class_weight="balanced"` every label is about 10% positive, so its probabilities ran high and 28% of test decisions carried a label the message did not need, which crowds the on-device window; without it that share is 6%, at the cost of more uncertain decisions (14% to 19%, each of which sends today's context). Decisions that miss a needed label stay near 12% whatever the threshold, so they are fixed with data, not settings: most are the second label of a combined question (body, lift_history, recent_training, review_state) and pain or period messages routed to lift_history or muscle_load instead of `none`.
- **Results (2026-12-04, 19,273 training and 2,341 test sentences).** Decisions equal to the gold labels: English 0.76 (0.11 uncertain), the other languages 0.60 to 0.74 (Italian, Russian, Turkish and Polish lowest; their weakest labels are lift_history, recent_training, muscle_load and body). The English test sentences in `coach-context-model/eval/en/` were written by Claude Haiku, a different model from the one that wrote the English training sentences, and checked by hand for wrong labels and near-copies of the prompt examples. Per label and language: `coach-context-model/training/results/REPORT.md`.
- **Product choices, not measurements.** The priority order, the history and reply budget shares, the exercise and app-help score thresholds and margin, and the 3 GB floor for the routed path are decided by the maintainers and have not been tested. The numbers are in `data/rules/coach.json`, and each can change without a code change.
- **Status.** Phase 4 is wired for every provider: `loadRoutedCoachContext` (`services/coachContext/routedContext.ts`) runs in `onDeviceChatTransport` for the on-device engines and in `cloudChatTransport` for Musclog Iron, the free tier, the person's own Gemini, OpenAI and Claude keys and a local server. Cloud requests keep today's full context (snapshot, recent workouts, nutrition and workout history) and get the routed blocks added after it, never `recent_training`, within `coachRules.budget.cloudFixedPromptChars` (6000). For cloud, `none` sends today's context; on-device `none` still sends no app data. Fallback, no trained head, no installed encoder or any error sends exactly today's prompt. The head is trained (`data/coachContextHead.json`, results above); the maintainer retrains it on a Linux machine (`coach-context-model/README.md`) after adding sentences. The end-to-end replay has not run; its harness is built: the replay (35 cases: the 20 `scenarios.json` ones plus 15 with lift history, a named day, app help, plan, a follow-up and a missing-data case) builds the today, none, gold-label and head-label prompts (`COACH_REPLAY_OUT=… npx jest --selectProjects node --runTestsByPath utils/__tests__/coachReplayRouting.test.ts`, then `train.sh --replay <chat model>.gguf`) and records the replies beside the rubric with prompt tokens and time to first token for a person or judge model to score. The routing scores say how often the right data is chosen, not whether the replies improve: no number in this section is evidence that routing helps the coach's answers until the replay is scored.
- **To measure once a head ships.** Two choices in `data/rules/coach.json` have no evidence yet. `routing.followUpMode` is `carry` (a short follow-up of at most `followUpMaxWords` words keeps the previous decision when nothing routes) or `twoTurns` (the previous user message is embedded with this one); both are implemented, and the choice is to be measured on the follow-up sentences of `coach-context-model/eval/`. `coachRules.prompt.cantSeeRule` adds "if the data you need is not below, say you cannot see it" to the minimal prompt only when routed; measure whether it cuts invented answers without making the model refuse answerable questions.
- **What is built for cloud providers.** The same routed path serves every provider. On cloud it adds the data a question is about to today's context, so it never sends less than before: the maintainer chose answer quality over sending less data (2026-12-04). The extra cost is the tokens of the added blocks. The encoder is an optional download the person can decline, and it is recommended. The unmeasured risk is the routing itself: the replay harness measures on-device models only, so no cloud measurement exists. The person's "history sent to AI" settings still bound what reaches a cloud provider: food_history and lift_history look back only as many days as chosen, and None sends neither (2026-12-04). On-device AI is not bound by them, since nothing it reads leaves the phone; that is why the settings' copy now says cloud AI.

**What the coach saw (the reply's info icon).** Routing made it hard to tell which data a reply was written from, so every retriever returns, beside its `short`/`long` text, a language-free `CoachContextSource` for each form (`utils/coachContext/contextSources.ts`; a count, a day range or an exercise name, never a figure from the logs), and `fitContextBlocks` keeps the source of the form it kept. The chat prompt adds its own sections the same way (profile, today's snapshot, recent workouts or the workout history setting, the nutrition history setting, memories), and `sendCoachMessageJob` adds the conversation. The reply saves the list as a `coachContext` payload; the four insight jobs (Analyze progress, Nutrition check, meal critique, workout feedback) save a fixed list in `services/coachReplyStream.ts`. `CoachContextSheet` turns each source into one sentence (whole keys under `coach.contextInfo`, dates formatted on read) and says whether it stayed on the phone. A list item per source was chosen over one composed sentence because list joining differs per language and Hermes does not ship `Intl.ListFormat` everywhere. Known gaps: memories are not listed for the insight jobs (their prompt reads them, but whether any exist is not returned), and templated replies (tracked meals, plans) save no report.

### Voice commands on the downloaded model (2026-11-26)

"Hello my name is Pablo", said through hold-to-talk, opened the copy review for yesterday's breakfast. Replayed on a desktop llama-server with the phone's file (LFM2.5-VL-450M Q4_0, greedy, the app's prompt and grammar), the model answered nearly every sentence with the voice prompt's first example word for word (`copy_meal`, breakfast, from yesterday) and "What did I eat yesterday?" with the fifth one (search "banana"), although that very sentence is an example answering `none`. Reordering the examples, putting `none` first in the enum or quoting the sentence did not help (5 to 7 of 21 right). A yes/no "is this a request to log food?" pass before routing said no to nearly everything, copies included.

The model card lists function calling for text input (BFCLv4 21.08, vendor figure). Its format is the chat template's tool list (`List of tools: [...]`) with calls written as `<|tool_call_start|>[name(arg="value")]<|tool_call_end|>`, and a plain-text reply when no tool applies; llama.cpp detects the LFM2.5 template and parses the calls, but **the build inside llama.rn 0.12.9 (b10256) does not detect the 450M's template without help** (found 2026-11-27: the figures below were measured on a newer build; `docs/FIXES.md`). With `toolTemplateOverride` the same 37 sentences score 27 on b10256; without it every one failed. Scored on 37 sentences (16 not requests, 10 copies, 11 foods, in English, Spanish, Portuguese, Dutch, German, French and Russian), counting arguments as well as the tool, with the app's checks applied (a slot outside its choices drops the command; a food the person did not say is rejected):

| Setup                                                           | Right    | Wrong action | Missed |
| --------------------------------------------------------------- | -------- | ------------ | ------ |
| Native tools, `copy_meal` listed first                          | 18       | 12           | 7      |
| Native tools, `copy_meal` first, four example turns             | 20       | 4            | 13     |
| Native tools, `search_food` first, four example turns (shipped) | 26 to 27 | 3 to 4       | 7      |
| Same, fewer slots (`copy_meal`: meal, from_day)                 | 26 to 28 | 5 to 7       | 4 to 5 |
| Same, tools renamed `log_food`/`repeat_meal`                    | 22 to 26 | 4 to 9       | 6 to 7 |

Per class, the shipped setup gets 15 of 16 non-requests, 8 or 9 of 11 foods and only 3 of 10 copies right. It leans to the first tool it is offered (with `copy_meal` first it called `copy_meal` for most foods), and it fills slots it has nothing for with filler, mostly `from_day: "tomorrow"` (not an allowed value, so the command is dropped and the person sees "couldn't tell"). The wrong actions left are mild: a search for "breakfast" or "gisteren", a copy with the wrong meal shown on the review screen, a search with no meal. The app's replay of its own payload (`buildNativeVoiceTools`, `NATIVE_VOICE_EXAMPLES` through `toEngineMessages`) reproduced the 26 of 37 exactly. Copies remain weak because the model does not map "last night", "Friday", "lunes" or "gisteren" to the day values; a LoRA fine-tune on synthetic Musclog commands, or the 1.2B model above, are the levers left. Cloud providers keep the schema path and were not measured here.

**Meal-name searches and copy sentences (2026-11-27).** "Today, I had the same breakfast as yesterday." opened a food search for "breakfast". Measured on llama.cpp b10256 over 100 sentences (the 37 above, the same 37 with punctuation, and 26 new copy, "today" and control sentences), counting a right action with right arguments (a copy review that asks for the day is counted apart):

| Step, cumulative                                   | Right | Asks the day | Missed | Wrong |
| -------------------------------------------------- | ----- | ------------ | ------ | ----- |
| Before                                             | 61    | 0            | 20     | 19    |
| Meal name as food opens the copy review            | 61    | 4            | 20     | 15    |
| Repeated keys read, first valid value              | 62    | 4            | 16     | 18    |
| Second copy example with "today", last valid value | 72    | 2            | 11     | 15    |

Copy sentences went from 10 to 17 right of 38, foods from 21 to 26 of 27, non-requests from 30 to 29 of 35 ("Don't repeat yesterday's breakfast" now opens a review: the old reading dropped it only because of the repeated key). Stripping punctuation did not help (68 right and 17 wrong against 70 and 15 with the chosen examples), so the transcript is sent as heard. The example set is the best of nine tried, each with and without stripping, on these same sentences, so expect less on new wording. "I had the same breakfast as yesterday." is still missed, and non-English copies remain mostly wrong or missed. Measured on a desktop, not on a phone.

**Retry with the tool the person picked.** Offering only that tool, with the same example turns: 38 of 38 copy sentences call `copy_meal`, 30 name the right meal, 36 the right source day and 28 both (17 right when the model also had to choose). Foods: 24 of 27 call `search_food`, 20 with the right food; the other cases open an empty search. `tool_choice: 'required'` gave the same replies as `auto`, so the runtime was not changed. Without the example turns the source day fell from 33 or more to 11 of 38.

### Voice commands with more tools (2026-11-28)

Four tools were added (`log_weight`, `log_meal`, `add_note`, `go_to`), so the downloaded models were measured again, on llama.cpp b10256 (the build inside llama.rn 0.12.9), through the app's own payload builder, parser and resolver, on a desktop CPU (no phone). 83 sentences: the 37 above, plus 46 new ones (weigh-ins, meals, notes, screens, and sentences that mention weight or notes without asking for anything), in seven languages. A tool that is not offered counts as right when nothing runs. Harness, cases and raw replies: `musclog-benchmarks/2026-11-27-voice-tools/`. Apple's model, custom local servers and cloud providers were not measured.

| Model | Tools offered                    | Old 37 | Food searches | Copies | Weigh-ins | All 83 | Wrong actions |
| ----- | -------------------------------- | ------ | ------------- | ------ | --------- | ------ | ------------- |
| 450M  | search, copy                     | 29     | 11/11         | 4/10   | none      | 58     | 22            |
| 450M  | search, copy, weigh-in (shipped) | 27     | 9/11          | 5/10   | 10/10     | 61     | 18            |
| 1.2B  | search, copy                     | 25     | 8/11          | 1/10   | none      | 65     | 6             |
| 1.2B  | search, copy, weigh-in (shipped) | 24     | 7/11          | 1/10   | 2/10      | 57     | 5             |

- **More tools cost accuracy fast.** With five tools (search, copy, weigh-in, meal, note) the 450M got 36 of 83 (food searches 3/11, notes 0/8, most of them sent to `log_meal`). Hence the 450M is offered three.
- **The 1.2B rows above are wrong.** Its template dropped the example calls, so it was shown empty replies. See the next section.
- **The order of the example turns matters.** With the weigh-in turn last the 450M got 7 of 11 food searches with 4 wrong actions and 8 of 10 weigh-ins; with it first, 9 of 11 with none wrong and 10 of 10. Leaving out the preamble, the closing "Done." turns or all but one turn per tool, reversing the order and adding a second search turn all dropped food searches to 3 of 11 or fewer.
- **A JSON schema instead of the tool-call format was worse on the 1.2B** with two or three tools: 8 to 10 of 10 copies and 10 of 10 weigh-ins, but 2 of 11 food searches and 20 to 28 wrong actions, mostly the first example copied for a greeting (the 2026-11-26 failure).
- **A weigh-in needs weight words.** The 450M routed "I'm Maria and I'm 30" to the weigh-in, so code requires a unit next to the number or a word for weighing.
- The three-tool figures hold for the default tools only. A person who picks other tools gets an unmeasured set.

### The 1.2B's own voice payload (2026-11-28)

**The bug.** LFM2.5-1.2B-Instruct's chat template renders a message's `content` and never reads `tool_calls`, so every example call the app sent reached it as an empty assistant turn followed by "Done.": it learned to answer a command with nothing. The 450M's template renders the calls, so only the 1.2B was affected. It was seen with llama-server's `/apply-template`; the LFM2.5-VL-1.6B template saved on 2026-11-27 does not mention `tool_calls` either. `toEngineMessages` now writes the calls into `content` for such a template (llama.rn tokenizes with special tokens parsed, so they are the same tokens the model writes).

**The fix alone is not enough.** Shown its calls, the model got 10 of 10 weigh-ins but acted on sentences that were no request (21 wrong of 83 at three tools). So it was tuned separately, on llama.cpp b10256, desktop CPU: 83 sentences from above, 10 new copies naming two meals or a target day, and 67 held-out sentences written before any tuning. About 40 payloads were tried. Harness, cases, variants and replies: `musclog-benchmarks/2026-11-27-voice-tools/`.

| 1.2B, right (wrong actions)      | Tools | 83 sentences | 67 held out | 10 two-meal copies |
| -------------------------------- | ----- | ------------ | ----------- | ------------------ |
| Before (calls dropped)           | 2     | 65 (6)       | 45 (6)      | 0 (1)              |
| Calls in `content`, nothing else | 2     | 55 (21)      | 45 (17)     | 1 (4)              |
| Own payload (shipped)            | 2     | 69 (10)      | 54 (11)     | 5 (5)              |
| Before (calls dropped)           | 3     | 56 (6)       | 40 (5)      | 1 (2)              |
| Calls in `content`, nothing else | 3     | 54 (21)      | 47 (15)     | 1 (5)              |
| Own payload (shipped)            | 3     | 72 (8)       | 51 (10)     | 4 (6)              |
| Before (calls dropped)           | 5     | 38 (6)       | 30 (2)      | 1 (1)              |
| Calls in `content`, nothing else | 5     | 57 (21)      | 47 (13)     | 1 (7)              |
| Own payload (shipped)            | 5     | 66 (10)      | 48 (11)     | 3 (7)              |

Of the 83, by tool (own payload): at three tools 10 of 11 food searches, 9 of 10 copies and 9 of 10 weigh-ins (before: 7, 1 and 2); at five, 7 of 11 searches, 8 of 10 copies, 8 of 10 weigh-ins, 7 of 10 meals and 7 of 8 notes.

- **What is sent.** No example turns on a first try: one system line ("Call a tool only when the sentence asks the app to log, copy, open or write something. Otherwise reply "Okay." and call no tool. A greeting, thanks or a question is not a request.") and the tools. `copy_meal` has its own description and slot wording: with the 450M's the model put the day named into `day`, where the copy goes, so most copies were refused.
- **Five tools.** The 1.2B is offered five: 66 of 83 with 10 wrong, against the 450M's shipped 61 with 18 at three. Over all 160 sentences five tools cost something: 117 right and 28 wrong against 127 and 24 at three, with 8 of 44 non-requests acted on against 4 (a greeting opening a meal review or a note).
- **It acts more than before.** Broken, it mostly did nothing: at three tools it carried out 17 of the 69 commands it was offered and none of 44 non-requests; now 54 of 69 and 4 of 44. Many wrong actions at three tools are sentences for a tool it is not offered (a spoken meal opening a food search). Nothing is written without a tap.
- **Copies naming two meals are still poor** ("Monday's lunch as dinner": about half right, the rest swap the meals), shown on the review screen before anything is copied. Rewording the two slots to fix it lost plain copies.
- **What did not help:** more example turns of any arrangement with the calls visible, negative examples, a question in the preamble that is answered with a refusal (food searches fell to 0 of 11), and an example sentence inside a tool description (the model copied it).
- **Picking the tool after a miss** keeps the example turns: with five tools offered, all 101 sentences for a tool called it and 87 got the right arguments (instruction line: 92 and 85; nothing: 83 and 83).
- The figures are for the default tool order, one seed, temperature 0, tuned on these sentences (the held-out set was not used to choose wording). No phone was measured.

### Voice commands with ten tools (2026-11-28)

The four added tools (`ask_coach`, `start_workout`, `log_cardio`, `open_camera`) follow the six existing tools in the default selection. The 450M still uses three by default and the 1.2B uses five. The protocol and cases are in `musclog-benchmarks/2026-11-28-voice-tools-10`. Both templates rendered the empty-argument coach example. With the tool-call opener forced for the parser check, b10256 returned empty arguments for `ask_coach` and `start_workout` on both models. This checks parsing only. Eligibility awaits the full paired run. The desktop b10256 results will not measure Apple, cloud, local-server or phone inference.

## Data-list filters and search (2026-12-15)

The Settings → Data management lists (`DataLogModal`, one launcher per list in `components/modals/dataLogModals.tsx`) filter and search in the database query, so a page is always full and a row that was never loaded can still be found.

**One flat state.** `DataLogFilterState` is `{ variant, selected: { [field]: ids } }` (`utils/dataLogFilters.ts`). A section is `single` (a date range: nothing chosen means all time, one id otherwise) or `multi` (a list of ids, one with a title and the favourites switch without). Per-variant typed fields were tried first and needed `unknown` casts in every accessor, because a section's field name is data. `pickOption`, `clearSelection`, `describeFilters` and `countActiveFilters` work on any list. Each list reads its service filters through one typed accessor (`nutritionLogListFilters`, `foodListFilters`, `exerciseListFilters`, `workoutHistoryListFilters`, `selectedDateRange`), which keeps only ids the list offers and returns the service's own filter type.

**Muscle groups.** `exercises.muscle_group` holds two vocabularies (see `muscleGroupFamily`), so a chip is a family of stored names: `MUSCLE_GROUP_FILTER` (`database/models/muscleGroupFamily.ts`) is a `Record<MuscleGroup, chip>` and a new stored name fails the build until it has a chip, and `muscleGroupsOfFilters` expands the chosen chips into the `Q.oneOf` list. The first version offered 17 chips named after fine-grained muscles: nine matched nothing in the bundled catalogue (`biceps`, `triceps`, `quads`, ...), and `abdomen` (66 of the 873 exercises) had none.

**Search.** Food, exercise and workout searches run against the full filtered list (`searchMode: 'query'`, debounced 250 ms). Nutrition-log names are encrypted and body-metric labels are translated, so those two search loaded rows (`searchMode: 'client'`) and show `searchesLoadedRowsOnly` while more rows exist.

For food and workout names, `nameSearch` in `database/likeSearch.ts` splits a term on `%`, `_` and `\`. All remaining pieces must match. A term with no pieces leaves the list unfiltered. SQLite folds only ASCII in `LIKE`. For a cased non-ASCII letter, the query selects candidates by prefix through that letter in either case. `fetchSearchPage` then checks the full lowercased name and applies the offset to matches, reading candidates in batches. The same check handles foundation catalogue searches with more than `MAX_QUERY_IDS` matches. The query admits foundation rows and the exact check uses the complete set of matching English and app-language IDs. Other searches keep database paging. Food and workout queries break timestamp ties by id.

**List actions.** Each launcher pairs its hook with the actions in `components/modals/dataLogActions.ts`. The subtitle formatter for each variant receives the row type from its hook through `DataLogItems`. Deletion warnings use counts of live records from `database/services/dataLogDependencies.ts`.

**Paging.** `ExerciseService.getExercisesPaginatedFiltered` takes `order: 'newest'` (`created_at` descending, id as the tie-break) for these lists and keeps the picker order (source, `order_index`, name) by default. `NutritionService.getNutritionLogsPaginated` with a day range goes through `dayKeyRange`, whose SQL window is wider than the days asked for, then trims each log's own timezone with `filterRecords`; SQL `skip` and `take` would page the untrimmed rows, so a range is trimmed first and paged in memory. That refetches the range on each page. It is bounded by the 90-day presets and reads plaintext columns only (nothing is decrypted); without a range paging stays in SQL.

**The hook.** `usePaginatedDataLog` loads the first page with `useKeyedAsync` (a `null` input while the list is hidden); the input is the list's `query` and the debounced search, nothing else. A hook gives it `read(row)`, which turns a row into a plain source (decrypting what must be decrypted, in metric units) and the local midnight for the entry's calendar day (using the recorded offset for nutrition and body metrics), and `present(source, context)`, a pure function run at render with the theme colours, `t` and units, so a theme, language or unit change relabels the loaded rows without a read. "Load more" pages are `useAppendedPages` (`hooks/useAppendedPages.ts`, shared with `useFoodPortions`): state keyed on the first page's value, a ref that makes a second call in the same tick a no-op, and a page that lands after the first page changed is dropped. `refresh` is the first page's `reload()`.

## Haptics and touch feedback: what the research said and what we took (2026-12-17)

Source: a desk-research report on haptic and feedback patterns for a workout logger (Apple's haptics guidance, Android's haptics guidance, WCAG motion criteria, Nielsen Norman Group on microinteractions). Before it, haptics fired only on the bottom bar, the long-press and selection moments, voice, a handful of saves and the rest timer: logging a set (the most frequent action), finishing a workout, a personal record, a destructive confirmation and a failure were silent, and five files called `expo-haptics` directly.

**Taken.**

- **Meaning over volume.** The report, Apple and Android agree that a haptic must match one clear event and that overuse trains people to switch it off. So the mapping is by meaning (`docs/DESIGN.md` → Haptics), a plain `Button` stays silent, and the new cues are the ones the report names as significant: set logged, workout finished, record, destructive confirmation, error, discrete value change.
- **A record is bigger than a success.** `recordHaptic` is the system success pattern followed by two heavy impacts, `celebrationHaptic` a success followed by a medium impact; both are built on the success pattern so its meaning survives, and both finish inside 300 ms (the report's ceiling for celebratory haptics). The summary plays them only for a workout finished in the last 15 minutes, so re-opening an old summary does not buzz while its confetti replays.
- **Android platform constants.** `performAndroidHapticsAsync` (`View.performHapticFeedback`) follows the phone's touch-feedback setting; the `Vibrator` waveforms `notificationAsync`/`impactAsync` used before do not, and expo-haptics' own documentation steers away from them. `Confirm` and `Reject` need Android 11 and `Toggle_On`/`Toggle_Off` Android 14, so every call falls back to the generic pattern when the constant is missing (the native module throws `HapticTypeNotSupportedException`). The rest alert keeps `Vibrator` waveforms on purpose: its two firmnesses are a setting, and it is an alert, not touch feedback.
- **An in-app switch.** One "Haptic feedback" switch (default on) next to the Loggy toggles. The earlier proposal (`docs/UNSITEFICATION_MUSCLOG.md`, open question 3) leaned on the system setting alone; the report's checklist asks for an in-app control as well, and iOS has no per-app haptics setting a person can reach from the app.
- **One owner per haptic.** Primitives (steppers, segmented control, selection chips, tick box, plated switch, `ConfirmationModal`, error snackbar) own theirs; callers add none. A plan deletion that used to play a success after its destructive dialog now plays only the dialog's warning, and an undoable workout delete plays a warning instead of a success.
- **A lint rule** (`expo-haptics` may be imported only by `utils/feedbackHaptics.ts` and `utils/restTimerHaptics.ts`) so the switch cannot be bypassed again.

**Not taken.**

- **"Skip haptics when Reduce Motion is on."** The report states it for iOS; Apple's Reduce Motion concerns on-screen movement, and haptics have their own system setting that the OS applies itself. Gating haptics on Reduce Motion would silence them for people who asked only for calmer animation. Animations stay reduced-motion aware as before (Reanimated's system default, the confetti particle factor).
- **A haptic on every tap, and `.heavy` alone for completion.** Contradicts the report's own overuse warning; a heavy impact alone carries no "success" meaning, so celebrations are composed from the success pattern.
- **Sound on confirmations.** Only the rest alert has one; the report lists it as optional.
- **A haptic when the Undo snackbar appears.** The undoable delete already plays its warning; a second cue for the prompt would be two buzzes for one action.
- **A haptic for loading or sync state.** The report says none; persistent status lives in the UI.

**Unverified.** Nothing here was felt on a device: only Jest checked the call mapping. Android actuators and OEM overlays vary, so `Context_Click` (medium cues), `Clock_Tick` (value ticks) and `Long_Press` (warnings and the heavy pulses) need a pass on at least one budget and one flagship phone, and a native `Switch` on Android may or may not vibrate by itself (the plated switch is the only one the app vibrates).

**Touch highlight (2026-12-17, same day).** The report's other half of tap feedback, a visible highlight, was done for Android as a ripple on `IconButton`, `Chip`, the non-grouped `ListRow`, the note cards and the date selector, through one hook (`docs/DESIGN.md` → Press feedback on Android). Decisions: (1) **additive, not a replacement**: the existing opacity fade stays, because nothing here could be seen on an Android screen and feedback must not depend on a ripple that may not render as intended (`SettingsCard` and the grouped `ListRow` already shipped both together); (2) **not applied to `SkinPressable` globally**, since 93 call sites use it and many are rounded without `overflow-hidden`, which would draw square ripples; (3) **plated skins excluded**, they already move the key on press; (4) the 130 ms press delay `Button` already used became the shared default so a ripple does not flash during scrolling. **Unverified:** no Android device or emulator was available, so only the props reaching `Pressable` are tested (the clip, the colours on every theme and the delay still need a look on a phone).

## CI: when the web job runs (2026-12-18)

The `web` job of `pr-checks.yml` (6.6 minutes on run 50174210902: install 47 s, `build-android-web` 289 s, Playwright 22 s) builds the Expo web export and runs `SDK 58 compatibility`. That spec crawls the sitemap **and boots the web app under `/app`** (seeds a fresh database, opens Nutrition and Workouts), so "the website changed" is the wrong trigger: a database, hook or component change can break it too. The `changes` job therefore runs `scripts/ci-web-changes.js` and the web job is skipped only when **every** changed file is on its ignore list: `docs/`, root Markdown, `.agents/` `.claude/` `.codex/`, other workflows, `android/` and `ios/`, the Game Boy and model-training folders, and Jest-only files (`__tests__/`, `__mocks__/`, the Jest and ESLint config). Anything else, including a directory added later, runs it, and so do a manual run, an empty or unreadable diff and a missing base commit. A skipped job reports as passing, so branch rules do not wait on it; `Tests, lint, and types` does not depend on it.

Before adding a path to that list, check that no script of `build-android-web` and no bundled code reads it. `screenshots/` looked ignorable and is not: `generate-seo-images.js` composes the link-preview image from `screenshots/google-play/phone/<language>/01-home.png`. `scripts/__tests__/ciWebChanges.test.ts` pins the list, every script of the build chain and the workflow wiring.

**Not shardable the way Jest is, and splitting it is not worth it (measured 2026-12-18 on an 8-core Mac, Metro cache cleared before each run):** the 289 s is one `expo export` that renders every page in ten languages, and the test is 22 s. Exporting the two halves separately (`MUSCLOG_WEB_TARGET=app` or `website`, which static exports deliberately leave unset) works: the app half has all 72 `/app` pages in 112 s, the website half has every public page and no `/app` page in 162 s, against 205 s for the combined export. In parallel the job waits for the website half, so the split saves about 45 s of a 6.6-minute job and costs a second job, two build recipes and the app test selected by name. Not done; the Playwright spec was not run against either half (no browser was installed).

**Metro's transform cache is the lever:** the same combined export took 28.5 s with a warm cache against 205 s cold. The job restores `/tmp/metro-cache` (`os.tmpdir()/metro-cache`, where `@expo/metro-config` writes it; about 350 MB) with `actions/cache`. Metro keys every entry on file content and transformer config, so a stale entry is never served and the key only decides when to start a fresh one: the lockfile and the Babel and Metro config, **deliberately with no commit suffix**. A per-commit key would save a new 350 MB entry on every run and push the Android build caches out of GitHub's 10 GB limit. On an exact hit nothing is saved, so the entry stays as first built and files changed since are transformed again, which is a small share. A pull request can only restore its own caches and its base branch's, and this workflow does not run on pushes, so the first run of each pull request is cold. `EXPO_PUBLIC_*` values are inlined by the serializer, not stored in cached transforms, so they are not part of the key. The saving on CI (estimated, not measured: roughly 2 to 3 of the 4.8 minutes of build) is for the next real run to confirm.

## Launch time (2026-12-19)

Before Home can draw, Hermes evaluates every module the root layout reaches. The Android release bundle then held about 36 MB of JavaScript: 12 MB of `data/`, 5 MB of locale JSON and 2.3 MB of lucide icons, nearly all of it run at launch whatever the person's language or screen. Four changes, chosen to need no call-site edits:

- **A language is read when first asked for.** `lang/lang.ts` wraps the i18next `resources`, `EXERCISES_JSON` and the workout template and foundation food copies in `lazyRecord` (`utils/lazyRecord.ts`: one getter per language that `require`s on first read). i18next keeps the `resources` object by reference and reads only the active language and the fallback, so switching language stays synchronous. Code that walks every value still loads every language, on purpose: an exercise's `search_text` and the voice command's meal words.
- **The website downloads one language (2027-01).** `require` on first read does not shrink a download, so each language's data moved into `lang/packs/`, loaded with `import()` on web only. Measured on a local export (brotli): every page 8.1 MB before; 4.9 MB for an English page and 5.2–5.6 MB for a translated one after. `/app` and onboarded browsers still take all ten (about 8.2 MB), awaited by `AppDbReadyGate` and by the boot migrations through `loadAllLanguages` rather than guessed from the address: making the app's synchronous language reads asynchronous was not worth it. The prerender keeps every language synchronous.
- **The built-in exercise catalogue is synced once per app build**, not on every launch. `database/exerciseCatalogueSyncState.ts` records app version, build number and database version in WatermelonDB's `local_storage`, which `unsafeResetDatabase` clears, so a restore or a wipe syncs again. Editing a built-in exercise forgets the record, so the next launch still puts its structural fields back. Development builds always sync, because the data changes without a version bump. A content hash was rejected: computing it would load every language. The other every-launch tasks already had cheap preflights except the retired-catalogue migration, which loaded every exercise and now counts the retired ones.
- **`lucide-react-native` and `date-fns` imports are split per file** by `scripts/barrelImports.js` on native and web dev builds, so an app using a few hundred icons does not ship and run all of them.
- **Metro `inlineRequires` is on for Android and iOS**, off for web. A module is evaluated when a value it exports is first used. The trap: a module needed for its side effect at launch must be imported as `import 'x'` or called directly, never only through an import binding that nothing reads until later.

Measured on a Pixel 6 (Android 17), release arm64 builds that differ only in the JavaScript bundle, a test install with an empty database, 12 cold starts each in alternating rounds, medians:

|                               | before         | after       |
| ----------------------------- | -------------- | ----------- |
| First frame (`am start -W`)   | 660 ms         | 408 ms      |
| Home drawn (screen recording) | 1,228 ms       | 944 ms      |
| JavaScript, unminified        | 58.0 MB        | 52.2 MB     |
| Hermes bytecode               | 47.0 MB        | 44.9 MB     |
| Modules / lucide icons        | 10,817 / 2,181 | 8,668 / 244 |

The four changes were not measured one by one, and a database with a long history was not measured.

Switching screens is the next section. One lead still open: Android logs `JSI SQLiteAdapter not available`, so WatermelonDB queries go over the asynchronous bridge there although `database/adapter.ts` asks for JSI. The gain from registering the JSI package has not been measured.

## Switching tabs (2026-12-19)

The slow switch was the first visit to a tab. Food's first mount renders about 2,000 components and then re-renders about 3,300 more as its data arrives. Home now preloads the bottom bar's tabs (`usePreloadTabs`, `components/navigation/TabKeepAlive.tsx`):

- **The mount is a React transition**, so a tap interrupts it. That is why the delays can be short (500 ms after Home mounts, 500 ms between tabs, each when the JavaScript thread is idle). With 1.5 s and 1 s, a tap in the first three seconds gained nothing.
- **The kept-tab list and the actions are two contexts.** With one, every tab switch re-rendered Home, because the preload hook read the list (visible in the measurements as a slower switch back to Home).
- **Never a locked area**: `LockScreen` asks for the fingerprint when it mounts, even behind another tab.
- **Whatever the bar holds** (Coach is a modal and has no tab). So a tab screen waits for focus before it acts: Weekly Review's welcome sheet and Profile's health sync do, and Cycle's selected day follows midnight like the food diary's. The measurements below are of Food and Workouts only.
- **The keep-alive limit still applies**, so a low-memory phone preloads one tab.

Measured on a Pixel 6 (Android 17) with demo data, release builds that differ only in the JavaScript bundle, medians. Time is from releasing a tap to the finished screen in a screen recording; four cold starts per build, three per early-tap time, about fourteen for the launch.

|                                    | before             | after              |
| ---------------------------------- | ------------------ | ------------------ |
| First visit to Food                | 778 ms             | 222 ms             |
| First visit to Workouts            | 701 ms             | 299 ms             |
| Food tapped 1.8 s after launch     | 790 ms             | 309 ms             |
| Food again / Workouts again / Home | 138 / 238 / 155 ms | 154 / 227 / 180 ms |
| Home drawn at launch               | 1,023 ms           | 1,032 ms           |

A return visit still re-renders the whole screen (about 2,100 components for Food or Workouts), and preloading does not change it: the revisit row above is noisy at four runs, so it was measured again with 20 return visits per build, alternating builds, timed to the first visible change. Workouts was 122 ms before and 132 ms after, Home 166 and 156. Not measured: React Compiler, which targets exactly that, mounting a modal only once it is first opened, and a database with a long history.

## Fresh start (New Year) (2026-12-21)

The Home card from 26 December (`utils/freshStart/`, numbers in `data/rules/progression.json` → `freshStart`). Every number below is a product choice, not a measurement.

- **Window.** From 26 December until the first Monday of January that falls on the 3rd or later (if the first Monday is the 1st or 2nd, the following one: 2027 ends on 4 January, 2029 on 8 January, 2034 on 9 January). A Monday after the 2nd gives a clean first week once the 1st and 2nd have passed. People who joined keep the card for 14 more days; everyone else stops seeing it.
- **Guardrail.** A track the person already does is never offered. The lookback is fixed: the 56 days ending 23 December of the season year, eight seven-day blocks, so holiday weeks never count and the verdict is the same whenever it is evaluated, which means nothing is stored. Training is established at 6 of the 8 weeks with a workout; food at 6 of the 8 weeks with food logged (or a fast flagged) on at least 5 days.
- **Suggestion.** The highest weekly count reached in at least 2 of the 8 weeks, clamped to training 2 to 5 and food 3 to 7.
- **Days per week only.** No weight or calorie goals: the card asks for something the person does, not for an outcome or a restriction. Training joins write the weekly consistency goal; the food target lives only in the Fresh start state.
- **Reminders ignore the accountability style.** The person asked for these reminders by switching them on and choosing the days, so the style that decides whether the app nudges on its own does not apply. Quiet hours and a pause still do, and today is skipped once the person has trained.

What the sources say, each read from its abstract:

- Dai, Milkman & Riis (2014), Management Science 60(10), https://doi.org/10.1287/mnsc.2014.1901: searches, gym visits and commitments rise after temporal landmarks such as a new year; observational. It supports offering a plan at the landmark.
- Oscarsson et al. (2020), PLOS ONE, https://doi.org/10.1371/journal.pone.0234097: approach goals 58.9% against avoidance goals 47.1% self-reported success at one year (N = 1,066). Why the card asks for something to do.
- Gollwitzer & Sheeran (2006), https://doi.org/10.1016/S0065-2601(06)38002-1: if-then plans, d = .65 over 94 tests. Why the sheet asks for weekdays and a time.
- Harkin et al. (2016), https://doi.org/10.1037/bul0000025: progress monitoring, d+ = 0.40 over 138 studies. Why the card shows progress.
- Lally et al. (2010), https://doi.org/10.1002/ejsp.674: "Missing one opportunity to perform the behaviour did not materially affect the habit formation process". Why the behind line says the week isn't over.

Evidence that a new-year start leads to more lasting success is unproven. "Quitter's Day" was not found as peer-reviewed data, so the app does not build on it.

## All-in-one camera: sorting a photo on the device (2026-12-24)

**Order.** A product barcode, then a Musclog transfer code (only those QR codes count), then the text. A barcode is near certain, so it beats everything else in the same picture. In the live view, transfer codes are watched whenever the camera scans, also while a meal draft is open or a capture runs: they only raise an offer, so only product barcodes pause there.

**Label or meal.** `utils/nutritionLabelText.ts` counts distinct nutrient names, an energy figure, amounts with units and serving headers, in the ten app languages (`data/nutritionLabelTerms.json`, thresholds in `data/rules/nutrition.json` → `photoRouting`). Only a clear verdict acts on its own: label, or hardly any text and therefore meal. Anything in between asks, because a wrong AI request costs money or sends the wrong photo to the reader and a question costs one tap.

**Why no image classifier.** It needs a new dependency and a model to ship, and the text already separates the cases that matter.

**Limits.** Android text recognition cannot read Cyrillic, so Russian labels are not recognised there. A blurry label can look like a meal; "Change" on the result recovers. The web text read downloads a language file the first time. The thresholds are product choices checked only against written samples, not against a photo set.

## Unused code (2026-12-25)

`npm run check:unused` (knip, `knip.json`) lists files and exports that nothing uses. An export used inside its own file is not listed (`ignoreExportsUsedInFile`).

- Platform siblings (`.web`, `.ios`, `.android`, `.native`) are entry points, so their dead exports and orphaned files are never listed. When removing from a base file, remove the same name from its siblings by hand.
- Load a lazy module as `const { name }: typeof import(…) = require(…)`. knip cannot see uses through `const module = require(…); module.name()` when the constant is annotated with `typeof import`.
- Files loaded by name only (Metro stubs, scripts, Storybook stories, `tests/layoutAudit/viewer.js`) are listed as entries. So are `tests/helpers/` and some `tests/layoutAudit/` files, which `../musclog-promotions` imports.
- An export kept on purpose takes the `@public` JSDoc tag.
- `knip --fix --fix-type exports` only removes the `export` keyword. It does not delete the declaration.

## Test screens in release builds (2026-12-28)

`app/app/test/_layout.tsx` redirects every test screen in a release build, but expo-router's `require.context` still pulled each screen, and everything only they import, into the bundle. `metro.config.js` now resolves those files to `empty-route-stub.js` in any bundle that is not a development one.

- The `_layout.tsx` stays, because it is the redirect.
- The web screenshot build keeps every test screen, since its fixtures open them.
- A native premium harness build keeps `premium-harness.tsx`.
- `app/(website)/test.tsx` is stubbed on Android and iOS only. On the web it renders nothing in production but still supplies its `noindex` metadata.
- A screen that a release build must open does not go in `app/app/test/`.

On the Android export of 2026-12-28 this removed 129 modules (the screens, the components, fixtures and scale engine only they used, and `react-native-ble-plx`'s JavaScript): the Hermes bundle went from 44.45 MB to 43.36 MB, 1.09 MB less and 0.47 MB less gzipped. Native libraries are unaffected, because autolinking still packages them.

## Diet Balance score (v1)

Public, deterministic specification for the Progress screen's Diet Balance card (`components/progress/DietBalanceCard.tsx`, `components/progress/DietBalanceDetailModal.tsx`, `hooks/useDietQuality.ts`, `database/services/DietQualityService.ts`, `utils/dietQuality/`). All numeric constants live in `data/rules/nutrition.json` under `dietQuality`.

### Why this formula

- **On-device and deterministic.** `evaluateDietQualityWindow` and `evaluateDietQualityWithTrend` (`utils/dietQuality/scoreDietQuality.ts`) run locally on decrypted diary data with zero AI calls and zero network requests.
- **No moralizing labels or red badges.** Bands (`strong` ≥ 80, `solid` ≥ 60, `moderate` ≥ 40, `diversify` < 40) map to calm theme tones (`status.success`, `accent.primary`, `status.info`, `text.secondary` in `getBandToneColor` inside `components/progress/balance/bandToneColor.ts`), never error/danger red, and the lowest band reads `"Room to diversify"`.
- **Weekly pooled window.** `buildDietQualityWindows` (`database/services/DietQualityService.ts`) evaluates the last 7 completed local days excluding today (`windowDays: 7`) and pools entries across days with at least `minDayCalories: 1000` kcal, requiring `minEligibleDays: 4` eligible days before showing a headline score. Pooling across 4–7 days dampens single-day meal variance (e.g., eating liver or takeout once). Today is excluded so an unfinished day never looks artificially poor.

### Components, weights, marks, and judgment calls vs. references

Each component requires at least `minCoverageShare` (70% of total eligible-day calories from entries with a known value for that nutrient) to be marked `known` and scored. Unknown entries are never treated as zero (`sanitizeDietEntry` in `utils/dietQuality/sanitizeEntry.ts`); instead, scored components sum into `judgedPoints`, and once `judgedPoints >= minJudgedPoints` (70), the headline score scales proportionally: `clamp(0, 100, (earnedPoints / judgedPoints) * 100)`.

| Component                                 | Weight | Scoring curve & marks                                                                                                                                                                                                                                                       | Reference / judgment call                                                                                                                                                                                     |
| ----------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fiber density (`fiber`)                   | 25 pts | Linear `0 → 14` g / 1,000 kcal (`lerpUp`) over known-fiber calories                                                                                                                                                                                                         | **Threshold**: US Dietary Guidelines figure of 14 g per 1,000 kcal, taken from the Institute of Medicine's adequate intake (the HEI itself has no fiber component). **Weight**: product-design judgment call. |
| Core 12 micronutrient adequacy (`micros`) | 20 pts | Mean Adequacy Ratio (MAR) across tracked core 12 micronutrients, each capped at `microCapRatio: 1` (100% of daily DRI); each micronutrient requires ≥ 70% kcal coverage and scales daily intake by `totalKcal / knownKcal`; requires ≥ `minMicrosTracked: 6` of 12 tracked  | **Targets**: NIH ODS / NASEM DRIs (see below). **Weight, 6-of-12 gate, 70% gate, 100% cap, and calorie scaling**: product-design judgment calls.                                                              |
| Sodium density (`sodium`)                 | 20 pts | Linear `2,000 → 1,100` mg / 1,000 kcal (`lerpDown`) over known-sodium calories                                                                                                                                                                                              | **Thresholds**: HEI-2020 sodium bounds (≤ 1,100 mg / 1,000 kcal max score; ≥ 2,000 mg / 1,000 kcal zero points). **Weight**: product-design judgment call.                                                    |
| Saturated fat (`saturatedFat`)            | 15 pts | Linear `16% → 8%` of known energy (`lerpDown`, at 9 kcal/g)                                                                                                                                                                                                                 | **Thresholds**: HEI-2020 saturated fat bounds (≤ 8% energy max score; ≥ 16% zero points). **Weight**: product-design judgment call.                                                                           |
| Total sugar proxy (`sugar`)               | 10 pts | Linear `25% → 10%` of known energy (`lerpDown`, at 4 kcal/g)                                                                                                                                                                                                                | **Lower bound**: WHO free sugars guideline (< 10% energy); **upper bound (25%) and proxy status**: product-design judgment call (nutrition labels rarely separate added/free sugar from total sugar).         |
| Protein (`protein`)                       | 10 pts | Piecewise linear `0 → 0.8` g/kg (`midpointWeightShare: 0.5` = 5 pts) then `0.8 → 1.6` g/kg (remaining 5 pts) via `proteinReferenceWeightKg` (`utils/nutritionCalculator.ts`); falls back to `0 → 15%` of total energy (`proteinPctEnergyFallback`) when no weight is logged | **Anchors**: adult RDA (`0.8` g/kg) and Morton et al. (2018) hypertrophy plateau (`1.6` g/kg). **Weight, 50/50 split, and 15% fallback**: product-design judgment calls.                                      |

**Why two components from the original 8-component draft were dropped.** An earlier 8-component draft included a potassium-to-sodium (K:Na) ratio and trans fat. K:Na was dropped because sodium already carries 20 points and potassium is already one of the 12 core micronutrients (keeping both would double-count sodium). Trans fat was dropped because EU nutrition labels, AI meal estimates, barcode databases, and built-in seed foods rarely report it. Their weights were rebalanced onto the 6 remaining components to sum to 100 points.

**Product-design judgment calls (not empirical constants).** In addition to the component weights (`25 / 20 / 15 / 20 / 10 / 10`), the following marks in `data/rules/nutrition.json` (`dietQuality`) are explicit product choices:

- Window and day eligibility: `windowDays: 7`, `minEligibleDays: 4`, `minDayCalories: 1000`.
- Coverage gates and renormalization: `minCoverageShare: 0.7`, `minMicrosTracked: 6`, `minJudgedPoints: 70`, `highCoveragePoints: 90` (`High coverage` vs `Partial coverage`), `aiEstimates` (from `noticeShare: 0.1` of the energy the card says it includes AI estimates; above `highCoverageMaxShare: 0.5` the badge says `Mostly AI estimates` instead of `High coverage`), and scaling `(earnedPoints / judgedPoints) * 100`.
- Interpretation bands (`bands`): `strong: 80`, `solid: 60`, `moderate: 40`, `< 40` (`diversify`).
- Week-over-week trend threshold: `meaningfulChangePoints: 5` (`|delta| < 5` reports `"Similar to last week"`).
- Guidance thresholds: `lowNutrientAlertShare: 0.5` (flags tracked micronutrients averaging below 50% of DRI in `"Lower this week"`), `minOpportunityLossPoints: 0.5` (a component must lose more than this to be named as the opportunity), and `topMissingFoodsLimit: 3` (highest-calorie foods missing unscored components).
- Reference-menu sanity checks in `utils/dietQuality/__tests__/referenceMenus.test.ts` verify that Mediterranean/DASH/whole-food vegan menus score ≥ 80, high-protein cut and bulk menus score 65–85, fast food scores < 50, and this rank order survives ±5-point pairwise weight perturbations.

### Reference targets & primary sources

- **HEI-2020 (USDA / NCI)** — Krebs-Smith et al. (2018), _Update of the Healthy Eating Index: HEI-2015_ / USDA FNS HEI-2020: sodium density (`1,100` to `2,000 mg / 1,000 kcal`) and saturated fat (`8%` to `16%` of energy). Fiber density (`14 g / 1,000 kcal`) is not an HEI mark: it is the US Dietary Guidelines figure, from the Institute of Medicine's adequate intake.
- **WHO Guideline: Sugars intake for adults and children (2015)** — strong recommendation to reduce free sugars below `10%` of total energy intake.
- **Morton et al. (2018)**, _British Journal of Sports Medicine_ 52(6):376–384 — protein supplementation meta-analysis showing fat-free mass gains plateau at `1.62 g/kg/day` (rounded to `1.6 g/kg` full mark, with the `0.8 g/kg` RDA as midpoint).
- **NIH Office of Dietary Supplements (ODS) / NASEM Dietary Reference Intakes (DRIs)** for the 12 `CORE_MICRO_KEYS` (`utils/dietQuality/targets.ts`: potassium, calcium, iron, magnesium, zinc, vitamin A, vitamin C, vitamin D, vitamin E, vitamin K, vitamin B12, folate) across 5 age brackets (`age16To18`, `age19To30`, `age31To50`, `age51To70`, `age71Plus`).
  - **Sex and age handling (`resolveMicroTargets`).** `'other'` gender uses the arithmetic midpoint of male and female targets. When birthday is unset (`ageYears === null`), scoring silently defaults to `age19To30` and never surfaces an inferred age in the UI.
  - **Three deliberate adjustments from FDA Daily Values (21 CFR 101.9):** (1) **Vitamin D** is `15 µg/day` for ages 16–70 and `20 µg/day` only for `age71Plus` (FDA DV is `20 µg` for everyone 4+); (2) **Zinc** is sex-specific at `11 mg` male / `8 mg` female (`9 mg` for females 16–18) instead of a flat `11 mg` FDA DV; (3) **Magnesium** uses age/sex RDAs (`400–420 mg` male, `310–320 mg` female 19+, `360 mg` female 16–18) instead of a flat `420 mg` FDA DV.

### Data limits and open risks

1. **Unknown is never zero (and edge-case inference).** Extending `## Unknown nutrients are not zero`: `sanitizeDietEntry` (`utils/dietQuality/sanitizeEntry.ts`) drops `fiber === 0` to `undefined` when `carbs > 0` on `openfood` and `musclog` entries (where `0` often means unstated), runs zero-macro inference (`carbs === 0` sets missing `fiber`/`sugar` to `0`; `fat === 0` sets missing `saturatedFat` to `0`). A stored `0` for `sugar`, `saturatedFat` or `sodium` that an external or AI food does not itself state is dropped on read by `NutritionLog.getNutrientsAndMicros` (`dropUnstatedZeros`, `utils/foodMicrosPolicy.ts`), not rewritten once, because old snapshots also arrive later with restored backups and day shares from older versions. `FoodMicrosRepair` (`database/services/FoodMicrosRepair.ts`) applies the same rule to stored food rows once at boot.
2. **Built-in seed foods lack key nutrients.** `data/usda_foundation_foods.json` and `data/common_foundation_foods.json` currently populate only `fiber`, `sugar`, `sodium`, `magnesium`, `vitamin_c`, and `vitamin_d` — they lack saturated fat (`15` pts), potassium, and 9 of the 12 core micronutrients (`20` pts). A diary built strictly from these unenriched seeds cannot reach the 70-point coverage gate (and yields at most 45/100 on the macro/sodium subset measured before enrichment) until those seed files are enriched or combined with CNF / full USDA records.
3. **Cloud AI nutrient estimates are unbenchmarked.** They are asked for after logging (see `## Unknown nutrients are not zero`). How close a cloud model gets has **not been measured**, which is why the card labels them. The on-device models have been measured (same section).
4. **No server-side diary telemetry.** Musclog stores logs strictly on-device, so real-world user-day coverage rates (how often users hit ≥ 70 judged points or ≥ 6 of 12 micronutrients) have **not been audited across 1,000+ real diaries**.
5. **Total sugar is a v1 proxy.** Because food databases rarely distinguish added or free sugars from intrinsic fruit/milk sugars, `sugar` scores total sugar against `10%–25%` of energy as a temporary proxy until added/free sugar fields are populated in a future version.

### Balance scores outside Progress

The Home card (`home_balance_scores`) and the Progress cards share one loader per score (`DietQualityService.loadComparison`, `TrainingBalanceService.load` and `summarizeTrainingBalance`) and one rule for what may show and which lock hides it (`utils/balanceScores.ts`), so no surface can disagree. A new surface checks the lock before loading anything.

The diet score decrypts two weeks of food logs, so its result is cached, encrypted and outside backups, against the day, the app version and a fingerprint of plaintext columns. Today's entries are outside the window and keep the cache. **A new input to the diet score must join `database/services/dietQualityCache.ts`**, or the cached score goes stale.

## Training Balance score (v1)

Specification for the Progress screen's Training Balance card (`components/progress/TrainingBalanceCard.tsx`, `components/progress/TrainingBalanceDetailModal.tsx`, `hooks/useTrainingBalance.ts`, `database/services/TrainingBalanceService.ts`, `utils/trainingBalance/`). All numbers live in `data/rules/training.json` under `trainingBalance`. It runs on the device with no AI.

### What is scored

- **Trained weeks, not calendar weeks.** 7-day blocks are counted back from the last lifting session and blocks without one are skipped. The newest 4 are scored; the next 4 are the baseline for lifts. Nothing older than 16 weeks before today counts.
- **Ten muscle groups.** Sets are counted as in "Weekly sets per muscle" (primary 1, secondary 0.5, at most 10 per muscle per session, no warm-ups). A group takes its busiest body-map region: back is the upper back, core the highest of abs, obliques and lower back. A person can leave groups out, down to three.
- **Muscle spread, 50 points.** A group has full credit once it has half of the person's own average sets per group.
- **Enough sets, 25 points.** About 4 sets a week for a beginner, 6 for intermediate and 8 for advanced, averaged over the weeks the group was trained. The level is the lifting experience in the profile, and a profile without one counts as a beginner.
- **Lifts holding up, 25 points.** Each repeated exercise compares its best estimated 1RM (sets of up to 15 reps), or its best reps when it is unloaded bodyweight work, with the baseline: full credit at 95% or more, none at 80% or less, a straight line between. If any scored week falls inside a nutrition goal with the cut phase, both lines move down by `cutAllowance` (to 90% and 75%); someone who never set a nutrition goal gets the same when their profile goal is losing weight (`utils/trainingBalance/cutWindows.ts`). With fewer than 2 comparable lifts the part is left out and the other two are scaled to 100, never scored as zero.
- **Runs and walks, up to 10 extra points.** Weekly minutes over the last 28 days, a running minute counting as two, against 150. It can only raise the score, which stops at 100.
- **Left out:** weeks a Weekly Review made lighter and the weeks of a comeback ramp.
- **States:** scored (3 or more sessions across 2 or more trained weeks), building, an activity summary with no score (not enough lifting and more runs and walks than lifting sessions), easing back in (comeback in progress, no score), and nothing at all after 28 days with no record.

### Choices that are not obvious

- **It does not reward training more or more often.** A formula that did, over the last 7 days, was considered and dropped: a week off took it to 0 and more volume always scored higher.
- **No guilt.** The lifting part changes only when someone logs lifting, apart from the 16-week limit (the walking bonus does fade). The card says what is well covered before it makes at most one suggestion. There is no trend line, streak, notification, Home card or red.
- **Lifts use up to 15 reps**, not the 10 of strength levels: the bundled programs often prescribe 12 to 15, and their lifts would never be judged. Loaded bodyweight sets are not compared.
- **Experience moves only the sets mark.** Muscle spread already compares people with themselves, and a beginner who skips hamstrings is helped by the hint as much as anyone. Every complete bundled program still scores 91 or more at its own difficulty.
- **Weight, age and sex are not used.** Lifts are compared with the person's own earlier lifts, where those cancel out.
- **A cut is dated, not "now".** The windows come from each goal's own start and end, so setting a cut today does not ease weeks trained before it, and ending one does not lower the score the same day.
- **No push/pull ratio.**
- **Custom exercises** store only secondary muscle links, so the main muscle is read from the exercise's muscle group (a broad group such as legs counts 0.5 for each region). This also changes Recent training load and Weekly sets per muscle, which ignored the main muscle of a custom exercise.

### Evidence and its limits

- Counting a secondary set as half matches Pelland et al., _Sports Medicine_ 2026, online 2025 (doi 10.1007/s40279-025-02344-w); only the abstract was read.
- The 4, 6 and 8 set marks, the part weights, the lift thresholds, the cut allowance and the band cut-offs are product choices, not results of a study, and the app does not credit them to one. Iversen et al., _Sports Medicine_ 2021 (doi 10.1007/s40279-021-01490-1), a narrative review, recommends at least 4 weekly sets per muscle group; only the abstract was read.
- The cut allowance is kindness more than physiology, which is why it is small: in Murphy and Koehler, _Scandinavian Journal of Medicine & Science in Sports_ 2022 (doi 10.1111/sms.14075), an energy deficit reduced lean mass gains from resistance training but strength gains were comparable; only the abstract was read.
- The 150 minutes, with a running minute counted as two, is the CDC's adult guideline (pages "Adult Activity: An Overview" and "What Counts as Physical Activity for Adults" on cdc.gov, read 2026-12-29). The WHO physical activity fact sheet does not list the adult figures.
- Watch workouts and cardio machines logged inside a normal workout are not counted.

## Damaged data in backups and sync (2026-12-31)

A backup, a share and a Cloud answer are text a person can edit, a disk can damage or another version of the app can write. The same question comes up each time: one row has a value that cannot be right, and other rows point at it. All of them now go through one set of Zod rules in `utils/rows/`, which the Cloud Worker also runs.

### What others do

Read on 2026-12-31. There is no single standard, but the parts agree.

- **A bad record never blocks the queue.** PowerSync says to answer success with the reason, and optionally set the record aside ([docs](https://docs.powersync.com/handling-writes/handling-write-validation-errors)); Replicache marks it as processed ([docs](https://doc.replicache.dev/reference/server-push)).
- **Records that depend on each other are one unit** (Fowler, [aggregate](https://martinfowler.com/bliki/DDD_Aggregate.html)). Google Ads advises against partial failure for operations that depend on each other ([docs](https://developers.google.com/google-ads/api/docs/best-practices/partial-failures)).
- **A linked record that is missing during sync may just be late.** CloudKit requires every relationship to be optional ([docs](https://developer.apple.com/documentation/coredata/creating-a-core-data-model-for-cloudkit)).
- **An import says what is wrong before it changes anything.** Bitwarden refuses the whole file and names the problems ([docs](https://bitwarden.com/help/import-data/)); Anki makes a backup first ([docs](https://docs.ankiweb.net/backups.html)).
- **Unknown fields are ignored** (Fowler, [tolerant reader](https://martinfowler.com/bliki/TolerantReader.html)).

No consumer app was found that documents leaving out bad rows during a restore, so asking first is our own choice, and so is repairing foods and exercises instead of dropping them.

### The rules

- **What a value may be** (`rowSchema.ts`): the column's type from `data/databaseColumns.json` (generated from `database/schema.ts`), no negative numbers, dates from 1900 to 9999 (a column is a date by its name: `date`, or ending in `_at`, `_date`, `_from`, `_until`, `_start`, `_end` or `_birth`), bounded text and JSON. A column nobody knows passes, because a newer app may have written it. Whether a value is plausible is not checked.
- **What points at what** (`links.ts`): `partOf` (a set of its workout: they stay or go together), `needs` (a personal note on an exercise: it goes with the exercise, the exercise stays without it) and `mentions` (a session's template: the row stays).
- **A wrong detail is cleared, a wrong necessity costs the row** (`checkRows.ts`). A required column that is absent gets the blank the app would show; one that holds nonsense does not, or a workout would come back with 0 kg in it. Foods, portions, exercises, muscles, the profile and the cycle itself are repaired whatever is wrong, because dropping one would take a history with it.
- A link to a row that was left out is cleared in a restore, where the row is gone for good. In sync it stays, because the row may still arrive.
- Rows that already pointed at nothing before the backup was made are left as they are.

### Who does what with it

| Where                                        | A wrong row                                                                                                                                 |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Restore (`database/backupFile.ts`)           | Repaired or left out, with what belongs to it. The person sees the count and decides before anything is replaced                            |
| Share (`utils/share/shareEnvelope.ts`)       | The whole share is refused: it is one thing, and it can be sent again                                                                       |
| Phone, sending (`services/cloud/outbox.ts`)  | Repaired in what is sent, or set aside with its whole unit. The unit is tried again once any part of it changes (`services/cloud/units.ts`) |
| Phone, receiving (`services/cloud/inbox.ts`) | Repaired, or ignored with its whole unit                                                                                                    |
| Cloud Worker (`syncRequest.ts`)              | Never repaired. The unit is left out and named in `refused`, the rest is stored                                                             |

The Worker used to refuse the whole request. The phone then sent the same request again, forever, so one bad row would have stopped its sync.

Weigh-ins and diary amounts are plain numbers in a backup. Text that was no number used to be restored as 0; it now counts as damage. Still open: a value the phone itself cannot decrypt reads as 0 in the app, and is exported and sent as 0.

## Day start

`day_start_minutes` (midnight to noon in half hours, default midnight) moves the boundary of a **food day** for food, water and fasted days. FUD AI re-dates a late entry to 23:59 of the previous day; that destroys when the food was eaten and cannot be undone, so Musclog keeps the stored instant and regroups at read time. Changing the setting back restores every day.

- A log before the day start, in its own stored offset, belongs to the previous day. Exact local midnight means "no time recorded" (date-only and imported rows) and never moves; a picked midnight is stored one millisecond later.
- The value in use is held by `utils/foodClock.ts`, not by the settings mirror or a provider: `markDbReadyWithDayStart` follows the stored setting and marks the database ready after its first value. Everything reads it from there; only `foodDayKey` and `foodDayKeyRange` take another value, for a received share. A hook that reads food days keys its request or subscription on `useFoodDay`, so a changed day start reloads it. Tabs are never remounted for it: the setting is synced, so that would throw away what someone is typing.
- `fasted_days` rows are chosen day labels and water is a local-midnight day key: only which day is "today" changes for them.
- Workouts, weight, body metrics, steps, cycle, mood and supplements stay on calendar days. Health Connect and HealthKit keep real instants, so their daily totals can differ for late meals.
- A `nutritionDay` share carries the sender's `dayStartMinutes`, so "replace" removes exactly the window that was shared.
- Cloud `diary_day` documents stay keyed by calendar day. The Worker reads a food day from that document and the next one (`assistants/foodDay.ts`).
