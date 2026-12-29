---
id: appearance
title: Appearance
summary: "Nine colour themes plus System, plated and background toggles for any theme, Loggy, language and units; theme changes can switch the launcher icon."
area: system
platforms: [android, ios, web]
status: shipped
keywords: [theme, dark mode, light mode, colours, palette, icon, Loggy, language, units]
routes:
  - /app/settings
sources:
  - components/modals/VisualSettingsModal.tsx
  - components/modals/ThemePickerModal.tsx
  - components/modals/ThemePickerPreview.tsx
  - context/ThemeContext.tsx
  - components/modals/BasicSettingsModal.tsx
  - theme.registry.js
  - services/installTheme.ts
  - database/seeders/prod.ts
  - database/services/appearanceSettings.ts
  - components/theme/themeConfig.ts
  - components/theme/flat/
  - theme.skin.js
  - constants/loggyTheme.js
  - utils/skin.ts
  - utils/slabPath.ts
  - utils/feedbackHaptics.ts
  - utils/pressRipple.ts
  - hooks/usePressRipple.ts
  - components/skin/
  - components/BottomPopUp.tsx
  - components/bottomSheetSwipe.ts
  - components/theme/MenuButton.tsx
  - components/theme/IconButton.tsx
  - components/skin/SkinReadout.tsx
  - components/theme/PlatedOverflowMenuKey.tsx
  - components/theme/ChevronIndicator.tsx
  - services/themeAppIcon.ts
  - constants/themeAppIcons.js
  - plugins/withThemeAppIcons.js
  - modules/theme-app-icon/
  - utils/themeMirror.ts
  - utils/themePrepaint.ts
  - utils/themeTransition.ts
  - utils/themeTransition.web.ts
  - components/theme/ThemeTransitionHost.tsx
  - components/theme/ThemeTransitionHost.web.tsx
  - utils/installReferrerTheme.ts
  - public/get.html
  - utils/favicon.ts
  - public/images/favicons/*.png
tests:
  - components/modals/__tests__/ThemePickerModal.dom.test.tsx
  - database/services/__tests__/SettingsService.test.ts
  - components/__tests__/BottomPopUp.skin.dom.test.tsx
  - components/__tests__/bottomSheetSwipe.test.ts
  - components/theme/__tests__/PlatedOverflowMenuKey.dom.test.tsx
  - components/theme/__tests__/ChevronIndicator.dom.test.tsx
  - utils/__tests__/feedbackHaptics.test.ts
  - components/theme/__tests__/controlHaptics.dom.test.tsx
  - utils/__tests__/pressRipple.test.ts
  - hooks/__tests__/usePressRipple.test.ts
  - components/__tests__/pressRippleCoverage.test.ts
  - components/theme/__tests__/pressRipple.dom.test.tsx
  - components/theme/__tests__/ListRow.ripple.dom.test.tsx
  - components/skin/__tests__/SkinPressable.ripple.dom.test.tsx
  - constants/__tests__/themeAppIcons.test.ts
  - services/__tests__/themeAppIcon.test.ts
  - plugins/__tests__/withThemeAppIcons.test.ts
  - services/__tests__/installTheme.test.ts
  - utils/__tests__/installReferrerTheme.test.ts
  - database/seeders/__tests__/prodInstallTheme.test.ts
  - components/website/__tests__/playSplitPage.test.ts
  - utils/__tests__/favicon.test.ts
settings: [theme, theme_plated, theme_background, show_loggy, animated_loggy, haptic_feedback, language, unit_system]
related: [settings, navigation, onboarding, website, whats-new]
runtime: [android, web]
---

# Appearance

## Overview

Appearance is how Musclog looks and speaks: which colour palette it uses, whether the Loggy mascot appears, which language the labels use and whether weights show in metric or imperial. A person changes these from Settings, so the controls are spread over two modals. The theme choice can also change the app's launcher icon so the home screen matches the app.

## Availability

- Theme, Loggy and language apply on Android, iOS and web. The palettes are defined once, one JSON file per theme in the `platework` package, and read through `theme.registry.js`. The package draws the plated controls; the flat ones are `components/theme/flat/`, used whenever the plated toggle is off.
- The launcher icon switch needs the native module `modules/theme-app-icon/`. Its index says it is `null` on web, in Jest, and in older builds; `services/themeAppIcon.ts` then returns without doing anything. Icons exist only in native builds made with the config plugin (`plugins/withThemeAppIcons.js`).
- Reduced motion has no switch in the app. Animations follow the operating system setting (AGENTS.md: Reanimated honours it by default).
- Large text has no switch either. The app follows the system text size and narrows cramped layouts (AGENTS.md: `isCrampedLayout`).
- No subscription is needed. All theme ids are available to everyone.

## Sub-features

- Plated style (`theme_plated`): independent toggle inside the theme picker that switches any of the nine themes (or System) between flat controls and plated geometry — thick outlines, hard offset plates, chamfered slabs, sticker icons in date/time fields, tone-coloured calendar selection, outlined time-wheel highlights and italic clock numbers, plus accented fullscreen modal headings and plated close keys in centered dialogs. Retro Dark and Retro Light (`skinPalette: "memphis"`) default to plated on using bright Memphis candy colours (`memphis`); the other seven themes (`skinPalette: "theme"`) default to plated off (`flat`) and derive plated tones from their own neutral surfaces and brand ramp (`plated`) when toggled on. Toggling it also switches the native launcher icon between flat/glossy and plated (or Memphis retro) variants. Figures on food and workout cards become small toned chips, and a disabled button loses its plate and turns dashed and dimmed.
- Readouts: passive stat tiles use neutral inset frames and a thin colour edge. On Home, streaks and activity lanes also sit inset; mood and heatmap labels are plain text. Steps, mood choices, day cells and quick actions keep their raised treatment.
- Overflow menus: with Plated style on, the three-dot menu in cards, rows and headers uses the same compact neutral key. Other actions such as back, close, share and info keep their own styles. Flat style keeps the original unplated menus.
- Chevron controls: expand a section, open a linked row, open a picker, or step through a date or exercise. With Plated on, the chevron uses a small neutral face unless its control is already plated. The original tap target remains the only action; flat style and noninteractive gesture hints are unchanged.
- Bottom sheets: drag the grip above the title down to dismiss a closable sheet. Small nudges or sideways drags do not close it. Starting a gesture on the body leaves its scrolling, fields and buttons alone. Loading and other non-dismissible sheets have no drag handle. The close button and backdrop keep their existing behavior. When a bottom sheet or centered dialog uses its built-in scrolling body, a small down arrow appears while more content is available below. Tap it to scroll to the end.
- Background pattern (`theme_background`): independent toggle inside the theme picker that turns on the stationary, low-contrast `MemphisBackground` texture (fine grain, zigzags, triangles, halftone dots and arcs) behind screens, `ScreenLayout`, `FullScreenModal`, and every page of the public website (where it repeats at phone size). Like Plated style, Retro Dark and Retro Light default to on (tuned to Memphis dark/light swatches) and the other seven themes default to off (drawing strokes from their own theme palette when toggled on).
- Colour theme: System, then Kinetic Depth, Kinetic Light, Kinetic Shock, Kinetic Volt, Kinetic Blush, Kinetic Varia, Scope, Retro Dark and Retro Light (labels from `settings.theme.options` in `lang/locales/en-us/settings.json`). System follows the device light or dark setting and uses the default dark or light theme. A new install, and a first visit to the website with no theme stored in the browser, starts on Scope with Plated style and Background pattern on, whatever the device's light or dark setting; anyone with a theme already stored keeps it, and someone upgrading from Musclog 1.x keeps the old default. Changing the theme or either skin toggle crossfades from the old screen to the new one; reduce motion (the OS setting) skips it.
- Loggy: "Show Loggy" (the mascot on welcome, empty and celebration screens) and "Animated Loggy" (he moves a little when he appears). The AI coach keeps its own picture when Loggy is hidden.
- Haptic feedback (`haptic_feedback`, on by default): one switch in the "Haptics" section under the Loggy section. It silences the app's touch haptics: a set logged, re-opened or skipped, saves and copies, a value stepped or a choice picked (stepper, segmented control, selection chip, tick box), the plated switch, long presses, a destructive confirmation or an undoable delete, an error snackbar, finishing a workout (a stronger pattern for a personal record), a scanned barcode and the voice hold. It does not silence the rest timer, which keeps its own "Haptic countdown" and firmness in Workout settings. Web never vibrates. On Android the cues use the platform's haptic constants, so the phone's touch-feedback setting applies too.
- Press ripple (Android only, no setting): a pressed icon button, chip, list row, note card, date selector, settings row or button shows the system touch ripple on top of its usual pressed fade; iOS and web are unchanged. Plated themes (Retro) draw their own press travel instead, except that the settings row keeps the ripple it already had. `SkinPressable` cards that do not clip their corners get none.
- Launcher icon: follows both the chosen theme and the Plated style toggle when changed (native only) — glossy when flat (including Retro Dark/Light with Plated style off), a clean theme-palette plated slab without Memphis doodles when plated on the other seven themes, and the Memphis retro icon when plated on Retro Dark/Light. On Android, the Plated icon uses a transparent background layer; the launcher decides how transparent areas appear. iOS icons retain an opaque background.
- Browser tab icon (web only, website and web app): follows the theme shown, and the Plated style toggle, as soon as either changes; a reload draws the right one before the page paints. It starts as Scope with Plated style, the new-install look. System shows the icon of the theme it resolves to.
- Install theme (Android): a first install through the Play listing experiment's Retro link opens in Retro Light or Retro Dark to match the device's light or dark setting (defaulting to Retro Dark if unknown), from the first screen of onboarding. The experiment is off until launched (`docs/GOOGLE_PLAY.md`).
- Language: one of ten (`lang/locales/`): English (US), Spanish (Spain), Dutch, Portuguese (Brazil), Russian, German, French, Italian, Polish and Turkish. The picker lists each language by its name from `languageLabels`.
- Units: Imperial or Metric, under "Profile and units". The stored data stays metric.

## User navigation

- Settings → "Appearance and home" (route `/app/settings`, modal `VisualSettingsModal`) holds the "Appearance" section — its "Appearance" card, which names the current theme, opens the full-screen "Choose a theme" preview with "Plated style" and "Background pattern" toggles — and the "Loggy" section with "Show Loggy" and "Animated Loggy", followed by the "Haptics" section with "Haptic feedback".
- Settings → "Profile and units" (`BasicSettingsModal`) holds the "Language" row, the "Units" choice and "Localization". Language can also be chosen from the Language icon at the top left of the onboarding landing screen.
- The same modal also holds the navigation bar slots, center button (Automatic, Camera or Voice to text; Automatic follows the focus and what the phone can run), food diary layout, Food shortcuts and home heatmaps. See [navigation](navigation.md), [food diary](food-diary.md), [food logging](food-logging.md) and [home](home.md).
- The website has its own language and theme popover (`WebsitePreferences`), which also exposes the plated style and background pattern toggles. It is documented on the website pages, not here.

## User journeys

1. Change the theme. Settings → "Appearance and home" → tap the "Appearance" card. Swipe on the live sample, use the arrows, or open "Browse all themes". The sample uses the same fixed demo content in each theme. Change either style toggle to see it in the sample. Tap "Use [theme]" to save all three choices and close; Back discards the preview. On a short screen the body scrolls and the footer stays reachable.
2. Switch to System. On Android and iOS, preview both Kinetic Light and Kinetic Depth. On web the sample follows the browser. Tap "Use System" to follow the device setting.
3. Launcher icon, Android. Apply a new theme or a changed "Plated style". A snackbar says "The app icon will change when you leave the app." The new icon shows after the app goes to the background.
4. Launcher icon, iOS. Apply a new theme or a changed "Plated style". The system asks to confirm the icon change; the app does not switch the icon on launch or after a restore.
5. Hide Loggy. Turn "Show Loggy" off. He disappears from the places above; the coach keeps its picture. Turn "Animated Loggy" off to keep him still.
6. Turn haptics off. Settings → "Appearance and home" → "Haptics" → switch "Haptic feedback" off. Logging a set, stepping a value, deleting something and finishing a workout no longer vibrate; the rest timer's countdown still does unless "Haptic countdown" is off in Workout settings.
7. Change language. Settings → "Profile and units" → "Language" → pick one, or use the Language icon at the top left of the onboarding landing screen. Labels change at once; food and exercise names stay as they were until "Translate foods" or "Translate exercises" is run.
8. Change units. "Profile and units" → "Units" → Imperial or Metric. Weights and heights show in the chosen unit; stored values are unchanged.
9. Plated style and background pattern. Toggle "Plated style" (`theme_plated`) or "Background pattern" (`theme_background`) in the theme picker and apply, or pick "Retro Dark" / "Retro Light" (which default to both toggles on until explicitly changed, while the other seven themes and System default to both off; a new install has both stored on, so they stay on when another theme is picked). Any theme with Plated style on reshapes buttons, cards, chips, tabs, text inputs, drop-down selectors, sheets, dialogs, the bottom bar and the charts into outlined blocks with a hard offset plate, titles and big numbers use the italic display face, and the camera button becomes an accented coin (yellow in Retro; the theme's own highlight tone in `plated` themes). In the food search every food and saved meal is a sticker row with a tilted tile and a square add key; on Food details the inset protein, carbs and fat tiles and the "Additional nutrition" card use the skin's tones (lilac, green, yellow and cyan band in Retro; the theme's own palette tones in `plated` themes); inside the camera the close, torch, gallery and note buttons are tilted square keys, the mode picker is a toned bar and the shutter is a coin. Settings lists become one outlined card with a hard plate and thick dividers: each row's icon is a tilted sticker and its arrow a chip that presses into its plate, and a subtitle may wrap to two lines. Toggles are a square switch with a plate, a track and a knob carrying a check when on, and a grey knob when off. Info, warning, error and success boxes become solid slabs with high-contrast ink, and hand-built buttons, choice cards (onboarding, goals, home actions, the food-not-found sheet), square icon keys, add rows, pill toggles and underline tabs take the same plated look. `/app/test/retro` draws every primitive whatever theme is picked. Turn "Plated style" and "Background pattern" off (or pick a theme whose defaults are off without overriding them) and the flat look returns. The 2.20.2 [What's new](whats-new.md) page also has a switch for Retro Dark.

10. Install from the Retro listing link (Android, fresh install, experiment active). The welcome screen is already Retro Light or Retro Dark to match the device's light or dark setting, and the choice is kept after onboarding; Appearance shows that Retro theme and any other theme can be picked. Any other new install, or one whose referrer cannot be read, opens in Scope with both toggles on.

## Programmatic interaction

- Route: `/app/settings`. Locate the modals by their titles. The theme picker has `theme-picker-swipe`, `theme-picker-sample`, and `theme-picker-apply` test IDs.
- State needed: a seeded database. Theme and language are read from the `settings` table; the mirror in AsyncStorage holds the first-frame copy.
- Automation: none drives these modals. Layout audit flows cover Settings screens in several languages (see `docs/DESIGN.md`).

## Verification

- Previewing themes and toggles does not write settings. `ThemeScope` pins the sample palette and local style overrides. Apply saves all three settings together through `setAppearance` in `database/services/appearanceSettings.ts`. Untouched style overrides stay automatic. On a fresh install, `setInitialAppearance` saves Scope and both switches in one batch unless a theme is already stored or an install referrer chose one.
- On Home, Food, Workouts and a full-screen modal (Food details, Goals), switch to Retro Dark or Retro Light and check that the pattern appears in the gaps, remains fixed when scrolling and does not intercept taps. Switch to a flat theme and check that the pattern disappears. Open a bottom sheet too (a food diary menu): screens, full-screen modals and bottom sheets each draw a different one of four patterns. Restart the app (on web, reload) a few times: the three picks stay the same until the next restart. `components/skin/__tests__/MemphisBackground.dom.test.tsx` covers the theme gate, dark/light palette tuning and decorative accessibility props, and `memphisArt.test.ts` the pick.
- Picking a theme changes the background colour of the Settings screen at once and survives a reload (`settings` row with `type` `theme`).
- Android: after picking a theme, background the app and check the launcher icon. iOS: the system alert appears on every switch.
- Haptics: with "Haptic feedback" off, nothing in the list above vibrates on a phone (`haptic_feedback` row in `settings`); with it on, logging a set gives one success tap and finishing a workout gives a stronger pattern, two heavier pulses more after a personal record. Needs a real device: neither the simulator nor web vibrates, so Jest (`utils/__tests__/feedbackHaptics.test.ts`) only proves which call each moment makes.
- Press ripple: needs an Android phone or emulator. On a flat theme, press and hold a Settings row, a chip, a header icon button and a note card: a soft circle spreads from the finger and stays inside the rounded shape. Press a chip row while scrolling it: no ripple flashes. On Retro the key moves instead. Not yet looked at on a device; only the props reaching `Pressable` are covered by Jest (`components/theme/__tests__/pressRipple.dom.test.tsx`).
- Loggy: with "Show Loggy" off, a welcome or empty screen shows no mascot; the setting survives a reload (`show_loggy`).
- Language: the labels on the Settings screen change language; the food and exercise names do not.
- Covered by Jest: `constants/__tests__/themeAppIcons.test.ts` (icon names per theme), `services/__tests__/themeAppIcon.test.ts` (when the switch runs), `plugins/__tests__/withThemeAppIcons.test.ts` (the native icon files). `ThemePickerModal.dom.test.tsx` checks isolated previews, shared controls and Apply. `SettingsService.test.ts` checks atomic initialization, retry and saved choices.

## Implementation references

- Picker and Loggy controls: `components/modals/VisualSettingsModal.tsx`. The picker and sample live in `ThemePickerModal.tsx` and `ThemePickerPreview.tsx`.
- Language and units: `components/modals/BasicSettingsModal.tsx`; languages come from `lang/lang.ts` (`AVAILABLE_LANGUAGES`, `languageLabels`).
- Palette catalogue: `theme.registry.js` (`THEME_DEFINITIONS`, `THEME_IDS`, `defaultPlatedFor`, `defaultBackgroundFor`, `skinIdOf`).
- Theme resolution and provider: `theme.ts` (`resolveTheme`), `context/ThemeContext.tsx`.
- Skin (shape, outlines, plates, decoration): `theme.skin.js`, `utils/skin.ts`, `components/skin/`; `useTheme().skin` resolves to `memphis` (`skinPalette: "memphis"`) or `plated` (`skinPalette: "theme"`) when plated is active, and `flat` when off, and the website draws its own version of it from a stylesheet (see [website](website.md)).
- Browser tab icon: `utils/favicon.ts`, set before paint by `utils/themePrepaint.ts` and on change by `context/ThemeContext.tsx`; the images come from `npm run generate-theme-icon-backgrounds`.
- Launcher icon: `services/themeAppIcon.ts`, `constants/themeAppIcons.js`, `plugins/withThemeAppIcons.js`, `modules/theme-app-icon/`.
- First paint on web and native mirror: `utils/themeMirror.ts`, `utils/themePrepaint.ts`, `utils/settingsMirror.ts`.

## Gotchas

- Intended: the install referrer only writes a theme when none is stored, so it never changes an existing person's choice, and it does not change the launcher icon or the splash screen.
- Intended: the nine palettes are the list in `theme.registry.js`. Any theme (or System) can be combined with the user's `theme_plated` and `theme_background` toggles; when unset (`null`), `skinPalette: "memphis"` themes (Retro Dark/Light) default to both on (`memphis` candy tones/background) and `skinPalette: "theme"` themes (the other seven) default to both off (`flat`, or theme-derived `plated` tones and background strokes when turned on). Components branch on `isPlated(skin)` and `skin.hasBackground`, never on a theme id.
- Intended: the new-install look is `NEW_INSTALL_LOOK` (`theme.registry.js`). The app stores it on a fresh install (`services/installTheme.ts`); the website only shows it (`NEW_VISITOR_MIRROR`, `utils/themeMirror.ts`) and stores nothing until the visitor changes a preference.
- Intended: "Musclog Iron" and "Supporter" never appear as theme or icon names; the supporter badge is a separate icon variant.
- Intended: on Android the icon switch waits until the app is backgrounded, because launchers close the task otherwise (`services/themeAppIcon.ts`).
- Intended: on iOS each change shows a system alert, so the code never switches to the icon already shown.
- Observed: the theme picker writes the setting first, then switches the icon. A failed iOS icon switch is reported through the service's failure handler; the theme is not rolled back (`services/themeAppIcon.ts`, `VisualSettingsModal.tsx`).
- Observed: web has no launcher icon, so a theme change there recolours the page and swaps the tab icon.
- Observed: the crossfade needs a device run to see. Natively it takes a Skia snapshot (`makeImageFromView`) of the deepest `ThemeTransitionHost` only, the open full-screen modal or else the root screen (a screen under a full-screen modal is out of the window, and snapshotting it crashed iOS); a transparent modal is not wrapped, so nothing is drawn over it. Web uses a CSS class on `<html>` instead (`utils/themeTransition.web.ts`).
- Intended: the Android ripple comes only from `usePressRipple` (`docs/DESIGN.md` → Press feedback on Android); its 130 ms press delay holds back the pressed fade too, and a rounded control must carry `overflow-hidden` or the ripple is square (`components/__tests__/pressRippleCoverage.test.ts` pins both lists).

## Verification status

- Source: read the picker modal, the theme registry, the icon service and its native module index.
- Tests: the icon name, icon behaviour and icon plugin tests exist, and the install theme is covered from the referrer to the stored setting and the split page. The picker tests cover both System palettes, style changes, cancellation, Apply and retry. The install referrer has not been read from a real Play install.
- Runtime: 2026-12-12, selected Retro Light in Appearance on a Pixel 6 development build and confirmed the selected label and light plated controls. On a fresh web export, selected it through website preferences, opened app Home and confirmed the `theme` row held `kinetic-retro-light` after reload.
