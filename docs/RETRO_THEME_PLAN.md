# Retro theme plan: a Memphis skin for Musclog

Status: P0 to P5 shipped, P6 and P7 in progress (written 2026-12-11, updated 2026-12-12). An active plan (see "Keep documentation in sync" in `AGENTS.md`):
update the status table as phases ship, fold the lasting rules into `AGENTS.md` (Theme) and `docs/DESIGN_SKINS.md`,
move the library review into `docs/RESEARCH.md`, and delete this file when it is done.

## Why

The brief: an optional **Retro** theme in the spirit of Memphis design and neo-brutalism
([Memphi UI](https://www.memphi.dev/) is the visual reference), so Musclog feels like a playful retro video game and
still works as an everyday fitness and nutrition tracker.

- Dark ground, vibrant contrasting colours, thick outlines, bold type.
- Hard, coloured offset **plates** instead of soft shadows; asymmetric, angular cards and buttons.
- Squiggles, triangles, halftone dots and spark dashes; sticker-like icons and badges; tactile presses.
- The twelve Memphi colours (table below) and nothing else, apart from tints mixed from them.

Constraints: no other theme changes by a pixel; the theme is consistent across the whole app (dialogs, inputs, charts,
cards, buttons, bottom navigation); accessible, readable and fast; Android, iOS and web; no unnecessary dependencies;
decoration is reusable and never interactive; no screen-specific styling hacks.

A recolour cannot do this. Today a theme is colour only: radii live in `platework/theme/shape` and are shared by every theme,
`cardSurface.ts` carries no shadow, `deslopGuards.test.ts` forbids halos, and no font is loaded. So the work has two
parts: a palette (colour, exists for every theme) and a **skin** (shape, outline, plate, decoration, type, motion; new).

| Colour       | Hex       | Role in Retro                                                              |
| ------------ | --------- | -------------------------------------------------------------------------- |
| Light green  | `#99e885` | Brand fill (primary buttons, selection); the `primary` tone                |
| Green        | `#00995e` | `brandDeep`                                                                |
| Red          | `#fd5a46` | `statusError`                                                              |
| Pink         | `#fb7da8` | `statusRose`; plate behind cyan and orange surfaces                        |
| Magenta      | `#fe90e8` | `statusPink`                                                               |
| Orange       | `#ffc567` | `statusWarning`; the `orange` tone                                         |
| Yellow       | `#f7cb46` | `statusAmber`; the `yellow` tone                                           |
| Blue         | `#058cd7` | `statusInfo`                                                               |
| Purple       | `#552cb7` | Plate behind lime, yellow and pink surfaces; the one fill that takes white |
| Light cyan   | `#c0f7fe` | The `cyan` tone                                                            |
| Light yellow | `#ffdc8b` | The `paper` tone (mixed towards white)                                     |
| Black        | `#000000` | Ink on every fill but purple, and every outline                            |

Derived from them with `mixHex` or by lightening (never new hues): `brandBright`, `brandPale`, `brandSurface`,
`statusIndigo`, a lightened purple for `statusPurple` (the swatch itself is under 4.5:1 on the dark ground) and the
dark purple `surfaceAccent`.

## What was found

### The references (reviewed 2026-12-11)

| Reference              | Licence                | What it is                                             | Verdict                                                                               |
| ---------------------- | ---------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| Memphi UI              | none in the repository | Web design language and components                     | Visual reference only: no licence means no copying                                    |
| Primo Brutality        | MIT                    | React Native components in one neo-brutalist look      | Not adopted: a parallel component set that ignores themes                             |
| RN Neo                 | MIT                    | React Native components, offset shadow via `boxShadow` | Not adopted: `boxShadow` needs Android 9+ and we ship minSdk 26 (Android 8); one look |
| React Native Reusables | MIT                    | shadcn-style NativeWind components over rn-primitives  | Not adopted: Button, Card and dialogs already exist and are themed                    |
| RN Primitives          | MIT                    | Unstyled accessible behaviours                         | Not adopted: we have those components; adopting means rewriting them                  |

Every library hard-codes one look, so using one would mean a second component set next to ours and a second source of
truth for colour. The decision is to adopt none and build a small skin layer on our own theme components.

Measured while checking NativeWind (4.2.7): a literal class `box-shadow: 4px 4px 0 0 #000` compiled to `shadowColor` and
`shadowRadius: 0` with the offset dropped; the `var()` form passes `boxShadow` through but needs React Native's
`boxShadow` (Android 9+). **A hard offset shadow cannot be a class on every platform we ship, so the plate is a drawn
layer.**

### The codebase

- The theme pipeline is `theme.registry.js` (merges each theme file's palette) → `platework/theme/tokens` (semantic tree, CSS variables) →
  `theme.ts` (`createTheme`, `THEMES`) → `ThemeContext` → `useTheme`. Nothing in it describes geometry.
- The shared seams carry the volume: `GenericCard` (80 importers), `Button` and `Button.web` (240), `TextInput` (79),
  `Chip` (48), `ScrollableChipRow`, `ActionButton`, `NavigationMenu` and `NavBarCenterButton`, `BottomPopUp` and the four dialog
  components, `ScreenHeader`, about 24 chart files with `.web` twins.
- Hand-rolled surfaces exist and must be found in the sweep: 216 `rounded-card`, 391 `rounded-control`, 144
  `bg-bg-card`, 195 files with a raw `Pressable` or `TouchableOpacity`, only 3 `StyleSheet.create`.
- Guards that stay as they are: no coloured shadows (`shadowColor` only `theme.colors.shadow` or `text.onAccent`),
  `cardSurface.ts` may not contain "shadow", no weight above bold, no negative tracking, `withRepeat` and
  `LinearGradient` allowlists, buttons sized by `getButtonMetrics`.

## Decisions

1. **A theme is a palette plus a skin.** The skin is plain numbers in `platework/theme/skin` (CommonJS, like `platework/theme/shape`),
   exposed as `useTheme().skin`. Every theme has one; `flat` is today's app with every number zero, and only
   a theme file's `isPlated` selects the plated geometry. Components read numbers and enums (`isPlated(skin)`), never a theme id, so a
   second skin later is data.
2. **No library.** See above. Nothing is added to `package.json` for the skin.
3. **The plate is a real layer, not a shadow.** A sibling `View` (rect tier) or a path in the same SVG (slab tier),
   offset down and right, with the wrapper padded by the offset so the parent's layout never moves when the face
   presses. It works on Android 8, on angular shapes and on web alike, and it does not touch the halo guard because no
   shadow style exists.
4. **Two surface tiers.** `rect`: Views only (a rounded rectangle with a border plus a plate View), used for anything that
   repeats in a list. `slab`: one `react-native-svg` path from a pure, deterministic generator (chamfered corners,
   parallelogram slant, a seeded wobble), used for hero cards, sheets, dialogs and buttons. A screen shows at most about
   a dozen slabs; a rect stands in until the slab's width is measured. The flat skin renders today's plain `View` and
   nothing else.
5. **The brand fill stays in palette.** `#99e885` is the primary fill and its tints are mixed from it; the lime and lilac
   in the reference screenshots are not copied.
6. **Bright surfaces carry their own ink.** Black on every swatch except purple (white). The Daily Summary card gained
   `colorfulCard.ink` and `inkSecondary`, equal to the text ink on every other theme; `platework/theme/audit` checks the card in
   its own ink and the skin test checks AA on every tone.
7. **Radii and border widths stay global.** Retro keeps today's radii (`tag` 4 … `sheet` 16); the angular look comes from
   the slab path, not from a second radius scale, and there is no global border-width variable (dividers share the
   `border` class). So `tailwind.config.js` and the Tailwind token map do not change.
8. **One display face, for headings and hero numerals only.** Rubik ExtraBold Italic (SIL OFL), 207 KB, against
   Montserrat's 348 KB; both were rendered with Polish, Turkish, Russian, German, French, Italian and Spanish text and
   cover every glyph. It is loaded lazily with `expo-font` only while the memphis skin is active (no prebuild), falls back
   to the system bold italic until it arrives, and the flat skin returns no font style at all. The licence text goes
   next to the font like `assets/fonts/manrope`. Body text, inputs and numbers in tables keep the system font.
9. **The website draws the skin too.** It is plain HTML, so it does not use `components/skin/` (only `DecorLayer` on
   the home hero and closing block): one generated stylesheet (`components/website/retroSkinCss.ts`), scoped to
   `<html data-skin="memphis">`, styles the `site-*` role classes the pages carry. Widgets read palette snapshots and
   need nothing.
10. **Motion is tactile but never looping.** A press moves the face by the plate offset (Reanimated, instant under
    reduced motion); decoration is static; no `withRepeat`.

### Rule changes this plan makes (approved 2026-12-11)

- `AGENTS.md` (Theme): the sentence "A theme carries no component-level presentation flags" gives way to the skin rule:
  a theme may carry a skin, which is geometry as numbers; components never branch on a theme id; palette-only themes use
  `flat`; Retro-only literals (the swatches) live in `platework/theme/skin`, not in components.
- `docs/DESIGN_SKINS.md` covers the numbers above, the two tiers, the plate rule, decoration and type rules, and the website exception.
- `components/__tests__/deslopGuards.test.ts`: every ceiling stays where it is. Files under `components/skin/` get a
  named, reasoned allowlist for the few things the skin legitimately needs (an outline, an offset layer, the display
  family), and a new guard fails on `themeId ===` or a theme id string in a component.

## Architecture

### Tokens and theme (shipped in P1)

The tokens, theme files, plated skins and `components/skin/` have since moved to the `platework` package
([Design system](DESIGN.md#the-platework-package)); the paths below are the ones they had before.

| File                           | Role                                                                                                          |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `theme/color`                  | The one copy of the colour helpers (`addOpacityToHex`, `mixHex`, `contrastRatio`, `legibleOn`, `readableInk`) |
| `theme/skin`                   | The `flat` and `memphis` skins, `MEMPHIS_SWATCHES`, `MEMPHIS_TONES` (fill, ink, softer ink, plate)            |
| Theme files                    | `isPlated` and `hasBackground` on the Retro theme files; `theme.registry.js` `skinIdOf(themeId)`              |
| `theme/tokens`                 | `colorfulCard.ink` and `inkSecondary`                                                                         |
| `theme/audit`                  | The summary card checked in its own ink                                                                       |
| `platework/src/theme/skin`     | `Skin` type, `resolveSkin`, `isPlated`, `plateOffsetFor`; `Theme.skin` in `theme.ts`                          |
| `utils/__tests__/skin.test.ts` | The seven existing themes keep an all-zero skin; Retro's numbers; AA ink on every tone                        |

| Skin number                    | flat | memphis          | Meaning                                                 |
| ------------------------------ | ---- | ---------------- | ------------------------------------------------------- |
| `outline` regular / strong     | 0    | 2 / 3            | Outline width in px; colour is the ink swatch           |
| `plateOffset` sm / md / lg     | 0    | 4 / 6 / 8        | Plate offset down and right in px                       |
| `cut` chamfer / slant / jitter | 0    | 12 / 8 / 3       | Corner cut, parallelogram slant and seeded wobble in px |
| `pressTravel`                  | 0    | 1                | Share of the plate offset the face travels when pressed |
| `decorDensity`                 | 0    | 1                | 0 draws no decoration at all                            |
| `displayFont`                  | none | Rubik 800 italic | Headings and hero numerals only                         |

### Components (`components/skin/`, P2)

- `SkinSurface`: plate, face, outline, content, in that order. Rect and slab tiers; the flat skin returns a plain `View`.
  Content is inset by at least the chamfer and jitter so text never meets a cut corner at any language or text size.
- `buildSlabPath`: pure and deterministic (a seed hashed to a small PRNG), stroke inset by half the width,
  `strokeLinejoin="round"`; tested for the same path for the same seed, containment and monotone inset.
- `usePressTravel`: Reanimated press state for the face; instant under `useReducedMotion()`.
- Decoration primitives `Squiggle`, `Triangle`, `Halftone`, `Sparks`, `Stairs`, each one static `Svg` marked decorative
  with `DECORATIVE_SVG_PROPS` and `pointerEvents="none"`, colours passed in from the skin's tones. `DecorLayer` places
  them in a card's corners behind the content and returns nothing when `decorDensity` is 0.
- `Sticker` (an icon on an outlined, plated chip) and `StickerText` (a hero numeral with an outline, at most a few per
  screen), and the display-font loader.
- A gallery route, `/app/test/retro`, shows every primitive in every tone and state, guarded like the other test routes.

### Where it plugs in (shared components only)

| Seam                  | Files                                                                            | Phase |
| --------------------- | -------------------------------------------------------------------------------- | ----- |
| Buttons               | `Button`, `Button.web`, `buttonMetrics.ts`                                       | P3    |
| Chips, tabs, segments | `Chip`, `ScrollableChipRow`, `SegmentedControl`                                  | P3    |
| Inputs and toggles    | `TextInput`, `NumericTextField`, `ToggleInput`                                   | P3    |
| Rows and headers      | `ListRow`, `ScreenHeader`, `SectionLabel`                                        | P3    |
| Bottom bar            | `NavigationMenu`, `NavBarCenterButton` (the camera becomes a coin)               | P3    |
| Cards                 | `GenericCard`, `cardSurface.ts`                                                  | P4    |
| Sheets and dialogs    | `BottomPopUp`, `CenteredModal`, `FullScreenModal`, `ConfirmationModal`, snackbar | P4    |
| Hero surfaces         | Daily Summary, Weekly Review card, Today card, `ActionButton` and Home tiles     | P5    |
| Charts                | `chartConstants.ts` and about 24 chart files with `.web` twins                   | P5    |

Screens do not change; only the shared components do, plus decoration presets on the hero surfaces.

## Phases

### P0 Spikes (done)

- [x] Font: Rubik 800 italic chosen over Montserrat (size, glyph coverage in the app's scripts).
- [x] Plate approach decided from the NativeWind and `boxShadow` findings above.
- [ ] The slab-path prototype moves into P2, where it is built for real with its tests.

### P1 Tokens, palette and rules

- [x] The colour and skin helpers (now `platework/theme/color` and `platework/theme/skin`), `skinIdOf`,
      `platework/src/theme/skin`, `Theme.skin`.
- [x] The dark Retro palette; the summary card's ink tokens and audit; Loggy's greens; the palette audit passes.
- [x] `utils/__tests__/skin.test.ts`.
- [ ] `AGENTS.md`, `docs/DESIGN.md`, `docs/DESIGN_SKINS.md` and `README.md` for the skin rule and the dark Retro.
- [ ] `deslopGuards` scoped allowlist for `components/skin/`, and the theme-id guard.
- [ ] The ten locale descriptions of Retro (the first draft described a light theme).
- [ ] Regenerate the Game Boy palette (`npm run gb:gen-themes`).

### P2 Skin primitives and the gallery

- [ ] `buildSlabPath` and its tests; `SkinSurface`; `usePressTravel`.
- [ ] Decoration primitives and `DecorLayer` (delegated to `worker-lite` with a tight brief), `Sticker`, `StickerText`.
- [ ] The display font: `assets/fonts/rubik/` in `platework` with its OFL text, lazy load, third-party notices.
- [ ] `/app/test/retro`; measure about a dozen slabs on a low-end Android before P3 starts.

### P3 Controls and the bottom bar

- [ ] Buttons (both platforms), chips, tabs, segments, inputs, toggles, rows, headers.
- [ ] `NavigationMenu` and the camera coin; touch targets stay 44 pt or more.

### P4 Cards, sheets and dialogs

- [ ] `GenericCard` variants, bottom sheets, the four dialogs, snackbar.

### P5 Hero screens and charts

- [ ] Home (Daily Summary, Today, action tiles), Workouts, Food, Progress, the rest bar, Weekly Review card.
- [ ] Charts: palette from the skin tones, outlines on bars and dots; Skia and SVG twins stay in step.

### P6 Sweep

- [ ] Screenshots with `MUSCLOG_SCREENSHOT_THEME=kinetic-retro` on every main screen and the modal fixture.
- [ ] `npm run layout:audit` over all ten locales (Russian and German at large text are the stress cases).
- [ ] Convert hand-rolled surfaces that still show flat in the screenshots to the shared components.
- [ ] Frame-rate and memory check against the same screens in Depth.

### P7 Finish

- [ ] Regenerate theme icon backgrounds, Loggy artwork and the Game Boy palette; run `npm run prebuild` once, revert the
      unrelated iOS churn, restore `android/play` and `ios/appstore`, patch the alternate-icon names in the project file.
- [x] Website draws the skin; `docs/CURRENT_FEATURES.md`, the feature map pages for appearance settings and the website.
- [ ] `npm run check-translations`, `check-locale-consistency`, `typecheck`, `lint:eslint`, `prettier --check`.

## Safeguards

- **Other themes stay identical.** `skin.test.ts` pins that all seven existing skins are all zeros; each skin-aware
  component carries a test that the flat skin renders the same nodes as before.
- **Contrast.** The palette audit (AA ink on every surface, fill and tone, legends distinguishable) runs in
  `platework`'s Jest (`themeAudit.test.ts`); white ink on purple is the only inversion.
- **Performance.** No SVG in virtualized rows, a budget of about a dozen slabs per screen, no loops, no per-frame
  re-render; measured in P2 and again in P6.
- **Accessibility.** Decoration is hidden from assistive technology and takes no touches; touch targets do not shrink
  with the cut; reduced motion makes presses instant; the display face never carries body copy.
- **No leaks.** A guard fails on a theme id compared in a component; Retro-only literals live in `platework/theme/skin`.

## Orchestration

Following `AGENTS.md`: this plan is run by a Sonnet session, which may spawn `worker-lite` only. Mechanical, well
specified pieces are delegated (decoration primitives and their tests, per-component integration recipes once the
`SkinSurface` API is fixed, docs wording given verbatim); the skin token model, `SkinSurface`, the slab generator and
every diff review stay with the orchestrator. Workers never stage, commit or run the whole suite; the final report ends
with one line per subtask (`delegated` or `kept`) and a `Feature Map:` line.

## Risks

| Risk                                                   | Mitigation                                                                               |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| SVG slabs slow lists or low-end Android                | Rect tier in lists, slab budget, measured in P2 and P6                                   |
| Long translations or large text break a chamfered slab | Content inset by the cut, `isCrampedLayout` rules apply, layout audit in all ten locales |
| Display font flashes or fails to load                  | System bold italic fallback; the flat skin never loads it                                |
| White-on-purple or tint contrast regress               | AA check on every tone and in `check-palette`                                            |
| A hand-rolled surface stays flat and looks unfinished  | P6 sweep with screenshots; convert to the shared component, never style it inline        |
| Native icons and Game Boy palette lag the palette      | Regenerated once, in P7                                                                  |

## Status

| Phase | What                            | Status                                                                                                                           |
| ----- | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| P0    | Spikes                          | Done 2026-12-11                                                                                                                  |
| P1    | Tokens, palette, rules          | Done 2026-12-11                                                                                                                  |
| P2    | Skin primitives and gallery     | Done 2026-12-11                                                                                                                  |
| P3    | Controls and bottom bar         | Done 2026-12-12: buttons, chips, tabs, segments, every field (`FieldSurface`), toggles, rows, headers, bar                       |
| P4    | Cards, sheets, dialogs          | Done 2026-12-12                                                                                                                  |
| P5    | Hero screens and charts         | Done 2026-12-12; native Skia bars and pie slices get tone fills without outlines (Victory Native)                                |
| P6    | Sweep, audit, performance       | In progress: Home, Settings and field screens looked at in a browser; layout audit and device run open                           |
| P7    | Icons, native, docs, validation | Docs, feature map and memphis launcher icon done; website showcase image `public/images/themes/kinetic-retro.webp` still missing |
