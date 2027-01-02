# Musclog — Design System

The app uses a high-contrast performance aesthetic built from near-neutral surfaces, vivid actions,
restrained supporting color, and dense data displays. `theme.registry.js` is the theme catalogue;
`platework/theme/tokens` and `theme.ts` derive the two runtime representations from it. This document
describes how to use them.

## The `platework` package

The palettes, tokens, skins and shared controls live in [`platework`](https://github.com/blopa/platework),
a separate library that other apps can use. Musclog installs it from git, pinned to a release tag in `package.json`.

- **The library draws the plated look only.** Import its controls, skin pieces and helpers from
  `platework/src/…` itself; no app file only re-exports them. A piece belongs there when it draws only from its
  props and any app could use it. What stays here needs the app: native windows (`Modal`), food icons
  (`IconPicker`), Loggy, the charts (they would bring Skia and Victory into the library) and one-screen layouts.
- **The shells are split: the library draws them, the app gives them their behaviour.** Screens use the app's
  component, never the drawing under it:

  | Here                    | Drawn by `platework`                       | What stays here                                                            |
  | ----------------------- | ------------------------------------------ | -------------------------------------------------------------------------- |
  | `ScreenHeader`          | `HeaderBar`                                | where back goes, root or pushed, what an app lock hides                    |
  | `FullScreenModal`       | `ModalHeader`, `ModalFooter`               | the window, safe areas, keyboard, swipe back, the footer's measured height |
  | `BottomPopUp`           | `SheetSurface`, `SheetGrip`, `SheetHeader` | the window, backdrop, drag to dismiss, keyboard lift                       |
  | `CenteredModal`         | `CenteredDialog`                           | the window and backdrop                                                    |
  | `ConfirmationModal`     | `ConfirmationDialog`                       | the window, backdrop, haptic, closing after confirm                        |
  | `DatePickerModal`       | `CalendarMonth`, `MonthYearPicker`         | dates, locale, limits, what a marked day means                             |
  | `SnackbarHost`          | `Snackbar`                                 | which message shows, for how long, and in which window                     |
  | `NavigationMenu`        | `NavBar`, `NavBarItem`                     | the destinations, badges and what a tap does                               |
  | `CenterNavControl`      | `NavBarCenterButton`                       | camera or voice, and the hold gesture                                      |
  | `BottomPopUpMenu`       | `MenuList`                                 | the sheet, and closing it before the tap runs                              |
  | `EmptyStateCard`        | `EmptyStateCard`                           | Loggy in place of the icon                                                 |
  | `QuickSetupProgressBar` | `StepProgressBar`                          | the translated step label                                                  |

- **The library holds the flat look and the app turns it on.** `platework/src/flat/` holds one drawing per
  component, or per part of one (`'TextInput.Box'`), registered by name in `flat/flatOverrides.ts`, which does not
  compile while a replaceable part of the library has no flat drawing. While the skin is flat, `themeConfig.ts`
  passes them to the library as `overrides`, so they are drawn wherever the library draws that component. One
  override is the app's and holds in both looks: `ChipScroller` scrolls with gesture-handler's `ScrollView`, except
  on iOS (`components/theme/chipRowScrollView.ts`).
- **Picker faces, the theme crossfade and web theming are the library's too.** `TimePicker` and `HeightPicker` are
  the faces inside `TimePickerModal` and `HeightPickerModal`; the app keeps the sheet, its footer and the draft.
  `platework/src/transition/` crossfades a theme change. `platework/src/web/` paints the document, mirrors the
  choice in `localStorage` and builds the pre-paint script, which `utils/themeMirror.ts` and
  `utils/themePrepaint.ts` only configure.
- **What the library cannot know goes in through `themeConfig.ts`:** translated labels, haptics, number formats, the
  font loader and where a font that fails to load is reported.
- **A test lives with the drawing it checks.** What the library does by itself, both looks included, is tested in
  `platework` (`__tests__/`, run by its own CI). The tests here cover what the app passes in.
- **To change a plated control or a palette,** edit `platework`, push and tag it, then run
  `npm install "platework@github:blopa/platework#<tag>"` here. To try it before pushing, with both
  repositories side by side: `npm install --no-save --install-links ../platework`.
- The guard tests in `components/__tests__/` read the installed library's source too.
- `theme.registry.js` and `widgets/widgetSnapshot.ts` reach the library by relative path (`node_modules/platework/…`).
  Expo's widget layout bundler follows relative imports only and empties every package import, so a package name
  there breaks the native widget builds (`npm run check-widget-bundles`).

## Theme status

Nine named palettes ship. New installs and first website visits start on Scope with the plated skin and
background pattern. Six are dark: Kinetic Depth (emerald, what System means on a dark device), Kinetic Shock
(pink), Kinetic Volt (electric yellow), Kinetic Varia (orange), Scope (`kinetic-scope`, lime) and
Retro Dark (`kinetic-retro`, light green with a dark purple accent surface, drawn with the Memphis skin
described in [Skins](DESIGN_SKINS.md)). Three are light: Kinetic Light (emerald), Kinetic Blush (raspberry) and
Retro Light (`kinetic-retro-light`, deep green with a lilac accent surface and the Memphis skin).

**A theme's identity lives in its brand and status colours, not in its surfaces.** Every theme starts
from the neutral base of its mode (`themes/base-dark.json` or `base-light.json` in `platework`, which each theme file extends): grey
surfaces and hairline with no cast of any hue, neutral ink, and near-black or near-white contrast
between them. A theme adds one accent, its shades, its status hues and `surfaceAccent`, the one
surface that stays tinted. Tinting every surface spreads the brand across the whole screen at low
strength and leaves the accent nothing to stand out against. There is one accent shade for actions
and selection (`brandPrimary`); a theme does not add a second, near-identical one.

Users choose one of them, or System, under Settings → Appearance and home → Appearance. System resolves to
Kinetic Light or Kinetic Depth from the device's light/dark setting. The preference is stored in the
settings table, so writing that row re-themes the app.

Both halves of the styling system follow that choice:

- React components read dynamic tokens through `useTheme()` or `useThemeContext()`.
- NativeWind `className` colors resolve to CSS custom properties. `ThemeProvider` publishes the
  selected named palette's variable set on its root View (and on `:root` for web portals), while
  NativeWind's binary color scheme remains responsible only for `dark:` variants. The light/dark
  defaults in `tailwind.config.js` cover pre-provider rendering.

Avoid direct imports of `theme` in interactive components; the local ESLint rule enforces the
preferred access pattern.

### Skins

See [Skins](DESIGN_SKINS.md) for the theme file format, plated components, patterned backgrounds and checks for a new theme.

### Surfaces that do not follow the theme

Some surfaces are not the app's background: a camera viewfinder, a photo, or a scrim over either.
The camera viewfinder follows the user's selected theme for its accents (frame corners, scan line,
active mode tab) but not for its surfaces: it once pinned Kinetic Depth, which ignored the choice, and
following the theme outright puts near-black icons on the live preview in the light palettes. Chrome that
sits on the preview therefore uses fixed tokens (`text.alwaysWhite`, `overlay.alwaysWhite*`,
`background.scrim*`), never `text.primary`, `background.primary`, `neutralWash` or `ink*`, which flip with
the palette. A surface that truly must pin a palette wraps in `ThemeScope` from
`context/ThemeContext.tsx`, which changes the context value and NativeWind variables together; do not
add a second forced-theme context or hand-pick a parallel set of tokens. The held center button's
overlay (`NavOverlayFrame`: hold-to-talk and the camera's hold menu) is the same kind of surface: the fixed `background.scrim90` with
`text.alwaysWhite` ink on the scrim. Flat skins use the theme's accent on the waveform and the
microphone it leaves lit, plus the lock target once the sliding finger is halfway there (and the
error color on the cancel hint as it slides down), the camera menu's microphone (always accent, as
the thing swiping up does) and the side target a sideways swipe is taking. Every swipe the button
takes is written on that overlay: a gesture nobody can see is not offered.

Retro gives the camera hold menu a paper title slab and uses outlined, offset gesture keys for the
microphone, lock and sideways targets. The recording display is a dark slab with square cyan level
bars and live captions.

Loggy is the other such surface, in part. His outline, cream, tan, coral, sky and gold are fixed,
like a photo, but his three greens follow the theme (`constants/loggyTheme.js`: a pink theme draws a
pink log, Volt a golden one), so on an ordinary themed surface he matches the screen he is on. A
surface built around him cannot let the green move: a pink log on the coral poster would disappear,
and a green one on an emerald or rose brand fill already did. So anything built around him takes
its ground from `LOGGY_PALETTE` (`constants/loggyPalette.ts`, the artwork's own colors) instead of
the theme, and draws him `appearance="classic"` (the green he was drawn in): the year story's
posters and the share image. The Home offer is an ordinary themed card (`bg-bg-card`, accent
`Button`) that only carries a Loggy, so he follows the theme there. `POSTER_GROUNDS` lists each
ground with the ink, highlight, mark and track drawn on it, and is held to AA in
`constants/__tests__/loggyPalette.test.ts`. Keep it to those surfaces: the chrome around a poster
(header, progress, buttons) still follows the theme.

Food in his hands is not him: the lettuce in the salad bowl and on the fork is drawn in fixed
greens (`s19`–`s21` of `palette.css`), so it stays a salad in every theme. The same goes for the
iron of the `iron` pose (the Musclog Iron Loggy: dumbbell overhead, hand on hip, VIP rosette, an
"IRON" kettlebell): its dumbbell and kettlebell use the fixed iron greys `s22`–`s25`.

The Daily Summary card is an ordinary card with an ordinary ink (`text.primary`, `text.secondary`).
Its three tokens are `colorfulCard.background` (the card surface with the brand washed in by the
mode's `cardWash`: faint on dark, none on light, where a wash turns muddy), `colorfulCard.track`
(the unfilled part of its progress bars) and `colorfulCard.panel` (the inset behind the weekly
averages). The component must not derive any of this from `themeMode`.
`utils/__tests__/dailySummaryCardTheme.test.ts` and `platework/theme/audit` hold the fill to its brand hue
and both inks to AA on it.

### Role tokens

A few primaries keep their job across themes instead of their lightness, and reading them by name is
what keeps a theme switch from inverting something that should not move:

| Token                                      | Job                                                  |
| ------------------------------------------ | ---------------------------------------------------- |
| `text.onAccent` / `inkOnAccent`            | Ink printed on a solid brand or status fill          |
| `shadow` / `scrimBase`                     | Backdrops, camera scrims, drop shadows — dark always |
| `background.alwaysWhite`                   | Fixed-white fills: slider and switch thumbs          |
| `text.alwaysWhite`, `overlay.alwaysWhite*` | Ink over a photo or camera preview                   |
| `background.separatorLight`                | Image placeholder and separator fill                 |

The `ink` Tailwind color is the on-surface ink at an alpha — `border-ink/10`, `bg-ink/5`. Use it for
hairlines and washes instead of a literal `border-white/10`, which only reads on a dark ground.

## Color

A palette is a short list of primaries grouped by role rather than by hue name: surfaces, three
text steps, five brand colours and eight status hues, defined once in `theme.registry.js`. Everything
else (the semantic token tree, Tailwind colours, CSS variables, the runtime theme map and the
`ThemeId` union) is derived from that catalogue, so adding a theme cannot silently omit one styling
path. Anything softer than a primary is derived too. **A filled box is opaque**: the accent and
status tints are `mixHex` blends over the card (`theme.colors.tint.primary10`, the `bg-tint-*`
classes), never an opacity modifier or an `ink5` wash, because a skin's background art shows through
anything see-through and the box reads as unfinished (`components/__tests__/opaqueFillsGuard.test.ts`).
`addOpacityToHex` is for what has to show what is under it: chart areas, camera and photo overlays,
scrims. A new hex value in a palette should be rare and deliberate, and
a semantic token exists only while something reads it.

### Core surfaces

Surfaces form a four-step tonal ladder plus two tinted branches. Each step of the ladder is at least
1.09x contrast from the one below it, which is the point at which a layer edge is actually visible
without a border. The ladder inverts between themes: elevation moves _away_ from the base, which is
lighter on dark and darker on light.

| Role           | Token                                       | Dark themes | Light themes |
| -------------- | ------------------------------------------- | ----------- | ------------ |
| App background | `background.primary` / `surfaceBase`        | `#0a0a0a`   | `#fcfcfc`    |
| Card           | `background.card` / `surfaceCard`           | `#131313`   | `#f1f1f1`    |
| Elevated card  | `background.cardElevated` / `surfaceRaised` | `#1e1e1e`   | `#e5e5e5`    |
| Tinted surface | `background.tint` / `surfaceTint`           | `#181818`   | `#ececec`    |
| Hairline       | `border.dashed` / `borderHairline`          | `#2a2a2a`   | `#cacaca`    |
| Primary text   | `text.primary` / `textPrimary`              | `#efefef`   | `#0a0a0a`    |

| Role           | Token                             | Depth     | Light     | Shock     | Volt      | Blush     | Varia     | Scope     | Retro Dark | Retro Light |
| -------------- | --------------------------------- | --------- | --------- | --------- | --------- | --------- | --------- | --------- | ---------- | ----------- |
| Primary action | `accent.primary` / `brandPrimary` | `#34d399` | `#047857` | `#f472b6` | `#facc15` | `#c2185b` | `#fb923c` | `#c8f736` | `#99e885`  | `#086747`   |
| Accent surface | `border.accent` / `surfaceAccent` | `#10261d` | `#d1eee0` | `#2b1220` | `#292208` | `#f6d5e3` | `#2b1a0c` | `#1f260f` | `#21143f`  | `#e9dffb`   |

The tinted surface is a grey close to the card, so a control that must show against a card, such as a
switch's off track, uses the hairline instead.

Accents get _darker_ on light, not lighter: every brand and status hue in the light palette clears
4.5:1 as text on `surfaceBase` and `surfaceCard`, and carries white ink at 4.5:1 or better when it is
used as a solid fill. Copying a dark-theme accent into the light palette is the mistake that makes an
emerald button vanish.

Use semantic theme paths rather than copying these hex values. Raw values are listed only to make
the visual direction explicit.

### Naming

A semantic key names the **role** it resolves to, never a hue. With one palette `status.emerald`
was harmless; with five it was a lie — the same key is emerald on Kinetic Depth and pink on Kinetic
Shock. So the tree reads `status.brandBright`, `text.tertiary`, `background.scrim30`,
`overlay.ink70`, and a key like `status.teal400` or `background.gray800` should not come back. The
one exception is `avatar.*` / `avatarBg.*`, which are keyed by the persisted `AvatarColor` enum
rather than by palette role.

The rules live in `platework/theme/audit`, once. It fails if a hue-named token swings more than 40 degrees
of hue between themes — exactly how `status.emerald` went wrong — and it enforces the color rules
below. In the `platework` repository, `npm run check-palette` prints the report and its
`__tests__/themeAudit.test.ts` asserts the same functions in CI, so the report and the gate
cannot drift apart.

### Text contrast

The three text steps all clear WCAG AA on every surface that carries body copy — `background.primary`,
`.card`, `.cardElevated` and `.tint` — in all themes: `text.primary` at 14:1 or better,
`text.secondary` at 5.9:1, and `text.tertiary` at 4.5:1. `text.tertiary` is the floor — do not
introduce a dimmer neutral for label or caption text.

The accent surface is the exception. It is the one tinted surface, built for borders and image wells,
and `text.tertiary` falls below AA on it in some dark themes (4.24:1 on Scope). **So the accent
surface takes `text.primary` or `text.secondary` ink only** — both clear 4.5:1 on it in every theme.

A handful of saturated accents (`accent.tertiary`, `status.indigo`, `rose.brand`) sit between 3:1
and 4.5:1 on the darker surfaces. They are fine for icons, chart series, borders and large type,
which need 3:1, but should not be used for body copy.

### Functional color

- The active palette's brand hue (emerald, pink, or yellow): primary actions, completion, positive progress.
- Red/rose: destructive actions and errors.
- Amber/orange: warnings, energy, and attention without failure semantics.
- Blue/teal: information, hydration, and secondary data.
- Indigo/violet: supporting series, recovery, and AI accents.

Macro colors must remain stable across cards and charts:

- Protein: indigo.
- Digestible carbs: the palette's brand hue.
- Fat: amber.
- Fiber: pink.

Do not rely on color alone for status. Pair it with a label, icon, pattern, or value, and maintain at
least WCAG AA contrast for normal text.

## Typography

App headings and display text use solid `text.primary` ink across all themes, including Workouts,
Notes, Health Connect onboarding, workout summaries, and rest-complete messages. Do not use
gradient-filled glyphs.

The app uses the platform's system font. It was weighed against a display or monospaced face for
the numbers and rejected: tabular figures (below) give the system font the alignment a monospace
would, without bundling a font or a second voice. The token scale is:

| Token       |  Size | Typical use                                                         |
| ----------- | ----: | ------------------------------------------------------------------- |
| `xxs`       |    10 | Badges and dense chart labels; the floor, nothing smaller           |
| `xs`        |    12 | Captions, metadata, stat labels                                     |
| `sm`        |    14 | Supporting text, controls, chip and button labels                   |
| `base`      |    16 | Body text, inputs, list-row and card titles                         |
| `lg`        |    18 | Section headings, pushed-screen and modal titles                    |
| `xl`        |    20 | The title of a record (a food, a past workout)                      |
| `2xl`–`4xl` | 24–36 | Root-screen titles (`2xl`) and the one figure a card exists to show |
| `5xl`+      |   48+ | Only the hero number of a dedicated input or timer                  |

**Roles, not sizes.** A page title is `text-2xl font-bold` (root) or `text-lg font-semibold`
(pushed, and every modal shell's title). A section heading inside a screen or modal is
`text-lg font-semibold` — the old `text-2xl font-bold` section heading competed with the page
title. A card or list-row title is `text-base`, semibold on a card and medium in a grouped list.

**The weight ladder stops at bold.** 400 for body, 500 for labels, list rows and unselected
options, 600 for titles, buttons and emphasis, 700 only for page titles and display figures.
`font-black`/`font-extrabold` (800/900) are gone, and text at `xs`–`base` is at most semibold — a
row of bold 12pt microtext was the densest source of visual noise. **No negative tracking**:
`tracking-tight(er)` and `letterSpacing.tight` squeezed every large number and title, which reads as
a template; the system font is already spaced for its size. `deslopGuards.test.ts` (Phase 10) holds
all three at zero.

**Numbers are tabular** (`tabular-nums`, or `fontVariant: ['tabular-nums']` in a style) wherever
they line up or change in place: stat strips, the set table, macro rows, card figures and every
clock. A countdown in proportional figures shifts sideways every second; the rest and work timers
are guarded.

**Labels are sentence case.** A small heading above a group of content is `SectionLabel`
(`text-sm font-semibold text-text-secondary`, optional `tone="accent"` for the one live-state label
on a screen, optional icon). An onboarding question over a set of options is `QuestionLabel`
(`SectionLabel size="question"`: large, bold, primary ink, the display font on a skin that has one),
so it is not outranked by the cards under it. Tracked all-caps is reserved for unit and weekday abbreviations;
everything else — eyebrows, column headers, badges, button labels, menu titles — is sentence case
with no letter-spacing, in the copy as well as the classes (`"DATA PORTABILITY"` is now
`"Data portability"`). Units are lowercase: `kcal`, not `Kcal` or `KCAL`. Sentence-case labels are
wider than tracked caps in Russian and Dutch, so let them wrap rather than truncate.
`deslopGuards.test.ts` holds `uppercase`, wide `tracking-*` and all-caps en-us copy at zero.

Use large numeric type for the one value a card is meant to communicate. Preserve readable labels
and units; a large number without context is not a useful hierarchy.

## Spacing, shape, and touch

Spacing follows a 4-point base scale: 4, 8, 12, 16, 20, 24, 32, and 48. Use
`theme.spacing.padding`, `.gap`, and `.margin` instead of introducing near-duplicate literals.
Screens are compact: a 16pt side inset, 16pt between the blocks of a screen, 24pt before a new
section, 8pt between a section heading and its content, 8pt between controls in a row.

Onboarding content uses a 24-point horizontal inset (`px-6`). In cycle setup, keep the
horizontal inset and top padding on an inner `View` inside `KeyboardAwareScrollView`,
so the heading and every form section align with the bottom action button on web and native.
The shared cycle setup form leaves 12 points (`mt-3`) between the unknown-cycle-length
option and the cycle/period numeric inputs.

**Radii are named by role**, once, in `platework/theme/shape`, which the library's Tailwind preset and
`createTheme` both read:

| Role      | px  | Class             | For                                                                |
| --------- | --- | ----------------- | ------------------------------------------------------------------ |
| `tag`     | 4   | `rounded-tag`     | Status badges ("Ready to review", "Set 2 of 3"), skeleton bars     |
| `inner`   | 6   | `rounded-inner`   | Something inset a few points inside a control (keeps curves equal) |
| `control` | 8   | `rounded-control` | Buttons, inputs, chips, filter tabs, list rows, tiles, icon wells  |
| `card`    | 12  | `rounded-card`    | Cards, list groups, dialogs, callouts and info panels              |
| `sheet`   | 16  | `rounded-t-sheet` | The top corners of a bottom sheet                                  |
| `full`    | —   | `rounded-full`    | Circles only: avatars, dots, round FABs, thin progress tracks      |

They are pixels on purpose. Tailwind's size-named radii are rem-based and NativeWind resolves `rem`
to 14 on native and 16 on web, so `rounded-2xl` used to be 14 on a phone and 16 in a browser. App
code uses only the role classes (`deslopGuards.test.ts`, Phase 10); the size names remain for the
website. In a style object read `theme.borderRadius.control`/`.card`/…; the old size keys
(`md`, `lg`, …) are aliases onto the roles for existing call sites. A pill — `rounded-full` on
something with text in it — is not part of the language: chips, segments and badges are
rectangles with restrained corners.

Borders are 1pt hairlines (`border-ink/10`, `background.ink5` on cards); surfaces separate by tonal
layering before outlines, and outlines before shadows. A shadow is for something that floats over
content (text over the camera), never for a card, button or segmented track. The snackbar floats
too, but it is the inverted surface, which separates it without one.

Interactive mobile controls need an effective target of at least 44×44 points, preferably 48×48.
Dense controls may draw smaller and pad their hit area with `hitSlop` (`Chip` and filter tabs draw
36pt, `IconButton sm` 36pt, a segment 40pt, each padded to 44–48). Expand targets with internal
padding or `hitSlop`; on iOS, negative margins and out-of-bounds `hitSlop` can be clipped by the
parent; see `docs/FIXES.md`.

`MenuButton` draws a 32pt box at `sm` and `md` (the glyph stays 16–20pt), `ShowMoreButton` and the
inline date and time chips are 44pt tall through their own box, and a heading row that holds one
drops its bottom margin because the 44pt row already leaves the gap under the title.

**A label never spills out of its box.** Text that can be wider than its slot is held to it, by
the layout and not by hoping the copy is short (the layout audit found each of these at large text
or in Spanish):

- A tab label is one line (`numberOfLines={1}`) and written to fit a fifth of the bar: es-ES says
  "Entrenos", not "Entrenamientos", which ran under the neighbouring tab and the camera button.
- A home tile (`ActionButton`) and a stat card figure (`StatCard`) shrink their longest word to the
  width they measured, through `platework/src/utils/fitText`, because react-native-web ignores
  `adjustsFontSizeToFit`. A tile drops its icon (decorative; the label names the action) before the
  label would fall under 13pt, and no label goes under 10pt; native text is sized against the OS
  font scale.
- A row of figures wraps (`flex-wrap`, `gap-x-3 gap-y-0.5`): the food and meal cards' kcal and
  macro rows, a workout card's three stats (no dot separators, which would end up at the end of a
  line) and the summary card's `131,9/180g`, whose goal drops under the value instead of running
  into the next column. A workout name takes two lines before it is cut.
- A grouped `ListRow` subtitle wraps rather than ending in an ellipsis: it is the explanation.
- A settings toggle (`ToggleInput`) keeps its icon, text and switch on one row while the longest
  word of its label or description fits beside the switch. Otherwise the switch drops under the
  text, right-aligned, so the text has the whole row ("Supplementherinneringen",
  "редактирование"); an icon is dropped when cramped or when the word needs its room, and only
  then does the type shrink, never below 12pt. A navigation row (`SettingsCard`) drops its icon
  the same way and then shrinks its title to 14pt at the smallest, keeping the chevron.
- A table with a header (the past workout's sets table) sizes each column from its own longest
  header word and shares what is left, rather than five equal columns that overlap their
  neighbours in Russian or Dutch; the header type may shrink to 10pt. A header too long for its
  column (reps in reserve) shows its abbreviation and keeps the full wording as the accessibility
  label.
- A card that lists records with a leading icon tile (the Food, Meal, Exercise, Metric and Goal
  data modals) drops the tile when cramped; the name and the figures it carried are the content.
- A title with a control or a timestamp beside it (a notification's "Start now" and its age, the
  Create set header and its bodyweight switch, a chart card's range picker, a pair of footer
  buttons) is a wrapping row: the control moves under the title rather than over it or off the
  card.
- The food diary's four quick actions (`FoodQuickActions`) share a row only while each gets
  `QUICK_ACTION_MIN_WIDTH` (150pt) multiplied by the font scale, and stack full width otherwise, so
  a label never breaks mid-word in a half-width button.

- Fitting internals: `layoutToggleRow`, `layoutIconRow` and `layoutActionLabel` (`platework/src/utils/fitText`) are
  three rung lists over one picker (`pickRung`: the first layout whose room holds the longest word, the
  last one shrinking the type), and `insetWidth` takes a box's own padding off its measured width.
  `OptionsSelector` drops its icon-glyph tile when cramped; a photo stays.
- Web charts shift their edge x labels by `X_AXIS_LABEL_EDGE_MARGIN_WEB` (a margin on a centred item moves
  it by half of itself), and `LineChart` pads its right and top by the last point's radius so the end dot
  is not cut in half.

## One flow per goal

What a person wants to do has one screen, however they got there. In December 2026 the app had two
meal creators, three AI food reviews (one with no portion selector), a food editor per screen and
four ways to accept a workout plan (one a blind confirm dialog, one a preview that only counted
exercises), plus three sets of date presets and three body fat ranges. The copies had drifted: a
feature or a check existed on one path only, and some fields were collected and never saved.

- **Start from the goal, not from where the data comes from.** A new way in (AI, voice, camera,
  file, link, share, import, onboarding) converts its data to what the existing flow takes and opens
  that flow.
- **Search first**: the table below, the Feature Map pages and Storybook (`npm run storybook:web`).
- **Extend, never copy.** What the flow lacks is added to it (a prop, such as `EditFoodModal`'s
  `mode="draft"`), so every way in gets it.
- **One owner** for each limit, preset list, option list and field order.
- **A form saves every field it shows**, with a test that the value reaches the database.
- **What the person did not type is reviewed and editable before it is saved.** A confirm dialog is
  not a review.
- **A replacement deletes the old flow**, with its fixtures, stories, tests and locale keys.
- **After changing a flow, open it from every way in**, empty and error states included.

`components/__tests__/sharedReviewGuard.test.ts` enforces the review rule for AI estimates, imports
and plans: it lists every file that may make or save them, and the review each one opens. A new way in
adds itself there with its review. Saving without one is a `withoutReview` entry with its reason. A
new save or estimate function joins the list, or the test cannot see it.

| Goal                                            | Use                                                                                                         |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Review AI-estimated food before logging it      | `components/modals/LogMealModal.tsx` (`components/__tests__/aiFoodReviewParity.test.ts`)                    |
| Review several meals before logging them        | `components/modals/FoodDayReviewModal.tsx` (a meal opens `EditMealModal`)                                   |
| List AI-estimated foods and open one            | `components/nutrition/IngredientReviewList.tsx`, `components/modals/DraftIngredientDetailsModal.tsx`        |
| Choose an amount of food                        | `components/nutrition/FoodAmountInput.tsx`                                                                  |
| Choose meal type, date and time for a log       | `components/nutrition/DiaryLogFields.tsx` (order: amount, meal type, date, time)                            |
| Offer or add a meal type                        | `components/nutrition/mealTypeOptions.ts`                                                                   |
| Edit a food's information                       | `components/modals/EditFoodModal.tsx`                                                                       |
| Build a meal                                    | `components/modals/CreateMealModal.tsx`                                                                     |
| Review a workout plan before saving it          | `components/planReview/PlanReview.tsx` (`components/modals/WorkoutPlanReviewModal.tsx` for a prepared plan) |
| Review a meal plan before saving it             | `components/modals/MealPlanReviewModal.tsx`                                                                 |
| Edit an exercise's sets or progression, swap it | `components/modals/EditTemplateExerciseModal.tsx`                                                           |
| Pick or create an exercise                      | `components/modals/exercisePicker/`                                                                         |
| Preview something received from another phone   | `components/optical/ShareImportPanel.tsx`                                                                   |
| Review a meal received from another phone       | `components/optical/MealShareReview.tsx` (edits through `utils/share/mealShareReview.ts`)                   |
| Review a food or a day received from a phone    | `components/optical/FoodShareReview.tsx`, `components/optical/NutritionDayShareReview.tsx`                  |
| Hand off to ChatGPT or Claude and read it back  | `hooks/useExternalAssistantImport.ts`, `components/externalAssistant/ExternalAssistantHandoff.tsx`          |
| Turn on an AI provider                          | `hooks/useAiConsentGate.ts`, `components/modals/AiProviderConsentModal.tsx`                                 |
| Enter a height or body measurement              | `components/BodyMeasureInput.tsx`                                                                           |
| Bound a body value                              | `utils/bodyLimits.ts`                                                                                       |
| Choose a history period                         | `utils/historyPeriod.ts`                                                                                    |
| Confirm a destructive step                      | `components/modals/ConfirmationModal.tsx`                                                                   |
| Ask before losing typed work                    | `hooks/useDiscardGuard.ts`                                                                                  |

## Components

### Buttons

- Primary: a flat `accent.primary` fill (`variant="accent"`, the default) with `text.onAccent`.
  `gradientCta` still marks the ONE primary action of a screen (a screen that would show two
  demotes the second to `accent`), but it is drawn flat like `accent`: every button is flat, so
  hierarchy comes from fill versus outline, not from a gradient. Buttons carry no shadow or glow,
  and their labels are never letter-spaced (tracking made "Scan Barcode" wrap).
- Sizes are fixed heights from one table, `platework/src/components/buttonMetrics`, which `Button.tsx`
  and `Button.web.tsx` both read (they used to carry two copies that had drifted): `xs` 36 (dense
  rows only), `sm` 44, `md` 48, `lg` 52, `xl` 56, all semibold on the control radius. Outline
  and secondary buttons draw a 1pt border. The web button's label is a react-native-web
  `Text`, because a `<button>` does not inherit the page font. Selected options in a list signal selection with the 2px accent border and a check, not a
  halo. Every segmented control variant marks its selected segment with a solid `accent.primary`
  fill and `text.onAccent`, and `text.secondary` for unselected options. A segment icon that changes colour uses the
  render-function form, `(selected) => …`, with those two inks — a static accent icon vanishes on
  the selected fill.
- Every button is on the control radius (8); see the radius table under Spacing, shape, and touch.
  Android buttons show a ripple bounded to the button (see Press feedback on Android).
- One primary action per screen. When a screen has a hero (the Workouts screen's Today card), the
  cards below it use their standard, secondary treatment rather than a second filled button.
- Secondary: low-emphasis surface or outline treatment.
- Destructive: red/rose and explicit action copy.
- Cycle period actions ("My period started" / "ended") use `Button`'s `rose` / `roseOutline`
  variants: the brand rose without `discard`'s destructive meaning. They were hand-rolled
  `TouchableOpacity`s before.
- Disabled: visually subdued and non-interactive; never communicate disabled state by opacity alone
  when the label would become unreadable.

#### One icon per action

The same action draws the same icon on every screen.

| Action                                     | Icon (lucide)                                                   |
| ------------------------------------------ | --------------------------------------------------------------- |
| Scan a barcode                             | `ScanBarcode`                                                   |
| Let the camera decide, or receive by light | `ScanLine`                                                      |
| Send to another phone as QR codes          | `QrCode`                                                        |
| Edit                                       | `Pencil` (`Edit*`, `SquarePen`, `PencilLine` are ESLint errors) |
| Delete                                     | `Trash2`                                                        |
| Share                                      | `Share2`                                                        |
| Pick a photo from the gallery              | `ImagePlus` (`Camera` only when the camera opens)               |
| Replace or swap one item for another       | `Repeat`                                                        |
| Create a food                              | `Plus`                                                          |
| Try again                                  | `RefreshCw`                                                     |
| Clear a picked value                       | `X`                                                             |

Use the shared components under `components/theme/` before adding a local button or input style.
Every pressable should cover its visible surface and provide feedback through state, haptics where
appropriate, or both. Pick by what the control is, not by how it looks today:

| Control                                                                 | Component                                                                    |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Labeled action (primary, secondary, outline, destructive)               | `Button`                                                                     |
| Text-only secondary action ("Show all", "Edit goal", a quiet "Discard") | `TextButton` (`tone`: `accent` / `danger` / `muted`)                         |
| Icon-only action (steppers, prev/next, back, more, remove ×)            | `IconButton` (`filled` / `elevated` / `ghost`; `header`; `media` on a photo) |
| One choice among several, or a compact action pill                      | `Chip` (`outline` for choices, `solid` for actions and the weekday picker)   |
| A row that opens something (history entry, sheet action, rule summary)  | `ListRow` (`card` / `filled`; `grouped` inside a `ListGroup`)                |
| A list of settings, menu items or destinations                          | `ListGroup` of `ListRow variant="grouped"` (or `SettingsCard` rows)          |
| A small heading above a group of content                                | `SectionLabel`                                                               |
| A screen's title, back button and header actions                        | `ScreenHeader` (see Screen headers)                                          |
| Two to five mutually exclusive options shown side by side               | `SegmentedControl` — one form per screen (see below)                         |
| A number the user types, kept as their own text                         | `NumericTextField` (`hero` / `field` / `cell`)                               |
| A number the control owns (portion, plate weight)                       | `StepperInput` / `StepperInlineInput`                                        |
| A search box or any labeled text field                                  | `TextInput` (`label=""` + a `Search` icon for search); never a raw input     |

#### Chip rows: scroll or wrap

What the person can pick decides the layout:

| Chips                                                                               | Layout                                                                                   |
| ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Pick one (meal type, unit, rep ceiling, a single filter, "Add food to")             | One line that scrolls sideways: `ChipScroller`, or `ScrollableChipRow` for a row of tabs |
| Pick several (tags, equipment, symptoms)                                            | Wraps (`flex-row flex-wrap`), each chip `role="checkbox"`                                |
| Pick one from a short scale where the whole range matters (pain 0–10, the weekdays) | Wraps                                                                                    |
| Separate controls, each doing its own thing (rest −15 / +15 / Skip)                 | Wraps, `role="button"`                                                                   |

A scrolling row costs one line however long the list or the translation gets, shows that more is
hidden with a fade at the edge, and brings the selected chip into view (`ChipScroller` does this from
the `selected` prop, so the chips are its direct children; a fragment or a wrapper component hides
them from it). Several-pick chips wrap because people compare the options and check what they already
chose, which a hidden chip defeats. When such a list gets too tall, fold the rarer choices behind a
"More" control (the cycle day's symptoms) instead of scrolling it.

Grids (the icon picker), one-per-line options that carry an explanation, and `SegmentedControl` are not
chip rows. The single-choice half follows the applied-filter patterns on phones that
[Baymard](https://baymard.com/research-articles/how-to-design-applied-filters) describes (a scrolling
row works when hidden items are signalled); wrapping the several-pick rows is our judgment, not
something we found tested.

`components/__tests__/chipRowLayoutGuard.test.ts` fails on a new wrapping row of pick-one chips. A row
that should wrap goes into its list with the reason. It only sees `<Chip>` written inside its row with no
`button` role, so a chip that picks through a tap, a hand-built pill or a chip rendered by a helper is
on the reviewer.

**`SegmentedControl`: full width or `pill`, never both on one screen.** (`pill` names the compact form; it is drawn on the control radius like the full-width track, not as a capsule.) The full-width variants
(`elevated`, `outline`, `gradient` differ only in their track) are for a choice that switches what
a screen shows or is the main field of a form or sheet. `pill` is for a choice that sits inline
beside other content (the workout session's view toggle), where it hugs its options, or a
secondary preference in a list of settings (every choice in the notification settings), where it
takes `fullWidth` so it lines up with the cards and toggles around it — a hugging pill there
leaves a ragged right edge. The notification settings once mixed four
pills with one full-width control, which looked like a view switcher and made the same kind of
choice read as two different controls. Every variant is a `radiogroup` of `radio`s for screen
readers.

A raw `Pressable` is right only for a composite surface that is itself the control — a card, a table
cell (the set table's number, previous and check cells), a thumbnail, a radio card that hosts its own
fields (`ProgressionRuleEditor`), a row whose whole surface toggles a panel (`RestTimerBar`,
`GuidanceSummary`) — never for something one of these already draws. `components/__tests__/themeControls.test.ts`
lists the screens that have been moved onto them.

**Lists are grouped, not a card per row.** `ListGroup` is one `card`-radius (12) surface holding rows
separated by hairlines, with an optional `SectionLabel` title above and footer text below; the rows
draw no surface of their own. A row's icon is naked (20px, `text.secondary`): no tinted square or
circle behind it, and no per-row color — the rainbow of chips the menus used to carry encoded
nothing. The picked choice of a picker (`selected`) is loud: a light `accent.primary` fill, a
semibold title, the icon in `accent.primary` and a solid check badge. Plated, the row fills with the
primary tone, its sticker and round check turn yellow, and the other choices' stickers go neutral
(the dark tone) so only the pick carries colour. The icon turns `accent.primary` only there, and
`status.error` on a destructive row, which also moves to the end of the list. **A chevron means the
row pushes a screen or opens a sheet with more choices** (`showChevron` on a `BottomPopUpMenu`
item); a row that acts immediately (Delete, Duplicate, Share) has none, and a picker row shows a
check badge on its current choice instead. A row that shows its current value ("Unrated") passes it as
`ListRow`'s `value`, which sits before the chevron; `trailing` replaces the chevron, and a value in
its place reads as a label (the workout's "Effort and details" row did exactly that). `BottomPopUpMenu` renders its items this way, `SettingsCard`
is a row (stack it inside a `ListGroup`), and Settings, the Profile management list, the account
menu and the Add Food tracking methods all use it. A menu item's `iconBgColor` is typed `never`, so
a leftover tint fails the build. A list that IS the sheet or menu (`BottomPopUpMenu`, the
account menu) is `ListGroup flush`: no surface of its own, rows bleed through the sheet's 24pt
padding so the press highlight spans the sheet, and each row pads its content by 24 so the icons
and titles sit on the sheet title's line. Do not draw a rounded group inside a sheet — a card
inside the sheet's own padding read as inset twice. The rounded `ListGroup` is for lists on a
screen (Settings, the Profile management list).

Radio controls (`OptionsSelector` and `Chip`) expose `aria-checked` explicitly as well as native
accessibility state; React Native Web does not translate `accessibilityState.checked` by itself.
Switches need an accessible label. The shared `WeekdayChoiceChips` uses abbreviated day labels
visually and full weekday names for assistive technology.

A pressable that is one accessibility element hides its children from VoiceOver on iOS. A dialog
backdrop or a wrapper that only catches presses takes `accessible={false}`; a card or chat bubble with
its own buttons, menu or long press offers them as `accessibilityActions`, or is not grouped.

Every touchable with an `onPress` says what it is (`accessibilityRole`, with the selected, checked or expanded state), or takes `accessible={false}`. One that holds another button takes neither role, because `button` renders a `<button>` on the web and they may not nest (`components/__tests__/pressableRoles.test.ts`). A chart takes `formatValue` (and per-series `format`) and `ChartFigure` describes its data for screen readers; its props type requires that or an `accessibilityLabel`. A missing value is `null`, not 0. Pass a label built with `useChartSummary` only where the plotted points are not what the person reads (rescaled, or 0 meaning missing). Status colours are text colours and stay at 4.5:1 on every surface (`platework`'s palette audit).

### Where a setting goes

Place a setting by what it changes, not by when it was added or how advanced it is. Take the first
row that fits; a screen has no "other" or "advanced" section.

| The setting changes                                                                 | Screen (Settings →)            |
| ----------------------------------------------------------------------------------- | ------------------------------ |
| Units, energy unit or language, everywhere in the app                               | Units and language             |
| How the app looks or moves, the navigation bar, what Home or Progress shows         | Appearance and home            |
| A system notification                                                               | Notifications                  |
| Who can see the data on this phone, or what leaves it for diagnostics               | Privacy and app lock           |
| Planning, progression, rest or gyms                                                 | Workout settings               |
| Logging food, the diary, food search, the food camera or how targets are worked out | Food and nutrition             |
| What is read from or written to the phone's health app                              | Health Connect or Apple Health |
| Cycle tracking                                                                      | Cycle settings                 |
| Which AI answers: a provider, key, model or download                                | AI providers                   |
| How the AI thinks, remembers and sounds, or what it is sent                         | AI behavior                    |
| Speech recognition and voice commands                                               | Voice                          |
| Export, import, recovery points, storage or the raw records                         | Backups and data               |

- One setting has one screen. Another screen may link to it, never repeat the control. The
  exceptions are the app lock switch for cycle data, also shown in Cycle settings, and the coach's
  quick settings.
- A feature that uses AI stays with its subject (the meal camera is under Food and nutrition). AI
  behavior holds only what applies to the AI itself.
- Two or more choices, or a list, open from a `SettingsCard` row with the current value under its
  title. An on/off choice is a `ToggleInput` row in place.
- A row that does nothing on a platform is hidden there, the Health row on the web for example.

`constants/settingsMenu.ts` is the one list of the Settings screens: their groups, order, titles,
subtitles and icons. The Settings tab draws it and the website guide reads it, so a new screen is an
entry there. A screen with two or more exclusive choices on a card and a menu uses `ChoiceSetting`
(`components/settings/ChoiceSetting.tsx`). `components/__tests__/settingsPlacement.test.ts` lists
every setting with its screen, so a new one needs its line there.

#### The website guide follows the settings

`/guide` on the website explains every setting, screen by screen (`components/website/guide/`).
**A setting or Settings row that is added, moved, renamed or removed changes the guide in the same
commit**, and so does one whose behaviour changes.

- Its entry goes in the file under `components/website/guide/pages/` for its part of Settings and its
  text in `lang/locales/*/websiteGuide.json`, in all ten languages. Titles reuse the app's own
  translation keys where there is one. A row with choices lists them from the table its settings
  screen draws them from (`constants/settingChoices.ts`), so the two cannot differ. A new screen
  fails typecheck until it has an entry.
- A new thing people will want to do goes in `findYourWay.ts`.
- `components/website/guide/__tests__/settingsGuide.test.ts` fails when a setting or a row is
  missing. A label that is only part of a row goes in its `PARTS_OF_A_ROW`. It scans the files listed in
  `components/__tests__/settingsScreens.ts` and in its own `OTHER_SCREENS`, so a new settings file
  joins one of the two. It cannot tell that behaviour changed: reread the entry when it does.
- The only screenshots are Home and Food, copied from the store captures by
  `npm run generate-guide-images` (part of `npm run web`, `web:site:fast` and the website build) into
  the git-ignored `public/images/guide/`, with numbered markers placed in `findYourWay.ts`. Moving
  something on those two screens means rechecking the markers. Add no other screenshot: describe the
  path in words.

### Adding and creating

Choose by what is being created, not by which screen you are on. Take the first row that fits.

| Situation                                                    | Use                                                | Not                              |
| ------------------------------------------------------------ | -------------------------------------------------- | -------------------------------- |
| A few fixed values logged often (mood, bleeding, effort)     | Inline chips, saved on tap                         | A form                           |
| The one next step in a state (complete set, period started)  | Full-width primary button, near the bottom         | An icon or menu                  |
| Adding into a visible container (meal, exercise, short list) | Dashed "Add {thing}" at its end, context prefilled | A header button                  |
| New item on a long or paged list screen                      | Header "+ New {thing}"                             | A dashed button at the end, or ⋮ |
| Several ways to create                                       | One visible button opening a chooser               | A menu with one item             |
| Capture from anywhere                                        | Centre button, Home tile                           | A new floating button            |

- ⋮ holds edit, duplicate, share and delete. It is never the only way to create
  (`createOnlyMenuGuard.test.ts` fails on a bottom-sheet menu whose items only create). A header
  "+ New {thing}" is `HeaderCreateButton` (`platework/src/components/HeaderCreateButton`: a plus icon and a
  visible label in the accent text style, never an icon alone and never a filled button, so the
  action does not compete with the content), passed as the screen's or modal's `headerRight` or
  `ScreenHeader` `actions`. Every header create action uses it, Create food included.
- Every empty state has a button that creates the first item.
- A search with no result offers to create what was typed.
- Defaults come from context, then history, then the clock. Show the destination beside the commit
  button.
- A form saves from a sticky footer, with a verb and a noun ("Save note", "Save meal"); a label that
  names a logging action ("Track food", "Track meal", "Save entry") keeps it, and the save button
  carries no icon. A full-screen form passes `FormFooter` (`platework/src/components/FormFooter`: one
  full-width `gradientCta` button with `loading` and `disabled`) as its `footer`; a sheet pins its
  Cancel and Save row in the sheet's `footer`. A form without a draft asks before
  discarding changes: take `useDiscardGuard({ visible, isDirty, onDiscard })` (`hooks/useDiscardGuard.ts`),
  send every way out (the X, back, Cancel) through its `requestClose`, and render
  `<DiscardChangesModal {...guard.confirmationProps} />` inside the form. `isDirty` comes from
  `useFormBaseline(snapshot, { ready, resetKeys })` (`hooks/useFormBaseline.ts`), which records the
  form's own values once it is ready and compares later values with `isFormDirty`
  (`utils/formDirty.ts`), so a name carried over from "Create '{query}'" is not a change and the
  starting values are never written out twice. A form owned by a screen
  that unmounts it (it uses `useCloseAfterNestedModals`) passes `nested.closeAfterNested` as
  `onDiscard` and puts the dialog inside its `NestedModalScope`. Saving never asks. A new meal, food, workout, exercise, meal photo set or AI estimate is kept as a draft: back and the X close at once. New forms open fresh. “Resume draft” applies saved work explicitly. “Discard” removes it. In AI Meal the offer sits between close and flash. `useFormDraft` (`hooks/useFormDraft.ts`) does the saving. Asking before closing is for editing something that exists and for short forms with no draft. The draft is encrypted under `formDraft.<kind>` (`utils/drafts/`, tolerant zod schemas, never in backups). Camera photos, estimates, generated meals and Quick Track expire after 24 hours. Recipes, foods, workouts and exercises expire after seven days. Legacy drafts receive their first timestamp when first checked. Keep the typed fields in one object (`useFormFields`) and pass it as `data`, or `null` while nothing was typed. Call `draft.complete()` after a successful save, never remount a visible modal to reset, and keep a hidden form pristine on each open (`useOpenSession`). A form opened with its own content (a searched name, a template, pre-filled foods) passes `enabled: false`, so it never reads or overwrites the unfinished draft, and asks before closing. Photos are copied to `documents/drafts/` (web keeps text only) and boot removes orphans. Editing an existing record, API keys and cycle data get no draft. In a guarded form, blank values are equal while `0` and `false` are values, and the baseline hook comes after the form's state hooks.
- A control that can open the Add food sheet gets its rows from `useAddFoodSheet`
  (`hooks/useAddFoodSheet.ts`, which takes the visibility and a `reopen` callback, and holds one `panel` with the chosen
  meal) and renders `AddFoodSheetModals`, which draws only that panel's modal, so Home and the diary
  offer the same follow-up rows; a row is drawn
  only when its handler exists. In `AddFoodModal`, active favorite meals appear by name between the meal chips and tracking methods. The chips are shown only while the person still has a meal to choose: an add started from a meal's own "Add food to <meal>" passes `lockMealType` (the diary only), which removes them and puts the meal in the title through one whole sentence per meal (`food.addFoodModal.titleForMeal.*`; a label cannot be spliced into "for dinner" in most languages), with Other falling back to the subtitle "Add food to Other".
  The card opens the portion editor. Its Add button logs the displayed default for the selected day
  and meal, with Undo scoped to the records returned by that write. The chip is preselected from the meal
  the person started from (`preselectedMealType`), otherwise from `defaultMealType` (a meal saved in the last 20 minutes, else the clock),
  never from a chip picked without saving, and every method handler receives the chosen meal.
  A method opened from a row returns to the sheet when it is closed without finishing: the hook remembers the chosen meal (the panel openers do it themselves, `withReturn` wraps a screen's own modal: search, create custom food, custom meal), `returnToSheet` reopens the sheet on that meal after `ADD_FOOD_SHEET_REOPEN_MS` (iOS has to finish dismissing the first modal), and `stayClosed` ends the chain once something was logged or a food was created (`onFoodTracked`, `onLogged`, `onTracked`, the create form's `onSave`, `completePanel`). A hand-off to the camera ends the chain too (`stayClosed`); the camera rows do not return yet. The reopened sheet keeps the chip through `preselectedMealType` without locking it (`useMealUi.reopenAddFoodModal` and `addFoodModalRestoredMealType` in the diary, local state on Home), so "never from an unsaved choice" holds for every normal open.
- Picking an exercise is one search, one set of muscle tabs, one paged list and one "Create '{query}'"
  row: `components/modals/exercisePicker/` (`useExercisePicker`, `ExercisePickerList`,
  `ExercisePickerCreate`). A muscle tab filters in the database through `PICKER_MUSCLE_GROUPS`
  (`exercisePickerModel.ts`), so every page of a tab holds that tab's exercises. Add exercise, Add exercise to a session and the goal wizard's exercise
  step use it; each keeps its own confirmation (sets and reps, a set count, the next wizard step).
  The library (`ExercisesModal`) browses by accordion and opens the exercise's details, so it shares
  only the create row and the empty state. All lists the groups that have no tab (core, abdomen,
  full body); the tabs narrow it.
- "+" means create or add. Never use it for navigation.
- Targets are at least 44pt and every icon-only control has a label (`MenuButton` and `IconButton`
  require one in their types).
- No floating action button: the bottom bar's centre button already holds the capture action.

### Screen headers

Place `components/theme/ScreenHeader.tsx` above the scroll view so the way back never scrolls away.
`ScreenLayout` owns the top inset. Use it directly on tabs (the tab navigator draws their bar, and
`hasBar` in `components/navigation/tabRoutes.ts` says which show it) and on screens without a bottom
bar, and through `MasterLayout` on a pushed screen with a bar. The header has two forms.

- **root**: a large (`2xl`, bold) title with trailing actions, for a screen that is one of the bottom
  bar's slots right now. The highlighted tab already says where you are.
- **pushed**: a back button, an `lg` semibold title and trailing actions, for every other screen. Back goes
  to the previous screen, or to Home when the screen was opened cold (a deep link, a reload).

A screen that shows the bottom bar passes its `destination` and the header picks the form from the
user's slots (`resolveScreenHeaderForm`), since the same screen can be a tab for one person and a
pushed screen for another. A screen that hides the bar (Progress, Settings) passes none and is
always pushed. Trailing actions are `IconButton variant="header"` with an accessible label (the three-dot menu is
`HeaderMenuButton`);
a list screen's create button is the exception, a labelled accent text button (`HeaderCreateButton`).
`subtitle` is one line on where in the screen's content you are (Cycle's phase, the reviewed
week); `center` replaces the title with a control that already says that (Food's day navigator),
while the title stays the screen-reader heading. The header sits outside `AreaLockGate`, so back
works behind a lock; pass `lockArea` and it shows only the title and back while that area is
locked. Do not hand-roll a screen title or back arrow; `deslopGuards.test.ts` lists the screens on
it.

Lists whose length is not bounded (histories, search, saved meals) are a `FlatList` or
`SectionList` that loads the next page from `onEndReached`, never a `ScrollView` with a "Load more"
button. A list made of several separately paginated sections (food search) pages only its last
section on scroll and gives each section above it an inline "Load more from …" row. A list that is
the whole body of a `FullScreenModal` is its scroller, passed through `renderScroller` (which keeps
the footer clearance and the scroll cue), never a `FlatList` inside the modal's own scroll view.

### Cards and modals

Cards should have one job: a concise heading, one primary value or action, and supporting detail.
Avoid stacking several unrelated dashboards into one surface. Rows inside a card are plain rows with a
`border-border-default` divider and their own vertical padding, not outlined boxes inside an outlined
box.

`platework/src/components/GenericCard` has exactly two surface styles, plus one documented brand
exception — see `platework/src/components/cardSurface` for the resolver and
`components/cards/__tests__/cardSurface.test.ts` for the contract it's held to:

- **`flat`** (default) — `background.card` + an `ink/5` hairline, no shadow. Use for almost every
  card: lists, stats, settings rows.
- **`raised`** — `background.cardElevated` + the same hairline, no shadow: the tonal step lifts it. Reserve for the one
  emphasis/hero card on a screen. It is illegal inside `BottomPopUp` or `CenteredModal` — their
  sheet surface is already `cardElevated`, so a raised card disappears into it, and Android
  elevation can leak through a `SurfaceColorProvider` fade (see `AGENTS.md`).
- **`hero`** — the `colorfulCard.background` fill with a stronger border. Reserved for `DailySummaryCard`; do not add a
  second consumer without updating this section.

**Gradients carry meaning or they go.** A `LinearGradient` is allowed for a photo or camera scrim,
a fade to the surface behind it (sticky footers, collapsed previews, filter rows) and the slider
track. Cards (`hero` included), buttons, washes, icon tiles, chat bubbles, progress fills and summary
panels are flat: the token they imitated (`accent.primary`, `tint.primary10`, `background.card`).
`components/__tests__/deslopGuards.test.ts` holds the file allowlist,
so a new gradient fails CI until it is added there with a reason.

One radius throughout: `theme.borderRadius.card` (12), the `rounded-card` class.
Do not introduce a third style, a per-card radius, or a gradient card fill — a
`GenericCard` call covers the case, and a hand-rolled surface should be migrated to it rather than
copied.

A row of small figures read side by side — today's energy under the home card, the weekly-average
macros inside it — is always `StatStrip` (`platework/src/components/StatStrip`): hairline-divided cells, the number first
and its sentence-case label under it (`text-xs`, no tracking). The caller names the `surface` it
sits on (a card, the page or the summary card) and the component picks the colours, so the same row
works on each; `platedAs` says how a plated skin draws it. Do not draw a second variant of this row. `size="lg"` (`2xl` figures, `sm` labels) is for a strip that is the
screen's main read: an import's results, where a lift stands against its next level.

The figures along the foot of a list card (a meal's macros, a past workout, a template) are a different
row, `CardStatRow`: the label first, ruled from the card above it, and read from
the theme in both skins. A card passes `labelColor` for a figure with its own colour on flat themes.

On the summary card the strip's fill is `colorfulCard.panel`, the one translucent surface that
sits on the card itself. It washes away from the ink — towards the scrim under light ink, towards
white under dark ink — so an inset panel can never read worse than the bare card underneath it.

Use the existing `FullScreenModal`, `CenteredModal`, `BottomPopUp`, and platform variants. A modal
that opens another modal must follow the presenter rules in `docs/FIXES.md`; visual nesting and React
tree ownership are separate concerns. All three shells title the modal at `text-lg font-semibold`,
the same as a pushed screen header, with a 36pt control-radius close button (a dialog's sits on its
`card` radius). Modal headers sit on the modal's own surface — none of the
shared shells route a header through a gradient; a purple-to-transparent wash was a copy-pasted
pattern across eight files and added nothing over the surface color.

**A footer that floats over a scrolling body is accounted for by measuring it.** `FullScreenModal`
draws its footer (`PinnedFooter`) on top of the body, so the body pads its bottom by the
footer's measured height (`footerClearance`, never less than the one-row minimum). Buttons in a
footer take `grow basis-[Npx]` inside a `flex-wrap` row, so at large text or in a long translation
they stack instead of hanging out of the sheet, and the taller footer still clears the last row.
A fixed padding sized for one row hid the end of the content once a footer wrapped. **Onboarding
screens follow the same rule through `OnboardingScrollScaffold`** (`components/onboarding/`): it owns
the header, the scroller (keyboard-aware on request), the measured footer, the "more below" cue
(`useScrollFade`, drawn after the footer and ending where the footer's gradient starts,
`scrollCueBottom`) and an `overlays` slot for modals, so a screen supplies content and a footer and
never its own `ScrollView` or `paddingBottom`. `onboardingScrollCue.test.ts` fails on an onboarding
screen that renders a scroller without the cue. A
`CenteredModal` whose body can outgrow a short window (a form with several fields, a list of
choices) passes `scrollable`: the sheet is bounded to the window, only the body scrolls, and the
title row and the footer stay on screen.

### Home

Home opens on the day it is about: the avatar on the left and a date heading ("Monday, Oct 19")
aligned to the right.
The avatar is the way into the account menu and carries an accessible label; it stays on the left
so it lines up with the avatar the account menu itself opens with. No time-of-day
greeting and no version string; the version lives in Settings > About. The home action tiles are
compact (64pt, the icon beside a short label, `rounded-control`), with no tinted icon circle and
no faded watermark copy of the icon; the selection, picker and reconciliation rules in `AGENTS.md`
are unchanged. Home shows a compact Weekly Review card while a week is waiting (or half
reviewed); otherwise it is one line naming the next review (`WeeklyReviewCard compact quietUntilReady`).
A waiting review keeps its full accent treatment (accent border, tinted fill, solid icon chip and
solid status badge) on purpose: it is the once-a-week call to action, and the accent frame is what
reads as "something is due". It is the one deliberate exception to "one accent signal per card"; a
deslop pass flattened it and the owner asked for it back, so `deslopGuards.test.ts` pins it. A
review that is not waiting is a plain `border-border-light` card.
Each daily-summary figure is stated once: the calorie and macro bars carry no percentage beside a
"value / goal" figure, and the stat strip under the card omits "Eaten" because the card prints it
(under the weekly streak card, which does not, the strip keeps it).
Cycle shows the cycle day once, inside the wheel, with a one-word title and the phase as its
subtitle.

#### Tracking focus

Home is one body, `HomeBody` (`components/home/HomeBody.tsx`), driven by the pure `homeSections`
(`components/home/homeSections.ts`) for the `tracking_focus` (`both` | `workout` | `nutrition`):
the sections say whether food, workouts, the daily or weekly summary card, steps and the full Today
workout card exist, so a focus is a row of data and not a component. `useHomeShell`
(`components/home/useHomeShell.tsx`, no JSX) owns the data subscriptions (gating nutrition and
workout queries by the sections) and hands `HomeHeader`, `HomeBody` and `HomeModals` their props;
under `workout` focus the body omits the water prompt and Recent foods, passes
`includeFoodStreak={false}` to `WeeklyHomeSummary` and `consumedKcal={null}` to `DailyHomeFooter`,
and draws the full Today card through `useWorkoutTodayActions` + `WorkoutTodayModals`. Switching focus through `setTrackingFocus` (`services/trackingFocus.ts`) runs
`focusSwitchPatch` against `FOCUS_PRESETS` so uncustomized nav slots, Home actions, and
`home_heatmaps` move to the new focus's preset while user customizations stay untouched; the other
domain is only soft-hidden (always reachable from the account menu, with all history preserved).

### Empty states, decoration and motion

- An empty state is `EmptyStateCard`: a plain icon (40 to 48pt, `text.tertiary`, no tinted circle),
  one line on what belongs here, one on how to add it, and a `secondary` button. The button is
  required and creates the first item (`onButtonPress` has no default), so no list draws its own
  empty text; the exceptions are a search or filter with no result (it offers "Create '{query}'"
  where a create path exists) and a screen that only lists things made elsewhere. `gradientCta` only when the
  empty state is the screen and its button is that screen's one primary action. When the empty
  state is the whole screen (Notes), pass `bare` so there is no card around the only thing on the
  page.
- **Loggy (`components/LoggyPose.tsx`) marks a moment, not a list.** The optional expanded rest game uses the benching pose. A mascot on every screen stops
  meaning anything, so every appearance is on a short list and
  `components/__tests__/loggyPlacement.test.ts` holds that list: adding a screen to it is a design
  decision, written here first. One screen shows him once, and he arrives with a reason:
  - **Outcomes and one-question steps** that would otherwise be a lone sentence: an import's start,
    result or failure, a received share once it is saved or cannot be read (`ShareOutcomeView`:
    `eating` for a meal or food, `nutrition` for a diary day, `lifting` for a workout or plan, the
    failure pose for a damaged link or unreadable code), a year with nothing in it, the year story (each pose is that page's joke:
    the longest run is `running`, the busiest month is `panic`, the personal records get the
    `trophy`, the macro split the `nutrition` board, the favourite meal `eating`, total volume
    `lifting`).
  - **Beginnings.** The onboarding landing (`default`, in place of the flexing Loggy the splash already
    showed), the last setup step (`lifting`), the first page of What's new (a random `pointing`,
    The native loading screen starts with the launch image, then Loggy flexes in place above the fixed Musclog wordmark.
    `wave`, `flex` or `default`, or, when a release brings its own intro, its `pose`: `celebrating` over 2.18.15's voice headline, drawn larger as a banner when the intro makes its own promises, as 2.17.5's `iron` Musclog Iron page does; a later page keeps its icon unless it names a
    `pose` — the 2.16.0 pages do, each the page's own subject: `running`, `writing`, `trophy`, `flex`, `magnify`, sized
    from the window height in `WhatsNewPicture`; the 2.18.15 voice page, where he acts out whichever sentence is tapped, one pose at a time; the 2.19.0 supporter screen, a `hero` block where he is `lifting` under "Spot me?"; the 2.20.2 Retro page, where he is `celebrating` on the theme poster) and the one-time Weekly Review welcome (`pointing`, at the board that explains the ritual).
  - **The Fresh start sheet** (`writing`, in its header). The Fresh start card carries none, because the Year in Musclog card already shows him on Home.
  - **Waiting for AI to build something** (`thinking`): the wait on My Meals while AI builds a meal,
    above the list of steps the estimate has really done. The review that follows has no Loggy, and
    with him turned off the steps (and their spinner) carry the screen alone.
    The same pose waits on "Build a meal plan with ChatGPT or Claude" while the imported plan is
    checked against food databases (`ExternalMealPlanChecking`): the plan's own name, a stat strip
    of its meals, planned meals and ingredients, and a progress bar of foods really looked up
    (`MealPlanCheckProgress`, finished lookups out of the unique foods to check; no bar when there
    is nothing to look up). Its review has no Loggy either.
  - **The supporter thank-you** (`celebrating`): on the Support Musclog sheet, only once a purchase
    or restore goes through, in place of the heart mark. The sheet otherwise shows the mark, and
    the supporter badge (heart on a white disc plus the word "Supporter", the same colours in every
    theme and on the app icon) appears on Profile, on that sheet and on the icon only.
  - **Finishing a workout** (`celebrating`, or `trophy` when the session set a personal record). The confetti on that screen
    brings no second Loggy (`ConfettiOverlay withLoggy={false}`).
  - **Once-ever firsts** (first meal, workout, goal, `ConfettiActivity`): `ConfettiOverlay` shows a
    `LoggyCameo` that pops in where the confetti bursts (40% down, clear of the tab bar and any
    Save button) for about three seconds and leaves; it ignores touches. A pale tree-ring backdrop
    (`LoggyCameoBackdrop`, tinted from his themed greens) separates him from the screen beneath. Its
    bold edge on the right (about 4pt) is part of the drawing, a copy of its silhouette in his fixed
    ink, not a style shadow; keep it ink, never a theme colour.
    The screen that fires it names the pose through `ConfettiOverlay`'s `pose` (`lifting` on Workouts, `eating` on the food diary and the
    meal camera); the default is `celebrating`. Never on
    a surface the coach persona owns (`FullScreenModal confettiWithLoggy={false}` in `CoachModal`),
    or someone who picked Sherlock sees Loggy in their chat.
  - **A welcome back.** Only the offer on `ComebackCard` (`coffee`). The running ramp and the
    stalled card stay plain: a face there reads as being watched, and a lapse never gets a sad or
    disappointed Loggy. From 1 December to 31 January the offer is plain too, because Home's year
    card sits right below it with its own Loggy and one screen shows him once.
  - **A whole-screen first use**: `EmptyStateCard` takes a `pose` only in its `bare` form (Notes,
    the empty workout library, `lifting`), where he stands in for the icon and leaves when the first item
    appears. The type refuses a pose on the carded form. An empty list inside a card keeps its icon.
  - **A recoverable failure** uses `LOGGY_FAILURE_POSE`, never `panic`: a wrong file is not an
    emergency. It is `shrug`, the puzzled pose, and one line (`LOGGY_FAILURE_POSE`) changes it.
  - **The public website** has its own short list (below, under Website), drawn by `WebsiteLoggy`
    and not by `LoggyPose`: the homepage introduction, the download page, the FAQ header, the
    `/open` bridge and an exercise search with no results.
  - **Never** on the coach (the persona owns that avatar), cycle tracking, app locks, weight, body
    fat or calorie-target screens, settings, destructive confirmations, the live workout session
    or a permanent card such as the strength levels (a flexing Loggy beside a Novice grade reads as
    a taunt). Never in a notification.
  - **He never praises or scolds in words.** The pose may be cheerful on an outcome; the copy next
    to it states a fact. The import is already the densest place (four of its five steps), so it
    gets no more.
  - **He can be turned off.** Appearance and home → Loggy → Show Loggy (`show_loggy`, default on)
    removes every appearance above; nothing else on the page may depend on him being there. A
    wrapper that would leave a gap (a margin, a positioned box) or stands in for something else
    reads `useLoggyVisible()`: the empty state draws its icon, the year story's text takes the
    full width. The coach avatar is the persona's picture, not a pose, and stays.
- A dashed outline means "add another item to this list": the button at the end of any list the
  user appends to (meals in the food diary, exercises, sets, ingredients, portions, gyms, plates,
  past periods), whether the list is empty or full. Use `ListAddButton`
  (`platework/src/components/ListAddButton`), the only dashed style: it draws its own plus, so pass a
  label and a handler and no icon. There is no dashed `Button` variant and no `DashedButton`
  (`themeControls.test.ts` fails on either); do not swap it for a `TextButton` once the list has
  entries.
- No colored shadow either: selection, focus and completion are a fill, a border or an icon, never a
  halo (`shadowColor` only takes the neutral shadow tokens; `deslopGuards.test.ts` enforces it).
- No decoration that conveys nothing: no background blobs or blurred glows, no floating icon
  clusters around an illustration, no gradient icon tiles. The onboarding landing shows
  Loggy in his default pose, pencil and clipboard in hand (the splash screen shows him flexing above the Musclog wordmark), not a placeholder glyph.
- App-owned visuals are Lucide icons, never emoji: moods, equipment, source headings and the notes
  marker are icons sized and tinted from theme tokens, and data strings (such as an exercise row's
  description) stay plain text, with a flag like `hasNotes` telling the UI which icon to draw.
  Translations carry no emoji either, and shared text (the workout summary) uses translated
  labels. Coach messages (`coach.json`, `data/en-US/prompts.json`) and user-authored text keep theirs.
- Decorative loops are not allowed. An infinite animation is a progress indicator (a spinner, a
  skeleton) and runs on the UI thread; a pulsing glow, a floating trophy or a pulsing "live"
  dot is removed rather than moved to another thread. The hold-to-talk overlay's
  waveform (`VoiceWaveform`) is a level meter, not a loop: every bar is a measured microphone level
  (on the web, a recognized burst of speech), the bars lie flat in silence and stop moving when the
  hold ends.
  `deslopGuards.test.ts` holds the loop allowlist and blur. Every animation uses
  `react-native-reanimated`; ESLint rejects React Native's `Animated` (`docs/FIXES.md`).
- **A theme change crossfades; it never snaps.** Only a manual pick (Settings → Appearance and home, or the website's preferences) goes through `changeThemeAnimated`: natively only the deepest mounted `ThemeTransitionHost` (the screen the person is looking at: the open full-screen modal, else the root) is snapshotted and the old picture fades out over the new theme (320 ms, with a 1.5 s fallback if the theme never changes); never snapshot a host under a full-screen modal, whose view has left the window (`docs/FIXES.md`); on web a class on `<html>` eases colours for about 400 ms. Boot, restore and the OS light/dark flip never animate. A new surface that paints its own window (a new native `Modal`) must mount a `ThemeTransitionHost`, or its part of the snapshot is missing. Reduce-motion skips the crossfade and turns off the web transition.
- **Switching the coach's conversation eases in.** Choosing another context clears the chat at once, so the previous conversation never shows under the new header; the messages then fade in and slide from the side of the tab chosen (`useConversationTransition`, 220 ms). The same reduce-motion rule applies.

### Inputs

- Numeric controls use the shared steppers/pickers and locale-aware parsing.
- A centered input never gets a native `placeholder`: on Android it put the caret at the far edge
  of an empty field on first focus. `NumericTextField` draws its placeholder as an overlay and hides
  it while focused; reuse it rather than re-centering a raw `TextInput`.
- **An input is outlined, never a fill alone.** `TextInput`, `PickerButton`, `NumericInput` and a
  surfaced `NumericTextField` all draw an `ink/10` border (accent while focused). A fill is no edge
  where it matches what is behind it: sheets are `cardElevated`, which was `NumericTextField`'s
  only surface, so the set-details effort fields rendered as floating labels.
- Store metric values and convert only at the display/input boundary.
- Keep units next to values and use the unit helpers; never hardcode `kg`, `lb`, `g`, or `oz`.
- Error text should explain how to recover, not just state that input is invalid.
- **A form's validation error sits under its field, never in a snackbar.** `TextInput` takes
  `error` (red outline plus the message below); anything that is not a text field (a picker, a list
  of ingredients, a sheet's main action) puts `FieldError` (`platework/src/components/FieldError`)
  under it. The error clears as soon as the person edits that field, and it resets with the modal
  (`useSubModalState`), so a reopened form never starts red.

### Feedback and snackbars

The change on screen is the confirmation. A food appears in the diary, a card leaves the list, the
editor opens on the copy: none of these gets a "saved successfully" message. Successful logging,
scaling, combining and saving play `confirmHaptic()` (`utils/feedbackHaptics.ts`, a no-op on web;
see Haptics below) instead. A snackbar is shown only for one of three reasons:

- **Undo.** A delete or archive that can be put back happens at once and offers Undo, instead of
  asking first (diary entries, notes, deleting or archiving a workout). A delete that cannot be put back keeps
  its confirmation dialog and then says nothing.
- **Retry or failure.** Something went wrong and the screen cannot show it.
- **A result the screen does not show.** The meal camera closes after logging, so its snackbar
  says what was logged and offers View, which opens the diary on that day. A copy to the clipboard
  shows one only where the system does not (`systemConfirmsCopy()`: Android 13 and later confirm
  every copy themselves).

The snackbar is one inverted surface in every theme (`theme.snackbar`, ink on the opposite of the
page, its action colour checked by the library's palette audit), with an icon only for an error. There
is one at a time: a new message replaces the old one. A timed message has no button unless it has
an action; only a snackbar that stays until dismissed gets OK. Timing is `snackbarDurationMs`
(`utils/snackbarTiming.ts`): 4 s, 7 s for an error, at least 8 s with an action, raised to the
person's accessibility timeout on Android. It is announced to screen readers (`role="status"`, or
`alert` for an error) and, on the root host, sits above the bottom bar (`utils/bottomBarInset.ts`,
which the focused `NavigationMenu` registers its height in). An error snackbar also plays
`errorHaptic()`; a success one plays nothing, because the action that succeeded has its own cue.

### Haptics

A haptic answers a touch or confirms a result; it never replaces something on screen. Every call goes
through `utils/feedbackHaptics.ts`, never `expo-haptics` (ESLint forbids the import outside that file
and `utils/restTimerHaptics.ts`). The helpers do nothing on web and while Settings → Appearance and
home → "Haptic feedback" is off (`SETTINGS.hapticFeedback`, on by default, pushed into the module by
`SettingsProvider`). Pick the call by what the moment means:

| Moment                                                                                   | Call                                                                    |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| A discrete value or choice changes (stepper, segmented option, selection chip, tick box) | `selectionHaptic()`                                                     |
| A switch flips                                                                           | `toggleHaptic(on)` (the plated `Switch`; the platform vibrates its own) |
| A set is logged, an entry saved or a copy made                                           | `confirmHaptic()`                                                       |
| A set is re-opened / skipped                                                             | `selectionHaptic()` / `lightImpactHaptic()`                             |
| A long press engages (selection mode, message menu)                                      | `longPressHaptic()`                                                     |
| A sensor or recogniser caught something (barcode, voice lock)                            | `mediumImpactHaptic()`                                                  |
| A destructive confirmation is accepted, or an undoable delete runs                       | `warningHaptic()` (`ConfirmationModal variant="destructive"` plays it)  |
| An action failed                                                                         | `errorHaptic()` (every error snackbar plays it)                         |
| A workout was just finished (summary, within 15 minutes)                                 | `celebrationHaptic()`, or `recordHaptic()` with a personal record       |

- **One haptic per action.** The owner of the moment plays it. A control that already does
  (steppers, segmented controls, selection chips, the plated switch, `ConfirmationModal`) means its
  caller adds none; check callers before adding one. A plain `Button`, a pushed screen and
  scrolling play none (the bottom bar's tabs and the centre button are the exception: switching
  tabs is a selection change). A haptic on everything stops meaning anything and gets switched off.
  A stepper cannot see the limits its caller clamps to, so a press at a limit still ticks.
- **Fire when the result is known.** After a save resolves, not on the tap, so a failure never buzzes
  success first. A destructive confirmation lands on the tap.
- **Android uses the platform's own constants** through `performAndroidHapticsAsync` (`Confirm`,
  `Reject`, `Clock_Tick`, `Toggle_On`/`Toggle_Off`, `Virtual_Key`, `Long_Press`, `Context_Click`).
  They follow the phone's touch-feedback setting, unlike `Vibrator` patterns. `Confirm` and `Reject`
  need Android 11 and the toggles Android 14; where a constant is missing the helper falls back to the
  generic pattern.
- **Sequences stay short.** `celebrationHaptic` and `recordHaptic` start from the system success
  pattern, so its meaning survives, then add impacts for size; both finish well inside 300 ms.
- **The rest timer is not part of this.** Its vibration is an alert with its own switch and
  firmness (`restTimerHaptics`, `restHapticStrength`, `utils/restTimerHaptics.ts`), so the Haptic
  feedback switch does not silence it.
- **Haptics do not follow Reduce Motion.** That setting is about movement; the system's own
  haptics setting is honoured by the platform. Animations stay reduced-motion aware as before.

### Press feedback on Android

A pressed flat control shows the Material ripple on Android, on top of its existing pressed fade (the
fade stays, so feedback never depends on the ripple alone). iOS and web are unchanged.

- **One source.** `usePressRipple(surface)` (`platework/src/hooks/usePressRipple` over the pure
  `platework/src/utils/pressRipple`) returns `android_ripple` and `unstable_pressDelay` on Android and nothing
  elsewhere; spread it onto the `Pressable`, never write `android_ripple` by hand. The colour is ink at
  10% (`neutral`) or white at 20% (`media`, a control over a photo or scrim).
- **A rounded control clips itself.** `pressRippleProps` sets `foreground: true` alongside
  `borderless: false` so Android draws the ripple in the foreground pass (`nativeForegroundAndroid`)
  rather than as a background underlay (`nativeBackgroundAndroid`), which paints before
  `overflow: 'hidden'` clips the canvas and would show square corners outside the radius. Combined
  with `overflow-hidden` on the rounded `Pressable` (`Button`, flat `NavigationMenu` tabs,
  `IconButton`, `Chip`, `TabChip`, non-grouped `ListRow`, the note cards and the date selector all
  carry it; grouped rows rely on `ListGroup`'s `overflow-hidden`), `ReactViewGroup` clips the canvas
  to the rounded padding box before drawing the foreground ripple. A rounded control without
  `overflow-hidden` would still show a square ripple, so add the class together with the hook.
- **The bottom bar ripples without the delay** (`delayed: false`). It never scrolls, and the screen swap
  takes long enough after the finger lifts that the touch has to be answered at once.
- **A short press delay** (`PRESS_RIPPLE_DELAY_MS`, 130 ms) keeps a ripple from flashing while a list
  or a chip row is scrolled; a tap shorter than that still shows it on release.
- **Plated skins take none.** They draw their own press travel (`usePressTravel`), so `PlatedChip` and
  `PlatedIconButton` never call the hook and `SkinPressable` drops `android_ripple` and
  `unstable_pressDelay` on a plated skin. `PlatedSettingsCard` keeps the ripple it had before but not
  the delay, which would hold back its press travel (its `onPressIn` starts it).
- **The delay holds back every pressed state, not only the ripple.** `onPressIn` fires after it, so an
  `active:` fade on these controls also starts late on Android (a tap shorter than the delay shows
  both on release). Only a control whose animation starts from `onPressIn` opts out.
- **`SkinPressable` is not rippled globally.** Many of its callers are rounded without
  `overflow-hidden`, so a blanket ripple would draw square corners on them; a card gets the hook when
  it clips.
- `components/__tests__/pressRippleCoverage.test.ts` lists the controls that must call the hook.

### Loading placeholders

- **Hand the skeleton to the data with `SkeletonCrossfade`** (`platework/src/components/SkeletonCrossfade`), never `isLoading ? skeleton : null` next to data that mounts at opacity 0. While loading only the skeleton is mounted; when loading ends the data mounts under it at full opacity and the skeleton fades out as an overlay over `SKELETON_CROSSFADE_MS`, so there is no frame with neither. If loading comes back, the skeleton returns at once. The food diary is the first user; moving the other skeleton gates over is open work.
- **Never take an animated style off a view that stays mounted.** Reanimated 4 does not revert a detached animated style and copies values captured mid-animation back into React state, so a view whose `useAnimatedStyle` is dropped while it animates keeps that opacity for good. `SkeletonCrossfade` therefore animates only the skeleton overlay, which carries its animated style from mount until it unmounts, and leaves the data in a plain `View`. A fade that has to end by removing its style is a fade on a view that unmounts afterwards (`SkeletonCrossfade.test.tsx` in `platework` fails on any `Animated.View` that loses its animated style while mounted).
- **"Loading" is derived in render from what the screen waits for, not set by an effect.** A result is stored with the input it was computed for (`useResolvedDiaryLogs` keeps `settled.source` and compares it with `logs`), so a render with new input reports itself as loading. A flag set from an effect after the data arrives is committed one render late, and that render paints. `local/no-set-state-in-effect-wrapper` reports an async helper that sets state before its first `await`.
- A placeholder is built from the loaded components (`FoodDiarySkeleton`), so its size and place match what replaces it.

## Data visualization

- Use the same macro colors everywhere.
- Show raw measurements and the smoothed trend when both matter; distinguish them by weight,
  opacity, point treatment, and labels rather than color alone.
- A chart needs a concise title, unit, time range, empty state, and accessible summary.
- Avoid false precision. Confidence or uncertainty should be visible for modeled values.
- Prefer one headline chart with drill-down over a wall of equally weighted graphs.

## Product tone

- Performance-oriented without gender stereotypes or bodybuilding clichés.
- Direct and calm. Avoid guilt, punishment, and alarmist red states for ordinary target variance.
- Sentence case for headings, buttons and menu items ("Track by meal type", "Create workout
  template"). Proper nouns keep their capitals (Health Connect, Open Food Facts, Weekly Review,
  theme names).
- No em dashes in copy: use a comma, a colon, parentheses or two sentences. The dash survives only
  as a value placeholder (an empty pace, the "not logged" mark in a legend).
- No exclamation marks except a genuine celebration (a goal achieved) and the one "Voice commands
  are here!" headline of the 2.18.15 What's new tour, which the owner asked for. Confirmations, when
  there is one at all (see Feedback and snackbars), read flat ("Oats removed"), and the UI makes no
  marketing claims ("2M+ items").
- Sparkles means AI. It marks an AI affordance (already gated on `isAiConfigured`) and nothing
  else: automatic targets use a trend icon, What's new a megaphone.
- Explain AI estimates and calculated health metrics at the point of use.
- Keep core logging fast and usable offline; optional AI should not block a manual path.
- Menstrual-cycle guidance is context, not instruction. The app never prescribes training from a cycle phase (the evidence does not support universal rules); it reports observations from the person's own records, always with how many cycles they rest on and the days behind them.
- A modeled value shows its uncertainty (a range and a confidence line), and a logged fact is never drawn the same way as an estimate.
- Cycle calendars never rely on color alone: each kind of mark has its own shape (filled, outlined, dashed, bar, dot), a word in the legend, and a spoken description per day.

### Food vocabulary

One word per concept, in every locale (decided 2026-12-22 after a sweep of the copy; the locale files already used these words for My meals, so a locale keeps ITS word for "meal"):

- **Food**: one thing with nutrition (an apple, a scanned product, a custom food). Never "item", "product" or "record" for the thing itself; "Product data" credits Open Food Facts and the Musclog barcode database, which is about the source.
- **Meal**: a named group of foods, saved (My meals) or logged together in the diary. There is no separate "recipe": a recipe is a meal with ingredients, servings and maybe a prepared weight, so a saved meal is never called "recipe" in the UI. The code keeps `recipe` identifiers (`recipeId`, `meal_subrecipes`, the `food.recipe.*` and `meals.prep.recipe*` keys) and the `musclog-meal-plan` contract keeps its `recipes` field: only the words people read changed. A recipe idea jotted in Notes is the person's own text.
- **Ingredient**: a food (or a meal) listed inside a meal, in the meal editor, an AI estimate and the shopping list. A standalone food is not an ingredient.
- **Meal type**: Breakfast, Lunch, Dinner, Snack, Other. A label or sentence that asks for the choice says "meal type" ("Keep their meal types", "another day or meal type"), never "meal category" or a bare "Meal". A planner cell is a "slot" (a day plus a meal type).
- **Saved for later** is the diary's own list. What is in it is "a meal saved for later"; "saved meal" always means My meals.
- **Diary entry**: one logged food in the diary. The photo review's "dish" is a meal ("Change meal"). A person's own words keep "dish" and "recipe" (the example sentence in the meal description field, the restaurant tip in Comeback, the Notes example "a recipe idea").
- Locales keep one word per concept too, and not every locale can follow English word for word. **Russian splits "meal" in two**: "блюдо" is a meal as a thing made of foods (My meals, creating, saving, sharing, photographing or estimating one, a meal saved for later, a nested meal) and "приём пищи" is the occasion or the act (logging one, the meal type, the time or date it was eaten, a budget per occasion, the diary section you move or copy); a string that holds both senses changes only the thing sense. **Dutch** says "voedingsmiddel" for a food and "maaltijd" for a meal, never "gerecht" (dish) for either, apart from the person's own words. Turkish uses "yemek" for both food and meal and Spanish "comida" is also "food"; the 2026-12-22 sweep left those two as they were.
- A new string that needs another word for one of these takes the term from this list first, and the translation reuses the locale's existing word for it.

## Website

The public website is a normal React web UI using HTML elements and Tailwind classes. It shares the
brand palette but not the mobile component primitives. Use semantic elements, visible keyboard focus,
responsive content width, and plain `<a href>` links for website navigation unless a documented
router exception applies. Under Retro it also shares the skin (see [Skins](DESIGN_SKINS.md)).

**The homepage hero fills its space with the product, not with decoration.** The claim sits on the
left; the right column is a flat block of the visitor's brand colour (`BRAND_GREEN`, no gradient,
no pattern) with three real screens standing on it, cropped by its bottom edge, which rests on the
next section's hairline. The front screen is the active theme's home capture; the two side screens
are carousel captures taken in the default dark palette only, so in any other theme they are drawn
in greys (`grayscale`) rather than in a green that contradicts the stage. Dot or grid backgrounds
stay out (`deslopGuards.test.ts`); if the stage needs more, capture more real screens per theme. Retro alone adds the
skin's static squiggles to this stage and to the closing block, and its background pattern behind the page.

**Loggy on the website** is a short list, held by `components/__tests__/loggyPlacement.test.ts`
like the app's: the homepage's "Meet Loggy" introduction (`wave`, the only place the homepage
shows him), the top of the download page (`lifting`), the FAQ header (`thinking`), the `/open`
bridge an assistant's link lands on (`reading`: review before anything is saved), the "taking you to the right page" screen the development server shows while an unprefixed address forwards to `/en/…` (`LegacyForward`, `thinking`, inside the normal header and footer; the exported site serves the English page itself) and an exercise search with no
results (`shrug`, in place of the icon). Never on legal pages, the contact page, the
calculator, the progress and rep-marker tools, the Game Boy and comparison pages, or the blog. He
is the generated animated SVG as a CSS background (`WebsiteLoggy`), always decorative (no alt text),
in the greens of the visitor's theme, with the words beside him carrying the meaning, and the section around him never depends on him: with
"Show Loggy" off (the web demo shares the browser's storage) nothing is rendered and a stand-in
falls back to its icon (`useWebsiteLoggyVisible`). **The theme and reduced motion are decided by
the stylesheet, not by script**: each palette has its own copy of every pose
(`public/images/loggy/<palette>/loggy-<pose>.svg`) and `websiteLoggyCss` picks it from
`html[data-theme-id]`, which the blocking script in `app/+html.tsx` sets before the body renders (a
script that swapped the image after hydration would flash the default green in the very theme the
visitor chose to escape it). Under `(prefers-reduced-motion: reduce)` the same rules select the
still (`loggy-<pose>-still.svg`), so those visitors never download the animation. The "Animated
Loggy" setting is an app setting and does not apply here.

Narrow viewports get the primary navigation from the header's burger menu, not from a duplicated set
of links in the footer. The footer is for secondary and legal links only. A new primary destination
belongs in both the desktop nav bar and the burger menu.

## Review checklist

- Uses semantic tokens and existing shared components.
- Works at narrow and wide widths and with large text.
- Primary actions clear gesture-navigation, safe-area, and keyboard insets.
- Touch targets remain inside parent bounds.
- Status remains understandable without color.
- Numbers parse and format correctly in both comma- and period-decimal locales.
- Works in all themes: check Kinetic Light, Kinetic Shock, Kinetic Volt and Kinetic Blush, and confirm nothing
  relies on a literal `text-white` or an emerald-only accent.
- Loading, empty, error, disabled, and offline states are designed—not left to defaults.
- `npm run layout:audit` reports nothing new at the tightest phone size, with large text, in every bundled language.

## Layout audit

Three layers find cramped layouts without looking at every screen by hand. None proves a layout is good; each narrows what a person has to review.

1. **Runtime geometry audit (`npm run layout:audit`).** Drives the web build with Playwright at the phone sizes in `docs/SCREEN_SIZES.md` (CSS pixels derived from assumed densities, at normal and 1.3× text), in every bundled language, over every screen, onboarding step and `/app/test/modals` button. One in-page pass measures every text line and control and the analyzers report:
   - **overlap**: text on text, or text partly over a control it does not belong to. Text fully inside a control is only a note (a layered design). A field is measured by its content box, so a control laid over padding the field reserved for it (the barcode scan button) is not an overlap, and a nameless control with nothing inside it (a chart's touch layer) is not measured at all.
   - **occluded**: a control whose hit points land on something else (a pinned bar over the last row), found with `elementFromPoint` at five points, again after scrolling the main scroller to its end.
   - **clipped / unreachable / overflow-x**: ink cut by an `overflow: hidden` parent, content off screen that nothing scrolls into view, a page wider than the viewport.
   - **word-break**: a word split across lines with no hyphen ("Сканиро/вать"); an error when it is a control's label.
   - **escaped**: a control, field or text reaching past the surface it sits on (the nearest ancestor that paints a background or border and does not clip), such as a set row's ✓ hanging off the row and its card. Nothing clips it, so no other check sees it. An error for a control 4 px or more outside, a warning for text, a note for a badge-sized node (an icon's count badge overhangs on purpose). A scroller or a fixed layer starts a new surface, so scrolled content and sheets are not counted.
   - **truncated, small-target, tight-gap**: ellipsised text, controls under 32 px, neighbours 0.5–4 px apart. Notes and warnings.

   **What it can reach.** Screens and onboarding steps open by URL; modals open from the `/app/test/modals` fixture with its props. Everything a URL cannot carry is a **flow** (`tests/layoutAudit/flows/`, declared in `AUDIT_FLOWS` in `routes.ts`): a live workout started from the library and finished (both views, warm-ups, a skipped set, a superset, the rest bar while resting, in its last seconds and run out, each session sheet, End workout, the summary and its feedback sheet); the What's new tour as an upgrader sees it, page by page with its modal actions, and the Settings replay; a Weekly Review decided, its missing weigh-in logged, its recommendation edited and applied, an earlier review, a legacy check-in and a week with nothing logged; a comeback from Home's offer through every setup step to running, tailored, edited, stalled and graduated; the food diary's entry, grouped meal, My meals, a saved meal, the day menu and bulk selection; the cycle screen's day log, sheets, history tabs and a reminder's explainer. A flow taps its way through, the way a person does, and moves the page clock (`page.clock.setFixedTime`) for anything that needs time to pass. Each flow runs in its own seeded context because it changes the data. The audit seeds the demo data, which applies the new-install look (Scope, plated, background pattern), so the audit measures the look a new person gets, plus its own records (`database/seeders/layoutAudit.ts`, only in a screenshots build and only with `layoutAuditData=true`, so the store captures keep their data): notes, cycle day logs and a context, a snack, an "other" entry and a grouped meal in today's diary, two goals and a plan. `MODAL_COVERAGE` says how every `*Modal`, `*Sheet` and `*Menu` component is audited (fixture button, flow step, or why not); `routes.test.ts` fails on a new one that is missing, so "not scripted yet" entries are the open gaps.

   `quick` is the default set; `MUSCLOG_LAYOUT_SET=phones|all` widens it. It is slow by design (a full default run is every screen × 3 profiles × 10 languages), so narrow with `MUSCLOG_LAYOUT_ONLY=food,home`, `MUSCLOG_LAYOUT_SURFACES=screens,modals,onboarding,flows` and `MUSCLOG_LAYOUT_LOCALES=ru-RU,nl-NL`. A flow runs when `MUSCLOG_LAYOUT_ONLY` names it (`workout`, `comeback-flow`) or one of its steps (`weekly-review (applied)`), and then measures only the steps that are named. Add `pseudo` to the locales to stretch English by 40% when a translation does not exist yet.

   **Speed.** Waiting, not measuring, is what a run costs (a 142 s workout-flow test spent 103 s asleep and about 1.4 s collecting, analysing and taking screenshots), so `settle` waits for readiness rather than a fixed time: the page text has to be the same on two reads 200 ms apart (clock-like text such as `00:01:44` is masked, since a live workout's clocks change it every second), then the DOM has to be quiet for 300 ms, with the step's `extraMs` as the cap, so a page that never goes quiet waits exactly as long as before. `MUSCLOG_LAYOUT_WORKERS` sets the worker count (default 2; 6 is comfortable on a 16-core machine), and `MUSCLOG_LAYOUT_TIMING=1` prints, per test, how long each phase took. The same 20-test workout run went from 17.9 to 3.7 minutes with the same findings (only time-dependent labels differ).

2. **Static scan (`npm run layout:scan`).** Ranks files by risky JSX patterns (a flex-row of text that cannot shrink, Buttons sharing a row without `flex-1`, literal widths of 240+ px, literal heights around text, absolute siblings of text, manual window math). Noisy; use it to choose where to look and to catch a pattern before it ships.

3. **Device audit (`npm run layout:audit:android`).** The same analyzers over `uiautomator dump`, with the device's display size, density and font scale set per profile and restored afterwards. Experimental: not yet exercised on hardware. It sees the accessibility tree only, so no clipping, truncation or hit-test results.

Reading the report: open `layout-audit-report/report.html`. Every audited page is a screenshot, grouped by screen (screens, onboarding, modals, flows) with a row per language and a card per phone size, so a layout that only breaks in Russian or at large text stands out next to the ones that hold. Cards are outlined red or amber by their worst finding; click one for the list, hover a finding to highlight its box, arrow keys step through pages. Filters cover language, phone size, severity, name, "only pages with findings" and accepted ones; "most issues first" sorts screens by risk. `report.md` is the same list as text, grouped across profiles and languages and ranked by severity and reach. A finding that every screen shares (the bottom bar) is filed once under "app chrome", not once per screen. A hit is a candidate. A route that opens a one-time sheet over itself is measured twice, the sheet alone and then the screen behind it (the Weekly Review's welcome would otherwise cover every capture). The web build uses browser fonts, so confirm on a device before redesigning around a borderline one. Fix a real one in the component, then accept what is deliberate in `tests/layoutAudit/baseline.json` with a reason, so `MUSCLOG_LAYOUT_STRICT=1` can gate on new errors only.

## Your year in Musclog

The story is the one place the app is a poster instead of a tool, because it is the screen people
screenshot. Each page is a flat ground from `POSTER_GROUNDS` filling the screen between the header
and one row of controls (no bottom bar), with a title, one figure as large as the width allows
(`fitFontSize`, up to 132pt) and Loggy standing in the corner, cut off slightly by the edge. A page
has one figure, not a figure and a sentence repeating it: "7 / workouts finished", never "7 / You
finished 7 workouts". Show the shape of the data when there is one (the year as twelve month grids
that fit without scrolling, the weeks as bars with the longest run marked, the months as bars)
rather than another number. Neighbouring pages change ground, so moving on reads as turning a page.
Cards still state numbers: no praise, no comparison with other people or an average, and a weight
change is a plain sign, never "lost" or "gained". The food posters follow the same rule. They add up
grams (protein, carbs, fat) rather than calories, and the only comparison is arithmetic on the
person's own protein total, in objects that read the same in kilograms and pounds ("about 2 bags of
whey protein", "chicken breasts' worth, broccoli not included"). Their jokes are about the food
("Between meals counts too"), never about how someone eats. Keep text clear of Loggy: a caption goes
above a chart, not under it, and a poster with a chart gives him a smaller `poseShare`.

Tapping the poster moves on and tapping its left 30% goes back, but the buttons under it stay,
because they are the way in for a screen reader. The last page's primary action is Share. The share
image is its own poster at a fixed size, with type that ignores the device's font scale.

## Everyday progression and Weekly Review

Keep plan, targets, previous performance, editable actual values, source labels, explanation and undo together. Inline cards and Guided presentation use the same controller; switching changes presentation only. Completing a set saves immediately, while effort/partials live in an optional sheet. Keep the rest timer visible during editing and browsing. Finish Workout is explicit even when every set is resolved. Keep Guidance, Warm-up, Swap, Notes and More labeled. Lasting changes use the explicitly labeled workout editor.

The session follows a set table, not a form. **Inline**: one card per exercise — thumbnail, name, muscle · equipment, a done/total badge — then the guidance block (badge, method, one-sentence reason, "Why?", "Use the plan's"), labeled action chips in one horizontal scrolling row, and rows of `Set · Last time · weight · reps · ✓` sharing one set of column widths with their header. Below 400 effective points (viewport width divided by font scale), show Last time as a labeled full-width line beneath each row; never truncate the previous load and reps. Set numbers count within the exercise; a warm-up is a "W". A numeric value the app calculated is accent-tinted **and** underlined until the user types over it. **Guided**: the exercise photo as a hero under a gradient, the name at 3xl, a "Set 2 of 3" badge, two large stepper fields (direct entry plus −/+ by the load step), and one primary "Complete set"; context cards (fueling, cycle) follow the set instead of pushing it down. Both views share `SessionTopBar` (back, title, elapsed time and progress, a two-option view toggle on its own row under the progress bar) and the pinned `RestTimerBar`, which expands to a large panel automatically in Guided and on tap in Inline. Content is capped at 720 px so tablets keep the table legible. Session feedback is an optional action on the summary, with ratings and notes retained in the form when saving fails.

"Why?" is a sheet, not a stack of buttons: method and reason first, then a small inputs table (rule, plan, last time, today), then action rows with icons and one-line hints (Use the plan's, Plate calculator, Edit gym, Edit workout and rules; Edit target only when the equipment cannot build the load). The rule editor is the same pattern: radio cards that each explain their method in a sentence, with the chosen card expanding to its settings. An exercise row in the workout editor names its rule and opens that sheet on tap.

Home shows the Weekly Review card below actions while a week is waiting, and a one-line entry naming the next review otherwise, with active-workout Resume more prominent. Workouts begins with Today before the library: an in-progress workout is an accent card with a progress bar, a primary Resume and a small destructive Discard link — never the other way round; otherwise today's workout with "Preview and start", gym and starting-target chips, and workouts already trained today shown as done. Food shows the review card while a review is due (and on empty or fasting days); otherwise the way in is the "Weekly Review" item of the summary card's menu, whose supporting line says where today's targets come from ("Daily automatic targets · since …"). The targets chip and the "Dynamic" badge that used to sit above the card took a fifth of the first screen to say what that one line says. Preserve the default navigation slots; the optional checkin slot retains its key and carries a due indicator.

Weekly Review leads with the week and a Training / Nutrition progress pair, then the two sections. Training: a `StatStrip` (workouts, working sets, volume in the user's unit), the week's workouts, records as trophy rows, and "Next up" with preview and editor actions; upcoming targets are collapsed by default. Nutrition: a `StatStrip` of the evidence (trend weight, food days, weigh-ins), a Current / Recommended table with signed deltas, the reason, then one primary "Apply targets starting tomorrow" over "Keep current" and "Edit". Missing evidence makes "Keep targets while collecting data" the primary action with shortcuts to log. Review day and reminder live in a settings card below, history last. Opening or canceling a sheet never acknowledges a review. Training acknowledgement never gates progression. Respect themes, exercise units, local decimal separators, safe areas and keyboard clearance.

### Cycle journal completion

- Keep daily logging first; optional presets add fields progressively and preserve existing favorites. Daily-life impact uses labelled choices, and missing observations remain distinct from explicit zero/none.
- Unknown cycle length never displays a fallback denominator or a precise date as personal knowledge. Historical prediction ranges and retrospective checks state that they are heuristic, not medical validation.
- Trends are available without bleeding dates. Plots use separate recorded points rather than joining missing days; the accompanying dated values are accessible and editable. Search stays on-device and says that all words must match.
- Pregnancy/loss/surgery/menopause contexts use quiet, neutral wording and retain history. Educational links name NHS/RCOG and identify English content; avoid diagnostic conclusions and phase-based prescriptions.
- Restore is available before setup. Import mapping previews before any write, rejects ambiguity, and keeps the user's selected column names on error. Sharing starts with no fields selected and clearly describes a readable, non-revocable static file.
- Health imports show source alongside values and never masquerade as manual logs. Health exports explain the receiving store and the explicitly omitted sensitive fields before confirmation.
- Backups are manual: explain the encryption-password recovery requirement, last-prepared status and the need to save the file outside the app. Optional reminders never create or upload backups.

## Home screen widgets

Nutrition Progress shows the data date, consumed/target calories, and protein, digestible-carbohydrate,
and fat progress. Bars are bounded to 0–100%; missing goals never appear as fabricated zero targets.
Android Nutrition is 4×1 (the iOS medium footprint, drawn compactly so a single launcher row has no spare padding) and the camera 1×1. iOS supports small/medium nutrition
and a small camera widget. Colors and translated copy are supplied from the app’s selected palette
and language, respecting iOS tinting. Empty/initial widgets invite opening Musclog. After local midnight
a day's figures give way to a refresh prompt and the Activity Heatmap moves its days along: an iOS
timeline entry, and on Android the layout itself, redrawn by an alarm.
Widget timelines, alarms and foreground refresh are subject to the operating system’s rendering schedule.

The camera shortcut is an icon, not a card: a flat theme fills it with the accent and draws the mark
in the on-accent ink. A plated skin copies the plated app icon: cut corners, the primary tone with its
outline and offset plate, and a white barcode and wordmark with a dark edge and a drop shadow. On
Android it is a square no larger than 68dp on a transparent cell, so it sits with the app icons. The
runtime has no custom shapes or text shadows, so the plated tile is a stack of white silhouettes from
`assets/camera-widget-layers/` (`npm run generate-camera-widget-art`, never edited by hand), each
tinted from the palette; the flat tile tints one silhouette. iOS uses the SF Symbol
`barcode.viewfinder` in WidgetKit's own shape and needs no artwork.

Every launcher clips a widget to its own rounded shape, up to 28dp, and a widget cannot turn that off. So
every widget but the two shortcut tiles draws one card: on a plated skin the slot is see-through and the
app's card sits inside it (5dp in, 12dp corners, outline and offset plate), so the clip cuts only empty
pixels; flat themes fill the slot. The figure a widget leads with (a score, the calorie total, the cycle
day) is a tilted sticker, names are bold, captions take the secondary colour and two rows are separated by
the theme's divider. Glance cannot rotate a view or load a font, so `widgets/scoreStickers.ts` draws a
plated sticker with Skia into `widgetsDirectory` (tilt, plate and display font). The file name holds
everything that changes the picture; an unused one is deleted after the next publish, and a failed drawing
falls back to a level tile. iOS draws the sticker with SwiftUI modifiers inside WidgetKit's own shape, with
no card of its own.

Balance Scores stacks two scores in rows; a lone score is one large sticker, with its name above it when
the name does not fit beside it. Text is never cut: the layout picks the largest size that fits from
`widgetWidthDp`, `widgetHeightDp` and `fontScale` (`patches/expo-widgets+*.patch`), and drops the caption
when none does. `androidWidgetLayout.test.ts` checks every label and caption in every language, so a longer
translation of `widgets.balance.*` or the balance `bands` fails there: shorten the copy.

Nutrition shows the date, the calorie sticker over the target (and a calorie bar when there is room) beside
a labelled bar per macro; under 240dp the macros take the Home card's short names in their colours. Cycle
shows the day as a sticker beside "Musclog" and "Day", or the brand and a prompt while a cycle or whole-app
lock is on. Activity Heatmap shows each source's squares under its name, with the divider between them.
Widget layouts are serialized and evaluated in isolation, so a layout function may use only its imports and
locals: each Android file repeats the card frame (the layout test pins the frames identical), both Nutrition
widgets are one function (`widgets/AndroidNutritionCard.tsx`), and `widgetFamily` from the environment
chooses small versus medium on iOS. The root stays a button because that is the interaction target behind
the deep link. The Android runtime ignores weights, so the calorie column has a fixed width and the macro
column, as the row's last child, fills the rest; a value is pushed to the far edge by stacking a
full-width, end-aligned row over its label in a `Box`. Android text takes about 1.34 times its size in
height, which is what the layouts budget. `widgets/__tests__/androidWidgetLayout.test.ts` evaluates each
Android layout and fails on a view or modifier the runtime would silently ignore (such as `weight`), a
macro column left narrower than 110dp on the 250dp minimum footprint, or content taller than its card.
The camera artwork is at most 512px: WidgetKit refuses
to archive an image larger than the widget (`imageTooLarge`) and keeps showing the last good render.
