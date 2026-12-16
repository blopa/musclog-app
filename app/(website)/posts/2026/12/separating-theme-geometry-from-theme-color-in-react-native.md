---
title: 'Separating theme geometry from theme colour in React Native'
date: '2026-12-16'
category: 'engineering'
description: 'How I decoupled plated skin geometry and background patterns from Retro Memphis colours in Musclog, derived high-contrast plated tones from any theme palette, and kept first paint flash-free across native and static web.'
tags: ['Musclog', 'React Native', 'Expo', 'TypeScript', 'Design', 'Themes', 'Open Source']
---

When I first built the Retro themes for [Musclog](https://github.com/blopa/musclog-app), each theme JSON held two boolean flags: `isPlated` and `hasBackground`. Flip both on, and you got thick outlines, hard offset shadows, bevelled corners, italic Rubik headings, and a patterned backdrop.

It looked clean when only **Retro Dark** and **Retro Light** set those flags. Then I tried turning both flags on for **Scope**, a dark charcoal theme with lime accents, and got neon pink, yellow, cyan, and purple cards sitting in front of pink zigzags.

Geometry and colour were welded together. Here is how I pulled them apart so plated cards and background patterns work as independent toggles across all nine themes, on iOS, Android, and the static website.

## The bug I did not see with one theme

Originally, `resolveSkin()` treated `isPlated: true` as a synonym for the Memphis palette: `MEMPHIS_SWATCHES` and `MEMPHIS_TONES`. `MemphisBackground` imported `MEMPHIS_SWATCHES` straight from `theme.skin.js`.

As long as the only plated themes were the two Retro ones, that shortcut was invisible. The moment a second theme tried to wear the same geometry, it dragged the entire 1990s candy palette along with it.

![The Scope Home screen wearing the Retro candy colours: pink, cyan, purple and green plates on a charcoal theme](/images/blog/2026/12/plated-scope-candy-bug.webp 'Before: Scope with the Memphis palette (reproduced)')
![The Scope Home screen with plates and borders in its own muted lime and charcoal](/images/blog/2026/12/plated-home-scope.webp 'After: Scope with its own palette')

The fix needed two axes instead of one:

1. **Geometry** (`flat` vs. `plated` / `memphis`): outlines, offset plates, corner cuts, press travel, and display font.
2. **Skin palette** (`theme` vs. `memphis`): where the fills, ink, plates, and background strokes come from.

## Splitting geometry from palette

In `theme.skin.js`, I extracted the shared structural constants into `PLATED_GEOMETRY`, and both `PLATED_SKIN` and `MEMPHIS_SKIN` spread it:

```js
const SKIN_IDS = Object.freeze(['flat', 'plated', 'memphis']);

const PLATED_GEOMETRY = Object.freeze({
  outline: Object.freeze({ regular: 2, strong: 3 }),
  plateOffset: Object.freeze({ sm: 4, md: 6, lg: 8 }),
  cut: Object.freeze({ chamfer: 12, slant: 8, jitter: 3 }),
  pressTravel: 1,
  decorDensity: 1,
  displayFont: Object.freeze({ family: 'Rubik_800ExtraBold_Italic' }),
});

const PLATED_SKIN = Object.freeze({ id: 'plated', ...PLATED_GEOMETRY });
const MEMPHIS_SKIN = Object.freeze({ id: 'memphis', ...PLATED_GEOMETRY });
```

In `theme.registry.js`, each theme JSON declares `skinPalette` (`'theme' | 'memphis'`, defaulting to `'theme'`), and `skinIdOf(themeId, isPlated)` picks the skin ID:

```js
function skinIdOf(themeId, isPlated = defaultPlatedFor(themeId)) {
  if (!isPlated) {
    return 'flat';
  }

  return THEME_DEFINITIONS[themeId].skinPalette === 'memphis' ? 'memphis' : 'plated';
}
```

In `utils/skin.ts`, `PlatedSkin` covers `id: 'plated' | 'memphis'`, while `FlatSkin` covers `id: 'flat'`. Because every skinned component in the app already checks `isPlated(skin)` (which simply tests `skin.plateOffset.md > 0`) and reads `skin.tones`, zero screen components needed branching on theme IDs or skin IDs.

## Deriving plated tones from any theme palette

The harder problem was building all eight `ToneName` slots (`dark`, `primary`, `yellow`, `paper`, `cyan`, `pink`, `orange`, `lilac`) for a normal theme without inventing new hues.

`createPaletteTones(palette, mode)` in `theme.skin.js` derives every fill, plate, ink, soft ink, and outline strictly from the theme's neutral surfaces and brand ramp. Two small helpers enforce contrast on every slot:

```js
function pickOutline(fill, preferred, fallbacks) {
  for (const candidate of [preferred, ...fallbacks]) {
    if (contrastRatio(candidate, fill) >= 3) {
      return candidate;
    }
  }

  return fallbacks[fallbacks.length - 1];
}

function makePaletteTone(fill, plate, outline, preferredInks) {
  const ink = readableInk(fill, [...preferredInks, '#000000', '#ffffff']);
  const blendedSoft = mixHex(ink, fill, 0.2);
  const inkSoft = contrastRatio(blendedSoft, fill) >= 4.5 ? blendedSoft : ink;

  return Object.freeze({
    fill,
    plate,
    ink,
    inkSoft,
    outline: pickOutline(fill, outline, ['#000000', '#ffffff']),
  });
}
```

Every derived tone across all seven non-Retro themes (dark and light) is guaranteed to clear at least 4.5:1 for `ink` and `inkSoft`, and at least 3:1 for `outline`.

`MemphisBackground` (`components/skin/MemphisBackground.tsx`) dropped its direct `MEMPHIS_SWATCHES` import and now reads `skin.background`, which `resolveSkin()` populates via `createBackgroundPalette(skinPalette, effectivePalette, mode)`. When `skinPalette` is `'theme'`, the grain, zigzags, curves, and dots pull from `palette.textPrimary`, `palette.textSecondary`, `palette.brandPrimary`, `palette.brandDeep`, and `palette.brandBright`. That means even a `flat` theme with the background pattern switched on draws in its own palette.

## The two places palette-derived tones almost bit me

### Nested tones (`yellow` on `primary`, `pink` behind `primary`)

A few components layer tones on top of each other rather than sitting alone on the screen background:

- `Switch` (`components/theme/Switch.tsx`) draws a `tones.yellow` thumb inside a `tones.primary` track.
- `CalorieTargetCard` (`components/nutrition/CalorieTargetCard.tsx`) draws a `tones.primary` hero card with `plateTone="pink"` behind it.

When I first mapped `yellow` and `pink` to neutral surface greys, the switch thumb disappeared into dark cards and the calorie plate merged with the surface behind it. Mapping `yellow` to a crisp off-white brand tint (`mixHex(palette.textPrimary, palette.brandPale, 0.18)` in dark mode, `mixHex(palette.surfaceCard, palette.brandPrimary, 0.08)` in light mode) and `pink` to a deep muted brand shade (`mixHex(palette.brandSurface, palette.brandDeep, 0.22)` in dark mode, `mixHex(palette.surfaceAccent, palette.brandPrimary, 0.2)` in light mode) kept nested controls and plates legible without introducing rainbow hues.

![The nutrition plan on plated Scope: the calorie target card with its darker lime plate behind it](/images/blog/2026/12/plated-nutrition-plan-scope.webp 'CalorieTargetCard: a primary card on a pink-slot plate')
![Two switches on plated Scope, each with an off-white thumb inside a lime track](/images/blog/2026/12/plated-settings-switches.webp 'Switch: a yellow-slot thumb in a primary track')

### Charts (`chartSkinStyle`)

In `components/charts/chartConstants.ts`, `chartSkinStyle(theme)` remaps `colors.status.*` series onto `tones.primary.fill`, `tones.pink.fill`, `tones.cyan.fill`, `tones.orange.fill`, `tones.yellow.fill`, and `tones.lilac.fill` on Retro.

On a palette-derived `plated` theme, `tones.cyan.fill` is `palette.surfaceAccent` — a dark charcoal or olive surface in dark mode. Remapping chart lines onto surface tones would hide data lines on top of a dark card.

Because `resolveSkin()` sets `swatches: MEMPHIS_SWATCHES` for `memphis` and `swatches: null` for `plated`, checking `if (!skin.swatches)` lets `plated` keep the theme's own semantic `colors.status.*` palette while still drawing the plated `outlineColor` and `outlineWidth`:

```ts
export function chartSkinStyle(theme: Theme) {
  const { skin, colors } = theme;

  if (!isPlated(skin)) {
    return null;
  }

  if (!skin.swatches) {
    return {
      palette: [
        colors.accent.primary,
        colors.status.info,
        colors.status.purple,
        colors.status.warning,
        colors.status.rose,
        colors.status.indigo,
      ],
      semanticColors: new Map<string, string>(),
      outlineColor: skin.outlineColor,
      outlineWidth: skin.outline.regular,
    };
  }
  // ...Memphis tone remapping
}
```

![A calories bar chart with a weight line on plated Scope, the line in a rose colour that stands out from the lime bars](/images/blog/2026/12/plated-weight-calories-scope.webp 'Palette-derived: semantic colours')
![The same calories and weight chart on Retro Dark in candy swatch colours](/images/blog/2026/12/plated-weight-calories-retro.webp 'Memphis: swatches')

## Tri-state settings (`boolean | null`) and caching

I removed `isPlated` and `hasBackground` from all nine `data/themes/*.json` files and added `theme_plated` and `theme_background` in `constants/settingDefinitions.ts` using `optionalBooleanSetting`:

```ts
const optionalBooleanSetting = (type: string): SettingDefinition<boolean | null> => ({
  type,
  defaultValue: null,
  parse: (raw) => (raw === 'true' ? true : raw === 'false' ? false : null),
  serialize: (value) => (value === null ? '' : String(value)),
});
```

Why `boolean | null` instead of `boolean`? Because `null` means "follow the active theme's default":

```js
function defaultPlatedFor(themeId) {
  return THEME_DEFINITIONS[themeId].skinPalette === 'memphis';
}

function defaultBackgroundFor(themeId) {
  return THEME_DEFINITIONS[themeId].skinPalette === 'memphis';
}
```

Existing Retro users, Android install-referrer Retro installs, and pinned `<ThemeScope themeId="kinetic-retro">` previews stay plated and patterned when `null`. Once a user explicitly flips either toggle, their `true` or `false` choice persists across whichever theme they pick next.

In `theme.ts`, `resolveTheme(themeId, overrides)` resolves the effective flags, returns the prebuilt `THEMES[themeId]` object when both match the theme's defaults, and caches non-default combinations in `resolvedThemeCache`:

```ts
const resolvedThemeCache = new Map<string, Theme>();

export function resolveTheme(
  themeId: ThemeId,
  overrides?: { isPlated?: boolean | null; hasBackground?: boolean | null }
): Theme {
  const defaultPlated = defaultPlatedFor(themeId);
  const defaultBackground = defaultBackgroundFor(themeId);
  const plated = overrides?.isPlated ?? defaultPlated;
  const background = overrides?.hasBackground ?? defaultBackground;

  if (plated === defaultPlated && background === defaultBackground) {
    return THEMES[themeId];
  }

  const key = `${themeId}:${plated ? 1 : 0}:${background ? 1 : 0}`;
  let cached = resolvedThemeCache.get(key);
  if (!cached) {
    cached = buildTheme(themeId, plated, background);
    resolvedThemeCache.set(key, cached);
  }

  return cached;
}
```

With nine themes and four `(plated, background)` combinations each, there are at most 36 frozen `Theme` objects in memory, so `ThemeContext` renders never allocate fresh theme trees.

## Keeping first paint flash-free on native and static web

Both toggles had to survive cold start without flashing the wrong geometry:

- **Native (`utils/settingsMirror.ts`)**: I added `themePlated` and `themeBackground` (`boolean | null`) to `MirroredSettings` in AsyncStorage, parsed through `parseOptionalBoolean` so older cached mirrors without those keys still hydrate cleanly as `null`.
- **Web (`utils/themeMirror.ts` & `utils/themePrepaint.ts`)**: `ThemeMirror` in `localStorage` now records `skinId`, `plated`, and `background`. Before React hydrates, the inline `themePrepainter` script reads `mirrored.skinId` (falling back to `skins[themeId] || 'flat'`) and sets `html[data-skin]` directly on `document.documentElement`:

```ts
document.documentElement.setAttribute('data-theme-id', themeId);
const skin = (mirrored && mirrored.skinId) || skins[themeId] || 'flat';
document.documentElement.setAttribute('data-skin', skin);
```

- **Website CSS (`components/website/retroSkinCss.ts`)**: Rather than duplicating selectors, I parameterised `surfaceRulesFor`, `blogRulesFor`, `stateRulesFor`, and `landingRulesFor` over a `SkinCssTokens` table, emitting both `html[data-skin="memphis"]` (`MEMPHIS_TOKENS`) and `html[data-skin="plated"]` (`PLATED_TOKENS`), plus `platedToneRules()`. Every plated rule uses only `--c-*` CSS variables (`rgb(var(--c-accent-primary))`, `rgb(var(--c-bg-card))`, and so on) with zero hex literals — enforced by `components/website/__tests__/retroSkinCss.test.ts` against both `darkCssVariables` and `lightCssVariables`.

![The Musclog website home page on Scope, with chamfered buttons and lime plates](/images/blog/2026/12/plated-website-scope.webp 'The plated skin on Scope')
![The same website home page on Retro Dark, with candy coloured plates](/images/blog/2026/12/plated-website-retro-dark.webp 'The memphis skin on Retro Dark')

If you want to see how the toggles look in the app and on the website, read [Plated style and background pattern for every theme](/blog/2026/12/plated-style-and-background-pattern-for-every-theme) or the original [Retro Dark announcement](/blog/2026/12/musclog-has-a-retro-theme-and-it-is-my-1990s-childhood-on-your-phone). All of the theme, skin, and prepaint code is in [the repository](https://github.com/blopa/musclog-app).
