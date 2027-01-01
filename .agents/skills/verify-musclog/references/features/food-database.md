---
id: food-database
title: Food database
summary: "Where foods come from (Open Food Facts, USDA, Musclog, your own) and how each is described: portions, quality badges, fiber-aware carbs, translated built-ins."
area: food
platforms: [android, ios, web]
status: shipped
keywords: [food search, food library, custom food, portion, serving, barcode, nutri-score, nova, eco-score, usda, open food facts, canadian nutrient file, cnf, health canada]
routes: [/app/nutrition/food]
sources:
  - components/modals/FoodSearchModal.tsx
  - utils/foodOriginLabel.ts
  - utils/foodDescriptionAmount.ts
  - hooks/useSuggestedFoods.ts
  - components/modals/BasicSettingsModal.tsx
  - components/modals/NutritionSettingsModal.tsx
  - components/settings/FoodSearchSourcesSection.tsx
  - components/modals/CreateCustomFoodModal.tsx
  - components/modals/EditFoodModal.tsx
  - components/modals/FoodEditHost.tsx
  - components/nutrition/FoodIdentityFields.tsx
  - components/nutrition/FoodNutritionFields.tsx
  - components/nutrition/FoodServingSection.tsx
  - components/nutrition/NamesYouUse.tsx
  - components/modals/CreateFoodPortionModal.tsx
  - components/modals/PortionSizesPickerModal.tsx
  - components/nutrition/FoodAmountInput.tsx
  - components/nutrition/FoodDensityRow.tsx
  - components/nutrition/UnitChipRow.tsx
  - utils/foodQuickSizes.ts
  - hooks/useFoodMass.ts
  - components/cards/FoodSearchItemCard.tsx
  - database/services/FoodService.ts
  - database/services/per100gFood.ts
  - database/barcodeQuery.ts
  - database/services/FoodPortionService.ts
  - database/services/FoodAliasService.ts
  - components/nutrition/NamesYouUseRow.tsx
  - components/nutrition/NamesYouUseSheet.tsx
  - hooks/useFoodAliases.ts
  - utils/foodEditForm.ts
  - utils/foodName.ts
  - components/MicronutrientsExpandableSection.tsx
  - constants/micronutrientFormKeys.ts
  - components/nutrition/foodMicronutrientRows.ts
  - utils/nutrientUnits.ts
  - utils/microCeilings.ts
  - utils/offNutriments.ts
  - database/services/StoredMicrosRepair.ts
  - utils/storedMicrosRepair.ts
  - constants/oneXFoodMicros.ts
  - utils/oneXDiaryRepair.ts
  - data/rules/nutrition.json
  - database/services/CatalogueTranslationService.ts
  - database/services/FoodDensityBackfill.ts
  - database/services/DuplicateFoodMerge.ts
  - database/services/foodDensityUpdate.ts
  - data/foundationFoodCatalogue.ts
  - utils/foodDisplayQuality.ts
  - utils/carbsConvention.ts
  - utils/foodDensity.ts
  - utils/openFoodFactsMapper.ts
  - utils/musclogProduct.ts
  - utils/bundledText.ts
  - hooks/useCnfSearch.ts
  - hooks/useCnfCatalogue.ts
  - services/cnf/cnfCatalogueStore.ts
  - services/cnf/cnfStorage.ts
  - services/cnf/cnfStorage.web.ts
  - utils/cnf/*.ts
  - components/settings/CnfDatasetControls.tsx
  - scripts/generate-cnf-dataset.js
  - data/cnfNutrients.json
  - database/services/FoodMicrosRepair.ts
  - utils/mgAsGrams.ts
  - database/services/FoundationFoodReplacement.ts
  - database/services/foundationFoodRecords.ts
  - database/foodReferences.ts
  - utils/foundationFoodSeed.ts
  - hooks/useFoods.ts
  - hooks/useUnifiedFoodSearch.ts
  - utils/externalFoodProduct.ts
  - utils/usdaMapper.ts
  - utils/localFoodPhoto.ts
tests:
  - database/services/__tests__/FoodAliasService.integration.test.ts
  - components/nutrition/__tests__/FoodAmountInput.dom.test.tsx
  - components/nutrition/__tests__/NamesYouUseSheet.dom.test.tsx
  - hooks/__tests__/useFoodAliases.test.ts
  - utils/__tests__/foodEditForm.test.ts
  - utils/__tests__/microCeilings.test.ts
  - database/services/__tests__/StoredMicrosRepair.integration.test.ts
  - database/services/__tests__/StoredMicrosRepairMilligrams.integration.test.ts
  - database/services/__tests__/StoredMicrosRepairOneXDiary.integration.test.ts
  - database/services/__tests__/StoredMicrosRepairWrites.integration.test.ts
  - utils/__tests__/oneXDiaryRepair.test.ts
  - components/modals/__tests__/EditFoodModal.dom.test.tsx
  - utils/rules/__tests__/nutrition.test.ts
  - database/services/__tests__/FoodPortionServiceUsage.test.ts
  - database/services/__tests__/FoodService.test.ts
  - database/services/__tests__/FoodDensityBackfill.integration.test.ts
  - database/services/__tests__/DuplicateFoodMerge.integration.test.ts
  - database/services/__tests__/FoundationFoodReplacement.integration.test.ts
  - database/services/__tests__/CatalogueTranslationService.test.ts
  - utils/__tests__/foodDisplayQuality.test.ts
  - utils/__tests__/carbsConvention.test.ts
  - utils/__tests__/foodDensity.test.ts
  - data/__tests__/foundationFoodCatalogue.test.ts
  - utils/cnf/__tests__/cnf.test.ts
  - services/cnf/__tests__/cnfCatalogueStore.test.ts
  - scripts/__tests__/cnfDataset.test.ts
  - data/__tests__/cnfDataset.test.ts
  - database/services/__tests__/FoodServiceCnf.integration.test.ts
  - constants/__tests__/foodSearchSources.test.ts
  - components/settings/__tests__/CnfDatasetControls.dom.test.tsx
  - components/modals/__tests__/CreateCustomFoodModal.dom.test.tsx
  - hooks/__tests__/useSuggestedFoods.test.ts
  - hooks/__tests__/useFoodPortions.test.ts
  - hooks/__tests__/useFoods.test.ts
  - hooks/__tests__/useUnifiedFoodSearch.test.ts
  - utils/__tests__/externalFoodProductNutrition.test.ts
  - utils/__tests__/externalFoodProductQuality.test.ts
  - utils/__tests__/openFoodFactsMapper.test.ts
  - utils/__tests__/usdaMapper.test.ts
tables: [foods, food_portions, food_food_portions, food_aliases]
settings: [food_search_source, include_fiber_in_carbs]
related: [food-logging, meals, nutrition-goals, settings, data-management]
runtime: [web]
---

# Food database

## Overview

Every food you log comes from one of five places: a search in Open Food Facts, USDA, the Canadian Nutrient File (downloaded once and searched offline), the Musclog barcode database, or your own database (custom foods and the built-in foundation foods). This page covers the database itself: how a food is named and described, how its portions and grams work, which quality badges it shows, and how carbs and fiber are counted. You use it when you search for a food, create one, or check why a value looks the way it does.

## Availability

- Platforms: Android, iOS and web, one code path (the Canadian Nutrient File is the same on all three; its download and offline store run on web too). Barcode scanning needs the camera, which is native-only (see [smart-camera](smart-camera.md)).
- Settings → Food and nutrition → "Food search sources" has separate switches for five sources: Open Food Facts, USDA, Musclog, and "Canadian Nutrient File" (`cnf`). Local foods are always available; turning all sources off limits search to local foods.
- Canadian Nutrient File needs no key. New installs in Canada start with it on; everyone else turns it on. When it is on but not downloaded, its switch row shows "Not downloaded yet" with a Download button, and a search shows a notice with a Download button. Once downloaded it is searched offline, in English and French (the app language picks the name shown, so a French app shows French names). It is not a barcode source.
- USDA needs an API key in the app build; its switch is unavailable without one. Musclog supplies barcode lookups only.
- No subscription is needed. Online search needs a network connection; local foods work offline.

## Sub-features

- Duplicated foods and portions get default names using the current app language.

- `search`: searches enabled text-search sources and local foods in one list (`FoodSearchModal`). Canadian Nutrient File results form their own "Canadian Nutrient File (n)" section and filter tab, shown first on devices whose region is Canada. Barcode lookups normalize between 12-digit UPC-A and leading-zero 13-digit EAN-13 representations, and logging an unedited Open Food Facts, USDA, Musclog, or CNF result reuses an existing matching local food instead of creating a duplicate.
- `duplicate-merge`: once per install (and again after restoring an older backup), a boot task (`DuplicateFoodMerge`) merges copies of one Open Food Facts, USDA or Musclog product that older versions saved on every log. Copies that differ in name, brand, numbers, or a description or photo you set stay separate. Diary entries, saved meals, saved-for-later items and remembered picks follow the kept copy (a favorite, else the oldest).
- `cnf-dataset`: the Canadian Nutrient File download, update and removal (`CnfDatasetControls`). Foods carry external id `cnf:<food code>`; a food's details show its household servings (for example "1 medium") and the credit line.
- `custom-food`: "Create custom food" (`CreateCustomFoodModal`) with name, barcode, macros and portions. Carbs can be typed as total or net, following the fiber setting. Closing it never asks: what was typed is kept as a draft. The next fresh form offers "Resume draft" or "Discard" for up to seven days. Saving clears it. Opened with a carried name it keeps no draft and asks before closing after a change.
- `portions`: named portion sizes (grams per portion) per food. Managed from Settings → Backups and data → Data management "Manage portions data" and picked in `PortionSizesPickerModal`.
- `serving-size`: For foods logged by weight, the unified `FoodAmountInput` starts in the account unit with optional volume units (ml, L, tsp, tbsp, cup, fl oz) and density entry; grams stay canonical. The weight and volume unit chips stay on one horizontally scrollable row, with a fade when more choices are offscreen. "Servings" appears when a portion is available. Settings → Food and nutrition → "Show grams and ounces" adds both "By grams" and "By oz". It defaults on for imperial and off for metric until changed.
- `quality-badges`: Nutri-Score, NOVA group and Eco-Score when the source provides them. A food without them shows no badge.
- `edit-food`: "Edit food" opens `EditFoodModal` (through `FoodEditHost` from the Food data list, and in full draft mode from `FoodMealTrackingDetailsModal` and `ScannedFoodDetailsModal`) with a food prefilled with its name, brand, barcode, description, photo, favorite, energy, macros, fiber and micronutrients; "Save changes" writes only what changed (`FoodService.updateFood` or `FoodMealTrackingActionService`) and does nothing when nothing changed. The serving basis (per 100 g or per serving) and the portion sizes are shown read-only ("The serving basis and portion sizes can't be changed after a food is created."). Closing after a change asks before discarding; an edit keeps no draft. External LLM and draft ingredient reviews use the same `EditFoodModal` in nutrition-only draft mode, without the catalogue-specific metadata or direct database update.
- `micronutrients`: in the create and edit forms each vitamin and mineral field names its unit (g, mg or mcg, `MICRO_DISPLAY_UNIT`); you type in that unit and the food stores grams. The food card's "Salt" row is sodium × 2.5.
- `aliases`: a food you picked for an AI-estimated ingredient is remembered under the ingredient's name (see Gotchas). "Names you use" (`NamesYouUseRow` in Edit food, `NamesYouUseSheet`) lists every name that points to the food, with a remove button per name and an "Add a name" field (up to 10 names per food, 40 characters each, limits in `data/rules/nutrition.json` → `foodAliases`). A name that already points to another food or saved meal asks "{name} already uses {item}. Replace?"; an empty, too long or duplicate name and a full list are reported under the field. A food counted per serving shows its names marked "Not used: this food is counted per serving, not by weight". Changes save at once; typed text asks before the sheet closes.
- `translate-foods`: Settings → Units and language → Localization → "Translate foods" renames the built-in foundation foods into the app language.

## User navigation

- Food tab (`/app/nutrition/food`) → the food search via the add-food action. The search sheet title is "What did you eat?" (`food.addFoodModal.title`).
- Create a food: from the search sheet, "Create custom food"; from food search, "Create food" or `Create "{name}"`. Opened with a searched name the form starts blank with that name.
- Food library and portions: Settings → Backups and data → Data management → "Manage portions data" (`settings.advancedSettings.managePortionsData`). The food library list is titled "Food library" (`food.manageFoodLibrary.title`) and supports query-backed name search (including localized foundation foods) and source / favorites filters (`DataLogFilterSheet`). Tapping a food opens its options and "Edit food" opens the Edit food form (for every stored food, whatever its source). The list is reached from Settings → Backups and data → Data management → "Manage food data".
- Food search sources: Settings → Food and nutrition → "Food search sources".
- Leave a sheet with its Close button or the header back action.

## User journeys

1. Search a food. Food tab → add food → type in the search box → results list the source, the name and the macros for 100 g or the portion. Tapping a result opens its details.
2. Change the search sources. Settings → Food and nutrition → "Food search sources" → switch sources on or off. Turn all off to search only local foods; Musclog is used for barcode lookup.
3. Create a custom food. Add food → "Create custom food" → "Food name" → enter macros under "Macronutrients" → "Save". The food is saved and listed in the search.
4. Choose a portion. With "Show grams and ounces" on, pick a quick portion, switch between "By grams" and "By oz", then switch back. The amount returns to the original weight and the nutrition totals stay the same.
5. Create a portion. Settings → Backups and data → Data management → "Manage portions data" → add a portion with a name and gram weight. It can then be picked for foods that use it.
6. Translate built-in foods. Settings → Units and language → Localization → "Translate foods" → confirm in the dialog. A snackbar reports "Foods translated: {{total}}", or "Foods are already in this language".
7. Empty search. With no match the list says "No foods yet" in the library or no results in the search.
8. Error. A failed search or network error shows the search error and keeps previous local results.
9. Edit a food. Settings → Backups and data → Data management → "Manage food data" → tap a food → "Edit food" → change a value → "Save changes". The library list shows the new name; the serving basis stays as it was.
10. Manage names. In Edit food → "Names you use" → type a name under "Add a name" → "Add". The row count goes up. Add a name another food already uses to get the "Replace?" question. Use a name's remove button to forget it.

## Programmatic interaction

- Route: `/app/nutrition/food`. Seed data first on a fresh profile (see the test data notes in the verification skill).
- `testID`s only on the names section: `names-you-use-row` (the row in Edit food and Edit meal), `names-you-use-input` (the field's wrapper) and `names-you-use-add` (the Add button). Elsewhere locate by visible text: "Add food", "Create custom food", "Food name", "Portion size", "Food search sources", "Translate foods", "Save changes".
- Existing automation: `tests/layoutAudit/routes.ts` lists the food route; no end-to-end test drives food search.

## Verification
- On a short screen, use the down arrow above the fixed buttons in the custom food and edit food forms to reach the end. Check that the arrow disappears there.

- After creating a custom food, `foods` has one new live row (`deleted_at` empty) with the name and macros entered; `food_portions` has a row per portion.
- Changing "Food search sources" writes the `food_search_source` setting; search and barcode lookups use enabled sources.
- After "Translate foods", names of built-in foods change, and foods you renamed keep their text.
- After saving Edit food, the `foods` row holds the new values and `updated_at` moved; carbs are stored as total including fiber whichever way they were typed. An untouched field keeps its exact stored value.
- After "Add" in Names you use, `food_aliases` gets one live row with `alias` (the normalized key), `food_id` and `display_name` (what you typed); after a remove its `deleted_at` is set. A name added for an old row has no `display_name` and shows its normalized key with a capital first letter.
- Quality badges appear only on foods whose source provides them.
- Typing 400 in "Sodium (mg)" stores `sodium: 0.4` in `micros_json`; reopening the form shows 400.
- Tests: `FoodAliasService.integration.test.ts` (remembered picks and the names section: add, remove, replace, limits, deleted food, archived meal, backup round trip), `NamesYouUseSheet.dom.test.tsx`, `useFoodAliases.test.ts`, `foodEditForm.test.ts` (edit-form mapping), `EditFoodModal.dom.test.tsx`, `CreateCustomFoodModal.dom.test.tsx`, `FoodPortionServiceUsage.test.ts`, `CatalogueTranslationService.test.ts`, `foodDisplayQuality.test.ts`, `carbsConvention.test.ts`, `foodDensity.test.ts`, `foundationFoodCatalogue.test.ts`. No test covers the search sheet UI.

## Implementation references

- Search and create: `components/modals/FoodSearchModal.tsx`, `CreateCustomFoodModal.tsx` (create), `EditFoodModal.tsx` (edit; the mapping is `utils/foodEditForm.ts`), both over the shared `FoodIdentityFields` and `FoodNutritionFields`, `components/cards/FoodSearchItemCard.tsx`.
- Names you use: `components/nutrition/NamesYouUse.tsx` (row plus sheet), `NamesYouUseRow.tsx`, `NamesYouUseSheet.tsx`, `hooks/useFoodAliases.ts`, and `FoodAliasService` (`listFor`, `add`, `remove`; `remember` for review picks). The sheet is a child of `NamesYouUse`, itself inside the edit modal.
- Portions: `database/services/FoodPortionService.ts`, `components/modals/PortionSizesPickerModal.tsx`, `CreateFoodPortionModal.tsx`, `components/nutrition/FoodAmountInput.tsx`.
- The food library in Data management uses `getFoodsPaginated` to match stored names and the English and localized foundation catalogue before paging. See [Data management](data-management.md).
- Data: `database/services/FoodService.ts` (`searchFoodsByTerms`, `createCustomFood`), `FoodAliasService.ts`, `CatalogueTranslationService.ts`, `FoodDensityBackfill.ts`.
- Built-in foods: `data/foundationFoodCatalogue.ts` (the one reader of localized foundation foods).
- Badges: `utils/foodDisplayQuality.ts` (normalized once per source by `utils/openFoodFactsMapper.ts` and `utils/musclogProduct.ts`).
- Carbs convention: `utils/carbsConvention.ts` (`totalCarbsForFoodSource`, `FOOD_SOURCE_CARBS_CONVENTION`).

## Gotchas

- Intended: a vitamin or mineral above the limit in `data/rules/nutrition.json` → `microCeilingPer100g` (per 100 g) is left out of a searched or scanned product, even when a concentrated supplement really holds that much.
- Intended: once after updating, `StoredMicrosRepair` removes the zeros the 1.x upgrade wrote on hand-typed foods, turns the sugar and fats of diary entries carried over from 1.x from eaten totals into per 100 g (only when the data shows they are totals), and fixes or drops impossible stored values, in foods, diary entries and saved-for-later items, all in one write (`docs/FIXES.md`).
- Intended: a search row without a brand is labelled by where the food came from: "Built-in food" for bundled foundation foods, "Imported food" for USDA, Canadian Nutrient File, Open Food Facts and Musclog API foods, and "Custom food" for the person's own and AI-estimated foods (`utils/foodOriginLabel.ts`). The "Your Foods" section header and the "My foods" filter are unchanged.
- Intended: in intuitive eating mode a search or recent-history row shows the brand under the name, or else the food's category or origin label, never the "per 100 g" line with its calories, and its macros read 0.
- Intended: in imperial units a search row's amount reads "per 3.5 oz" (one decimal), the same as the details screen (`utils/foodDescriptionAmount.ts`), not a rounded "per 4 oz".
- Intended: food carbs are stored as total carbs including fiber. Each source converts at ingestion; AI estimates and Musclog sources are treated as net and get fiber added; an AI label reading is judged from its printed energy, like Open Food Facts. See `utils/carbsConvention.ts`.
- Intended: a food saved from an AI label scan is an AI food (not an Open Food Facts one), and it takes the printed barcode only when no other food has it, so an earlier barcode food keeps winning the lookup.
- Intended: a foundation food's stored words may not be English. AI lists and meal matching read the English copy through `getEnglishFoundationFoodText`.
- Intended: on launch, a built-in food seeded with a branded product's numbers becomes the generic food its description names. One the person logged, put in a meal, favourited or edited keeps its content, and the generic food is added beside it unless it is already there.
- Intended: a generic built-in food keeps that product's id, so finding the online product by id skips it and saves the product as its own food.
- Intended: "Translate foods" never runs by itself. It renames only untouched rows and rows whose text matches a built-in copy; your own wording is kept.
- Intended: a remembered pick (`food_aliases`) is keyed by the normalized ingredient name, exact match only. "Fried rice" is not "rice". Deleting a food soft-deletes its picks.
- Intended: the 10-name limit applies to adding by hand only. A pick made in an estimate review always saves, so a food can hold more than 10 names; removing is always allowed. The original wording is kept in `display_name` (migration v46).
- Intended: a name points to one thing. Replacing moves the same row to the new food or meal; there is no inline rename (remove, then add).
- Observed: `DuplicateFoodMerge` repoints a merged copy's picks to the kept food without re-checking the 10-name limit.
- Intended: Canadian Nutrient File has no barcode lookup; it is searched by name only. The matching score favors whole words over prefixes and allows a match inside a word only for search terms of at least three characters.
- Intended: the dataset file is published on musclog.app (website deploy), so the download works only after that deploy.
- Intended: a nutrient a source does not state (Canadian Nutrient File, USDA, Open Food Facts, Musclog, an AI estimate) is left out, not 0; a stated 0 is kept. Fiber is the exception: it is always a number. Foods saved before 2026-12-27 had their invented zeros removed once at boot (`FoodMicrosRepair`), but vitamins lost at save time return only when the food is saved again.
- Intended: the Musclog barcode API states sodium in mg; the app stores grams. A sodium, potassium, calcium or cholesterol above what any food can hold is read as mg, both from Open Food Facts and once at boot for stored imported foods, diary entries and saved-for-later items (`StoredMicrosRepair`). This milligram rule never touches foods you typed yourself; only the impossible-value rule does.
- Intended: a logged Canadian Nutrient File food is saved like any other food, so it keeps working offline and after the dataset is removed.
- Observed: the portion manager is in Settings → Backups and data → Data management rather than next to the food it applies to.

## Verification status

- Source: inspected the search, create and portion modals, the food services and the carbs and badge utilities.
- Tests: service, utility and data tests exist for aliases, portions, translation, badges, carbs and densities; the names section and the edit mode of the create-food form have DOM tests; the search UI has no automated test. `FoodAmountInput.dom.test.tsx` covers weight entry, volume/density conversion, defaults, quick portions, ½×–2× meal multipliers and serving counts.
- Runtime: exercised 2026-12-21 on web. In Chromium, searched for Greek Yogurt, switched between grams, ounces and servings, and checked the same weight after switching back.
