---
id: food-database
title: Food database
summary: "Where foods come from (Open Food Facts, USDA, Musclog, your own) and how each is described: portions, quality badges, fiber-aware carbs, translated built-ins."
area: food
platforms: [android, ios, web]
status: shipped
keywords: [food search, food library, custom food, portion, serving, barcode, nutri-score, nova, eco-score, usda, open food facts]
routes: [/app/nutrition/food]
sources:
  - components/modals/FoodSearchModal.tsx
  - components/modals/BasicSettingsModal.tsx
  - components/modals/CreateCustomFoodModal.tsx
  - components/modals/CreateFoodPortionModal.tsx
  - components/modals/PortionSizesPickerModal.tsx
  - components/ServingSizeSelector.tsx
  - components/cards/FoodSearchItemCard.tsx
  - database/services/FoodService.ts
  - database/services/FoodPortionService.ts
  - database/services/FoodAliasService.ts
  - database/services/CatalogueTranslationService.ts
  - database/services/FoodDensityBackfill.ts
  - database/services/foodDensityUpdate.ts
  - data/foundationFoodCatalogue.ts
  - utils/foodDisplayQuality.ts
  - utils/carbsConvention.ts
  - utils/foodDensity.ts
  - utils/openFoodFactsMapper.ts
  - utils/musclogProduct.ts
  - utils/bundledText.ts
tests:
  - database/services/__tests__/FoodAliasService.integration.test.ts
  - database/services/__tests__/FoodPortionServiceUsage.test.ts
  - database/services/__tests__/FoodService.test.ts
  - database/services/__tests__/FoodDensityBackfill.integration.test.ts
  - database/services/__tests__/CatalogueTranslationService.test.ts
  - utils/__tests__/foodDisplayQuality.test.ts
  - utils/__tests__/carbsConvention.test.ts
  - utils/__tests__/foodDensity.test.ts
  - data/__tests__/foundationFoodCatalogue.test.ts
tables: [foods, food_portions, food_food_portions, food_aliases]
settings: [food_search_source, include_fiber_in_carbs]
related: [food-logging, meals, nutrition-goals, settings, data-management]
runtime: []
---

# Food database

## Overview

Every food you log comes from one of four places: a search in Open Food Facts, USDA, the Musclog barcode database, or your own database (custom foods and the built-in foundation foods). This page covers the database itself: how a food is named and described, how its portions and grams work, which quality badges it shows, and how carbs and fiber are counted. You use it when you search for a food, create one, or check why a value looks the way it does.

## Availability

- Platforms: Android, iOS and web, one code path. Barcode scanning needs the camera, which is native-only (see [smart-camera](smart-camera.md)).
- Food search source is set in Settings → Basic settings → "Food search source". The options are "All", "Open Food Facts", "USDA" and "Musclog", plus "None" ("Search only in your local database").
- The USDA option needs a USDA API key. Without one, the app falls back to Open Food Facts (`BasicSettingsModal` checks `hasUsdaApiKey`).
- No subscription is needed. Online search needs a network connection; "None" works offline.

## Sub-features

- `search`: searches the chosen source and your local foods in one list (`FoodSearchModal`).
- `custom-food`: "Create custom food" (`CreateCustomFoodModal`) with name, barcode, macros and portions. Carbs can be typed as total or net, following the fiber setting.
- `portions`: named portion sizes (grams per portion) per food. Managed from Settings → Data → Advanced "Manage portions data" and picked in `PortionSizesPickerModal`.
- `serving-size`: `ServingSizeSelector` shows a food's amount in grams or ounces, or as a portion count.
- `quality-badges`: Nutri-Score, NOVA group and Eco-Score when the source provides them. A food without them shows no badge.
- `aliases`: a food you picked for an AI-estimated ingredient is remembered under the ingredient's name (see Gotchas).
- `translate-foods`: Settings → Profile and units → Localization → "Translate foods" renames the built-in foundation foods into the app language.

## User navigation

- Food tab (`/app/nutrition/food`) → the food search via the add-food action. The search sheet title is "What did you eat?" (`food.addFoodModal.title`).
- Create a food: from the search sheet, "Create custom food".
- Food library and portions: Settings → Data → Advanced → "Manage portions data" (`settings.advancedSettings.managePortionsData`). The food library list is titled "Food library" (`food.manageFoodLibrary.title`).
- Food search source: Settings → Basic settings → "Food search source".
- Leave a sheet with its Close button or the header back action.

## User journeys

1. Search a food. Food tab → add food → type in the search box → results list the source, the name and the macros for 100 g or the portion. Tapping a result opens its details.
2. Change the search source. Settings → Basic settings → "Food search source" → choose "Musclog" → go back to the food search. Results now come only from that source. Choosing "None" shows only your own foods.
3. Create a custom food. Add food → "Create custom food" → "Food name" → enter macros under "Macronutrients" → "Save". The food is saved and listed in the search.
4. Choose a portion. A food with portions shows "Portion size" in its details. Pick a portion; the amount updates in grams.
5. Create a portion. Settings → Data → Advanced → "Manage portions data" → add a portion with a name and gram weight. It can then be picked for foods that use it.
6. Translate built-in foods. Settings → Profile and units → Localization → "Translate foods" → confirm in the dialog. A snackbar reports "Foods translated: {{total}}", or "Foods are already in this language".
7. Empty search. With no match the list says "No foods yet" in the library or no results in the search.
8. Error. A failed search or network error shows the search error and keeps previous local results.

## Programmatic interaction

- Route: `/app/nutrition/food`. Seed data first on a fresh profile (see the test data notes in the verification skill).
- No `testID` attributes in these components. Locate by visible text: "Add food", "Create custom food", "Food name", "Portion size", "Food search source", "Translate foods".
- Existing automation: `tests/layoutAudit/routes.ts` lists the food route; no end-to-end test drives food search.

## Verification

- After creating a custom food, `foods` has one new live row (`deleted_at` empty) with the name and macros entered; `food_portions` has a row per portion.
- Changing "Food search source" writes the `food_search_source` setting; the search then lists only the chosen source (check the result sources visually).
- After "Translate foods", names of built-in foods change, and foods you renamed keep their text.
- Quality badges appear only on foods whose source provides them.
- Tests: `FoodAliasService.integration.test.ts` (remembered picks), `FoodPortionServiceUsage.test.ts`, `CatalogueTranslationService.test.ts`, `foodDisplayQuality.test.ts`, `carbsConvention.test.ts`, `foodDensity.test.ts`, `foundationFoodCatalogue.test.ts`. No test covers the search sheet UI.

## Implementation references

- Search and create: `components/modals/FoodSearchModal.tsx`, `CreateCustomFoodModal.tsx`, `components/cards/FoodSearchItemCard.tsx`.
- Portions: `database/services/FoodPortionService.ts`, `components/modals/PortionSizesPickerModal.tsx`, `CreateFoodPortionModal.tsx`, `components/ServingSizeSelector.tsx`.
- Data: `database/services/FoodService.ts` (`searchFoodsByTerms`, `createCustomFood`), `FoodAliasService.ts`, `CatalogueTranslationService.ts`, `FoodDensityBackfill.ts`.
- Built-in foods: `data/foundationFoodCatalogue.ts` (the one reader of localized foundation foods).
- Badges: `utils/foodDisplayQuality.ts` (normalized once per source by `utils/openFoodFactsMapper.ts` and `utils/musclogProduct.ts`).
- Carbs convention: `utils/carbsConvention.ts` (`totalCarbsForFoodSource`, `FOOD_SOURCE_CARBS_CONVENTION`).

## Gotchas

- Intended: food carbs are stored as total carbs including fiber. Each source converts at ingestion; AI and Musclog sources are treated as net and get fiber added. See `utils/carbsConvention.ts`.
- Intended: a foundation food's stored words may not be English. AI lists and meal matching read the English copy through `getEnglishFoundationFoodText`.
- Intended: "Translate foods" never runs by itself. It renames only untouched rows and rows whose text matches a built-in copy; your own wording is kept.
- Intended: a remembered pick (`food_aliases`) is keyed by the normalized ingredient name, exact match only. "Fried rice" is not "rice". Deleting a food soft-deletes its picks.
- Observed: the USDA option silently falls back to Open Food Facts when no USDA key is set; the search screen does not say so.
- Observed: the portion manager is in Settings → Data → Advanced rather than next to the food it applies to.

## Verification status

- Source: inspected the search, create and portion modals, the food services and the carbs and badge utilities.
- Tests: service, utility and data tests exist for aliases, portions, translation, badges, carbs and densities; the search UI has no automated test.
- Runtime: not exercised.
