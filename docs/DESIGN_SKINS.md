# Skins

See [Design system](DESIGN.md) for the broader design system.

A theme is a palette plus a **skin**: the numbers for shape, outline, offset plate, cut, decoration, display
type and press motion. `platework` defines the skins (`FLAT_SKIN`, `PLATED_SKIN`, `MEMPHIS_SKIN`) and draws them, the flat ones from
`src/flat/` (see [The `platework` package](DESIGN.md#the-platework-package)); `isPlated` and `hasBackground` are independent user toggles (`theme_plated` and `theme_background`,
available inside the theme picker and in the website theme popover) rather than theme JSON flags.
When a toggle is unset (`null`), `defaultPlatedFor` and `defaultBackgroundFor` in `theme.registry.js` default both to
`true` for `skinPalette: 'memphis'` (`kinetic-retro`, `kinetic-retro-light`) and `false` for `skinPalette: 'theme'` (the
other seven themes, including Scope). A new install stores `NEW_INSTALL_LOOK` (Scope with both toggles on) over those
per-theme defaults, and the website shows it to a visitor with nothing stored. `skinIdOf(themeId, isPlated)` picks `'flat'` when `!isPlated`, `'memphis'` when
`skinPalette === 'memphis'`, and `'plated'` when `skinPalette === 'theme'`. `resolveTheme(themeId, { isPlated, hasBackground })`
in `theme.ts` caches the four `(isPlated, hasBackground)` combinations per theme (returning `THEMES[themeId]` when matching
the defaults) and resolves the skin via `resolveSkin` (`platework/src/theme/skin`) into `useTheme().skin`. Both plated skins share the same
geometry and display face — thick outlines, hard offset plates instead of soft shadows, chamfered and slanted slabs,
squiggles, triangles, halftone dots, spark dashes and stairs, sticker icons and a heavy italic display face — while the
theme file's `skinPalette` (`'theme' | 'memphis'`) decides whether `tones` (`createPaletteTones`) and `MemphisBackground`
strokes (`createBackgroundPalette`, stored on `skin.background`) derive from the theme's own neutral surfaces and brand ramp
(`plated`) or use `MEMPHIS_SWATCHES` and `MEMPHIS_TONES` (`memphis`). The plan and its status are in `docs/RETRO_THEME_PLAN.md`.
The toggles are independent: `isPlated` picks the plated geometry, and `hasBackground` alone draws `MemphisBackground`.
For System, the native picker previews both palettes in `DEFAULT_THEME_BY_MODE` because the current app theme can override the colour scheme reported by React Native. Applying System restores device control.

| Skin property                  | flat                              | plated                            | memphis                              |
| ------------------------------ | --------------------------------- | --------------------------------- | ------------------------------------ |
| `outline` regular / strong     | 0                                 | 2 / 3                             | 2 / 3                                |
| `plateOffset` sm / md / lg     | 0                                 | 4 / 6 / 8                         | 4 / 6 / 8                            |
| `cut` chamfer / slant / jitter | 0                                 | 12 / 8 / 3                        | 12 / 8 / 3                           |
| `pressTravel`                  | 0                                 | 1                                 | 1                                    |
| `decorDensity`                 | 0                                 | 1                                 | 1                                    |
| `displayFont`                  | none                              | Rubik 800 italic                  | Rubik 800 italic                     |
| `tones` / `swatches`           | `null` / `null`                   | `createPaletteTones` / `null`     | `MEMPHIS_TONES` / `MEMPHIS_SWATCHES` |
| `skin.background`              | theme (`createBackgroundPalette`) | theme (`createBackgroundPalette`) | memphis (`createBackgroundPalette`)  |

- **Components read numbers, never a theme id.** `isPlated(skin)` and the offsets decide what is drawn; a new look is a
  new skin, not a branch. `deslopGuards.test.ts` fails on a theme id spelled in a component outside the theme picker.
- **The type says which skin it is.** `Skin` is `FlatSkin | PlatedSkin`, and only a plated one (`id: 'plated' | 'memphis'`)
  has `tones` and a display face (`swatches` is non-null only on `memphis`). `isPlated(skin)` narrows to `PlatedSkin`, so a
  component drawn under both writes its flat colour in the other arm; a component drawn only when plated calls
  `usePlatedSkin()` (on a flat skin it returns stand-in tones with every size zero) and needs no fallback.
- **A skin's colours are its own.** For `memphis`, `MEMPHIS_SWATCHES` (the twelve Memphi colours) and `MEMPHIS_TONES` (a
  fill, its ink, a softer ink and the plate behind it) live in `platework/theme/skin`; ink is black on every swatch except purple,
  which takes white. For `plated`, `createPaletteTones` derives the same tone slots from the theme's neutral surfaces and
  brand ramp, and `createBackgroundPalette` populates `skin.background` for both palettes. Components receive a tone and
  never write a hex (the guard fails on one under `components/skin/`). Bright surfaces carry their own ink: the Daily
  Summary card reads `colorfulCard.ink`, which equals the text ink on the flat themes, and `platework/theme/audit` checks it.
- **The plate is a layer, never a shadow.** A sibling `View` or a path in the slab's SVG, offset down and right, with the
  wrapper padded by the offset so a press (the face moving by `pressTravel` times the offset) never moves the layout.
  No `shadowColor`, `boxShadow` or `elevation`, so the halo rule stands and Android 8 draws the same thing. Reduced
  motion makes the press instant and nothing loops.
- **Two tiers.** `rect` is Views only and is the form for anything repeated in a list; `slab` is one SVG path and is for
  hero cards, sheets, dialogs and buttons, about a dozen on a screen at most. The flat skin renders today's plain `View`.
- **A plated surface is three views, so a caller's style has two homes.** Margin, flex and position belong to the
  outer wrapper; padding, alignment and gap to the face (`splitSkinStyle`). A surface bounded by its parent's height
  takes `constrainContent`, or its scroller grows instead of scrolling.
- **Every field shares one face: `FieldSurface`** (`platework/src/skin/FieldSurface`): the dark tone, no plate, the
  regular outline (strong and primary-coloured while focused, error-coloured while invalid) and, by default, the slab
  tier with a small cut (`cutScale` 0.4) so a text input, a drop-down selector, a stepper value and a search field
  all lean the same way. A field is a slab because forms hold a handful, never a list; a row repeated in a list keeps
  `tier="rect"`. A new field-like control wraps its box in `FieldSurface` instead of styling a border.
- **Lists and switches are one plated card.** `PlatedList` (`platework/src/skin/PlatedList`) is the card behind `ListGroup` (unless `flush`) and `ToggleInput`: dark tone, `md` plate, regular outline and solid dividers as thick as the outline, edge to edge. `ListGroupContext` carries each row's `index`, so `SettingsCard` cycles its sticker tone and tilt down the list and ends in a yellow chevron chip that presses into its plate; a plated subtitle may take two lines rather than be cut off. Rows take `padding.lg` across and `gap.base` between parts, because the plate and outline already use up room. A row's padding and gap go on an inner `View`, never on a `Pressable` style function, which NativeWind drops on web. Every switch is `Switch` (`platework/src/components/Switch`), the one file allowed to import React Native's (ESLint enforces it), so no screen can stay flat by accident. Plated, it is a square-cornered track with a hard plate: on is the primary tone with a black outline and a yellow knob carrying a check, off is the dark tone with a light outline and a grey knob, so state never rests on colour alone. A caller-built icon tile inside a `ToggleInput` row is left as the caller drew it.
- **Selectable rows are stickers.** `OptionsSelector` and `OptionsMultiSelector` draw each row through `platework/src/skin/PlatedOptionRow`: `sm` plates that cycle through the tones down the list, a tilted framed tile for the icon or photo, and a square checkbox or round radio that turns yellow with a check. A selected row fills with the primary tone. Rect tier only, since these lists are long.
- **Food search results are stickers too.** `FoodSearchItemCard` and the saved-meal rows of the food search draw through `platework/src/skin/PlatedResultRow`: the option row's cycling plates and tilted tile, plus a square primary-tone add key. A tile is never blank; a food with no photo, or one that fails to load, shows its icon.
- **Macro tiles wear their chart colour.** The tiles on Food details are lilac, green and yellow slabs for protein, carbs and fat (`MACRO_TONES` in `constants/macroTones.ts`, the mapping the charts use), with the figure in the display face, sized from the measured tile. The "Additional nutrition" box under them (`AdditionalNutritionCard`) is a plated list like a settings list, with its title on a cyan band in the display face.
- **Camera controls are stickers.** Close, torch, gallery, energy unit and note are square plated keys, the mode picker is a paper bar with a green chip, and the shutter is a yellow coin like the bottom bar's camera button. Each is opaque with its own ink, so it stays legible over the preview.
- **A bar label gets its whole slot.** In a plated skin the camera coin takes its own width, the chip and the labels have next to no side padding, and a label that is still too long shrinks (`fitLabelFontSize`, never below 9). Keep a bar label (`home.navigation.*`) to one short word.
- **A slider has a square knob.** Plated, `Slider` draws an outlined track and a yellow knob on a hard plate over the native slider, which stays barely visible to keep touch and accessibility; `thumbColor` and `trackColor` apply to flat themes only.
- **The calorie target is a hero slab.** `CalorieTargetCard` is a primary-tone slab with a pink plate, display-font figure, plated plus and minus keys and a tilted chip for deficit, surplus or maintenance.
- **The first-workout plan preview is a hero slab over stickers.** `PlanPreviewCard` (`components/onboarding/PlanPreviewCard.tsx`) puts the plan name and tilted stat chips on a primary-tone slab with a pink plate, then gives each day its own row on a cycling plate, never boxes inside a box.
- **A titled section is a band card.** `PlatedBandCard` (`platework/src/skin/PlatedBandCard`) is a plated card with its title in the display face on a coloured band, and optional sticker, subtitle and square keys, which drop under the title when it needs the room. Past workout details uses it for the volume trend, the muscles worked and every exercise (tones cycle down the list, with the plate matching); above them the total time is a primary-tone hero slab over two `PlatedStatTile`s, and a best set is a yellow sticker row.
- **Lists of workouts, sessions and templates are band cards too.** The workout history list (`PlatedHistoryCard`),
  Browse templates (band colour = difficulty, named in the subtitle), the workout preview's exercises and set tables,
  and its recommendation rows are `PlatedBandCard`s. Figures under a band are a `CardStatRow` (ruled cells, not
  boxes), small facts are tilted `PlatedChip`s, `onPress` makes the whole card press into its plate, and list tones
  cycle through `listCardTone(index)` (`platework/src/theme/skin`). The preview's name, description and volume sit on a primary
  hero slab (`PlatedSessionHero`).
- **The template set editor is a band card per set.** `TemplateSetCard` cycles the tone down the sets, with a sticker for
  the set type and paper keys for the set type and delete. The keys drop under the title only when both don't fit
  (`trailingWraps="whenNeeded"`), and the sticker is left out on a cramped screen (`useIsCramped`).
- **No bare tiles or pill clusters on Retro.** A list row is a plated option card with a sticker or plated
  thumbnail (data lists, exercise lists, the session overview, food results); a round icon tile is a `Sticker`
  (notifications, modal headers, avatars, accordion icons; a picture inside one is `StickerPhoto`); profile stats are
  toned cards and Progress figures
  are `PlatedStatTile`s under `PlatedSectionHeading`s, with chart sections as band cards. An exercise's facts over
  its photo are `PlatedChip`s with a caption.
- **A header's icon action is `IconButton variant="header"`**: a bare icon on flat themes, a square plated key on
  Retro, so it matches the back button. It takes `flatInk`, not `color`, because the Retro key always draws its own
  ink. A header's three-dot menu is `HeaderMenuButton` (`platework/src/components/HeaderMenuButton`). Don't put a
  `MenuButton` in a screen or modal header.
- **Build a figure or a row once and let the skin choose only the drawing.** A component that draws both skins
  computes its labels, values, tones and order one time (`buildProgressInsightGroups`, `SetRow`'s `face`) and forks
  only the surfaces, so a photo, a status colour or a current-item mark cannot exist in one skin and not the other.
- **A logged set table is `WorkoutSetTable`** (`components/WorkoutHistorySetRow.tsx`), never a header and rows put together by
  hand. On a plated skin the header is a primary band with ruled columns in the display font, each row is a dark slab (the
  current set a yellow one) ruled from the one above, the index is a `Sticker` (orange for a warm-up) and a set note sits
  under the row as a `SetNote` callout (a `StickyNote` icon and the text on a wash of the row's own ink, the same icon the session's
  exercise notes use); flat themes keep the quiet header and the accent-tinted current row and draw the note on `background.tint`.
- **A finished workout's figures are one summary.** `PlatedWorkoutSummary` (total time on a primary slab, then volume, calories
  and personal records as `PlatedStatTile`s) draws it on Past workout details and on the workout summary screen; flat themes use
  one card with the time large and the same cells under it. A section heading above loose cards is `PlatedSectionHeading`.
- **A logged food is a summary too.** `PlatedFoodLogSummary` puts the name and the date and time on a primary slab, then meal type and portion as two `PlatedStatTile`s (orange and cyan bands, clear of the macro tiles below) with an icon in the band; flat themes keep one card.

- **Only what can be pressed looks like a button.** An offset plate, or a solid tone fill around a label, says "press me". A
  figure is a `PlatedStatTile`, a split readout with its label on a tone band over a dark value and no plate
  (a plated `StatStrip` draws each readout as a `PlatedStatTile` banded in its `plateTone`; a tappable one is the same
  tile raised on a plate). A figure inside a card row (food and workout cards) is a `PlatedFact`: a small toned chip with no plate.
  A section heading (`PlatedSectionHeading`) is underlined text, not a plated tag. A disabled control drops its plate and
  turns dashed and dimmed; a momentary lock (saving, capturing) passes `PlatedKey` `busy` instead, which keeps the look.
- **A status callout is a bright slab.** `InfoCard` takes the tone of its variant (accent cyan, success the primary green,
  warning orange, neutral dark) with that tone's ink for all its text, a strong outline, an `md` plate and a tilted
  `Sticker` for the icon, which gives way when the layout is cramped. A callout that can expand presses into its plate.
- **A hand-built box or button uses `SkinBox` / `SkinPressable`** (`platework/src/skin/SkinBox`), never its own border and fill alone. Flat, both render the `View` or `Pressable` they replaced, class for class. Plated, the box becomes an `sm` plate (`nested` leaves the plate off and is only for a box inside another card; a box sitting on the page keeps it): placement classes stay outside, padding and layout stay on the face, and its own background, border and radius are dropped (`platework/src/theme/skinBox`). Plated, `onLayout` reports the outer view, outline and plate included, while a height style goes to the face, so never feed a measured size back into the same box (it grows on every layout): measure a plain `View` inside it. Neither adds an accessibility role, so a card holding its own buttons never becomes a button around them on web; pass the role where it is one. `tone` says what it means: `info` cyan, `success` and `primary` green, `warning` orange, `error` pink, `highlight` yellow, `feature` lilac, none the dark tone. Inside a bright tone every `text-*` class is re-pointed to the box’s ink, and a dark plated surface nested in it gets the theme’s colours back (`RestoredInkContext`). A colour picked in JavaScript (an icon, a `style` colour) is not re-pointed: take `useSkinInk(tone) ?? <the flat colour>`. The on-accent ink (`text-text-on-accent`) in a box that is itself the accent surface (`primary`) resolves to the box’s ink, so a selected label never vanishes into its own fill.
- **An icon tile or round icon badge is `IconBadge`** (`platework/src/components/IconBadge`), or `Sticker` with `flatClassName` when the flat form is built from classes: the tinted circle or tile on a flat theme, an outlined sticker when plated. A boxed `ListRow` (`card`, `filled`) and a date or time field plate themselves.
- **`components/__tests__/skinnedCardsGuard.test.ts` fails on a rounded card built from a plain `View` or `Pressable`.** A file that draws its own skin branch, or a box that must stay flat (a picture frame, a chart tooltip, the dense set table), is listed there with its count and reason.
- **The smaller controls have plated forms of their own.** A filled or elevated `IconButton` is a square dark key and a media one a paper key, both in the same footprint; a ghost one stays bare, like a text link. `SegmentedControl` plates its pill form too, `ListAddButton` is a plated row with a plus sticker, `QuoteCallout` is an info box, and underline tabs become `ScrollableChipRow` chips. Hand-built choice cards draw through `PlatedOptionCard`.
- **One shape, one component.** A small square plated button is `PlatedKey` (`platework/src/skin/PlatedKey`), the
  centred dialogs (`CenteredModal`, `ConfirmationModal`) take their box from `DialogSurface`
  (`platework/src/components/DialogSurface`) in both skins, and rows that lean in turn take `tiltFor(index)`.
- **Decoration is furniture.** Static, hidden from assistive technology (`DECORATIVE_SVG_PROPS`), `pointerEvents="none"`,
  behind the content, and nothing at all when `decorDensity` is 0. A guard checks every file under `components/skin/decor/`.
- **One display face, for headings and hero numerals.** Rubik ExtraBold Italic, loaded only while a plated skin
  (`plated` or `memphis`) is active, with the system bold italic until it arrives; body text, inputs and tabular numbers
  keep the system font.
- **The launcher icon follows the skin.** The `flat` skin recolours the glossy tile. `scripts/theme-icon-plated.js` draws the `plated` slab in the theme colours and `scripts/theme-icon-memphis.js` draws the decorated `memphis` version. Plated artwork has separate layouts for the round Android launcher mask, the opaque iOS square and the transparent Google Play listing icon.
- Radii and border widths stay the global ones. The public website draws the same plated look from one stylesheet
  (`components/website/retroSkinCss.ts`): `memphis` styles `<html data-skin="memphis">` with `MEMPHIS_SWATCHES` and
  `MEMPHIS_TONES`, and `plated` uses CSS variables derived from the theme under `html[data-skin="plated"]`. Pages name
  their blocks with inert `site-*` classes and carry no skin styles of their own. Behind every page `WebsiteWrapper` draws
  `SiteBackground`, the app's Memphis drawing as static SVG coloured from `skin.background` through per-theme CSS
  variables (`siteBackgroundCss`) and shown by the pre-paint script's `data-background`, so it is there on the first
  paint (never through `useTheme`, which knows the theme only after hydration), repeated at its own 360 by 760 size (stretched over a
  desktop window it would grow about five times), so an outlined control with no solid fill of its own takes `site-solid`
  to stay opaque. The background has
  four drawings (`platework/src/skin/memphisArt`) sharing its colours and line weights: when the app starts it picks
  three different ones, for screens, full-screen modals and bottom sheets (`MemphisBackground`'s `surface`), and keeps
  them until it is closed, while the website always repeats the first, so it does not change from page to page. A new
  element goes near an edge of the 360 by 760 canvas, where content leaves it visible; a bottom sheet is short and
  takes the top of the drawing, so every drawing needs elements in its first 250 units. Shapes are limited to
  the home page's hero and closing block when plated (`data-skin="plated"` or `data-skin="memphis"`), and the patterned
  background draws whenever `theme_background` resolves on. How faint the whole background is (grain and shapes, app and website) is the theme file's
  `backgroundStrength` (`themes/<id>.json` in `platework`, read as `skin.backgroundStrength`): 1 draws the colours at full
  strength, 0 hides it.
