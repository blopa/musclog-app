# Feature file format

One Markdown page per user-facing feature in [features](features/). The page starts with frontmatter that tools check, then ten fixed sections written for an agent that has never seen Musclog. `npm run check-feature-map` enforces everything below that can be enforced; the rest is judgment.

## Frontmatter

```yaml
---
id: food-diary # kebab-case, equals the file name without .md
title: Food diary
summary: One sentence, at most 160 characters, said the way a user would say it.
area: food # shell | food | workouts | body | ai | integrations | system | website | journeys
platforms: [android, ios, web] # where the feature exists, from source evidence
status: shipped # shipped | gated | experimental | dev-only
keywords: [calories, macros] # optional: words a person or agent would search for
gates: [isAiConfigured] # optional: flags, settings or permissions that hide it
routes: [/app/nutrition/food] # optional: must resolve to an app route or website route
sources: [app/app/(tabs)/nutrition/food.tsx, components/nutrition/] # required
tests: [components/nutrition/__tests__/foodDiaryLayout.test.ts] # optional
testIds: [food-selection-bar] # optional: literal testID values that exist in source
settings: [food_diary_compact] # optional: setting keys that exist in constants/settings.ts
tables: [nutrition_logs] # optional: tables that exist in the database schema
related: [food-logging] # optional: other feature ids
runtime: [] # platforms on which someone actually drove it; [] unless you did
---
```

Rules the validator applies:

- `sources` and `tests` entries are repository paths, a directory with a trailing `/`, or globs (`*`, `**`, `?`). Each must match at least one file. A path with `(group)` or `[param]` segments is literal.
- **List what implements this feature, not what it merely uses.** Shared building blocks (`components/theme/`, `context/`, `constants/settings.ts`, `MasterLayout`, `BottomPopUp`, `FullScreenModal`, `GenericEditModal`, formatters, `database/schema.ts`) are not sources. A file claimed by more than five features is treated as shared infrastructure by the impact tool, so claiming it everywhere makes it useless. Prefer specific files; claim a directory only when the whole directory belongs to the feature.
- `runtime` may list a platform only if the Runtime line of Verification status names the date it was exercised.
- Quote a `summary` or `title` that contains a colon (`summary: "Plans: weekly or rotating"`); an unquoted one is invalid YAML.
- `settings` takes the string value of a `*_SETTING_TYPE` constant in `constants/settings.ts` (for example `food_diary_compact`), never the constant's name or a storage key from elsewhere.
- `testIds` is for values that exist as `testID`/`data-testid` strings in source. If the screen has none, say so in Programmatic interaction and leave the field out.

## Sections

All ten, in this order. Write `Not applicable: <reason>` instead of leaving one empty.

1. **Overview**: what it does and why a person uses it.
2. **Availability**: platforms (with the source evidence, such as a `.web.tsx` sibling or a `Platform.OS` branch), permissions, flags, settings that hide it, subscription or provider requirements, experimental status.
3. **Sub-features**: short ids with one line each. Modes, variants and options that change what a person sees.
4. **User navigation**: how a person discovers and reaches it, every alternative entry point, the visible names of screens, buttons and sheets (copy from `lang/locales/en-us/`), deep links, and how to leave.
5. **User journeys**: numbered, step by step, with the expected result of each. Include cancel, empty state, error and recovery paths where they exist.
6. **Programmatic interaction**: the route, stable ids, accessible names, existing fixtures and automation, and the app state required. Say so when there are no test ids. Never invent a selector, command or fixture.
7. **Verification**: what to observe to know it works: visible result, the database change (table and what changed), persistence after reload or restart, offline behavior, platform differences, error handling, and which existing automated test covers which part.
8. **Implementation references**: source files, hooks, services, models, native modules and tests, as repository paths in backticks. No line numbers.
9. **Gotchas**: edge cases, dependencies and traps. Mark each as `Intended:` behavior, `Observed:` behavior you saw but are not sure is intended, or `Bug:` when `docs/FIXES.md`, a test or the code shows it is wrong. Never present a bug as intended behavior.
10. **Verification status**: exactly three bullets, `- Source:`, `- Tests:`, `- Runtime:`. Source says what you read. Tests names what exists and what it does not cover. Runtime says `not exercised` or, only if someone really drove it, the platform, the date (`YYYY-MM-DD`) and how.

## Investigating a feature

Start from the user's side and work inward, and trust source over any document, because documents drift.

1. `components/navigation/navDestinations.ts`, `components/modals/UserMenuModal.tsx` and the route files under `app/app/` show how a screen is reached.
2. Visible words live in `lang/locales/en-us/<namespace>.json`; search by a key you see in the component.
3. Owners of behavior: the screen's imports, then `hooks/`, `services/` and `database/services/`.
4. Platform differences: `*.web.tsx`, `*.ios.ts`, `*.android.ts` siblings, `Platform.OS`, `isAvailableAsync`, and the platform-parity notes in `AGENTS.md`.
5. Tests: `git ls-files | grep -i <name>`; read the test titles to learn what is pinned.
6. `AGENTS.md` has long behavior notes per feature (search it, do not read it whole) and `docs/CURRENT_FEATURES.md` lists features in product words. Use them to find things, then confirm in source. Drop any claim you cannot confirm.
7. Settings keys are the `*_SETTING_TYPE` values in `constants/settings.ts`; tables are the `tableSchema` names in `database/schema.ts`.

Keep a page between 70 and 150 lines and under 14 KB. If a feature needs more, split it into two pages and link them through `related`.

## After writing

```bash
node scripts/feature-map.js check --only <your-ids>   # structure, paths, routes, settings, tables, links
npm run feature-map:index                              # regenerate the index in features/README.md
npm run check-feature-map                              # the whole map
```

Never edit the index block by hand and never hand-write a runtime claim. Updating a page is part of the code change that made it stale; see `docs/FEATURE_MAP.md`.
