# Musclog component catalogue (Storybook)

Storybook is a **development-only** entry point for the actual React Native
components. The same stories run through Expo's Metro bundler on web, Android
and iOS. This preserves Musclog's platform-specific components (including
`.web.tsx` implementations), NativeWind, SVGs, Reanimated and the real theme
tokens. A separate Vite configuration would have to duplicate those rules.

**[Open the live Storybook](https://blopa.github.io/musclog-app/)** to explore the catalogue in your browser without installing anything.

## Run it

From a clean checkout, using the same Node version as the app:

```sh
npm ci
npm run storybook:web
# On an existing Musclog development build:
npm run storybook:android
npm run storybook:ios
# Start Metro and choose your development device manually:
npm run storybook
# Export a standalone browser catalogue:
npm run storybook:export
```

The browser catalogue opens in the Expo web server. The export can be served
from `storybook-static/` with any static HTTP server. The catalogue source, output, Storybook-only dependency patch and Playwright runner config are excluded from EAS archives via `.easignore`. Native development clients can still connect to a local Storybook Metro session. The Storybook commands use a separate public-assets directory (`.rnstorybook/public/`) so the catalogue does not copy the full production website. The native commands use
a Musclog development client; they do not require Expo Go to support Musclog's
native modules. The normal `npm start`, `npm run web` and release commands
remain unchanged. Do not set `STORYBOOK_ENABLED=true` when publishing a normal
app build.

## GitHub Pages

The Storybook catalogue workflow tests the project-subpath build on pull
requests and publishes the tested export from `main` to
[blopa.github.io/musclog-app/](https://blopa.github.io/musclog-app/). GitHub Pages is already
configured for this repository. For a fork, select **Settings → Pages → Build
and deployment → Source: GitHub Actions** before the first deployment and
configure the base path for the fork's repository name. No custom token is
required. The workflow can also be started manually on `main`. It never deploys preview
branches or changes the Cloudflare production website.

To reproduce the hosted layout locally:

```sh
STORYBOOK_BASE_PATH=/musclog-app npm run storybook:export -- --max-workers 1
STORYBOOK_BASE_PATH=/musclog-app npx playwright test --config playwright.storybook.config.ts
```

The normal standalone export remains available without the environment variable.

## Preview and QA

Pick a story in the Storybook navigator. The canvas uses the existing
`ThemeScope` and `MemphisBackground`, not a copy of the theme. The preview
settings are ordinary Storybook Controls, the same on every story: **Theme**
(every palette), **Plated** and **Background** (independent toggles), and on
web **Device** and **Rotate**. They are preview-level `args` and `argTypes`
(`previewControls.ts`, registered in `preview.tsx`) with capitalised names, so
they never collide with a component prop, and the decorator removes them from
the args a story receives. Controls can also change component props, and Actions
records the callback spies. The choices are remembered: switching to another
story re-applies the last Theme, Plated, Background and Device, and the web
catalogue keeps them in `localStorage` (`musclog-storybook-preview`) across
reloads (`previewChoice.ts`). The Controls panel's reset button returns the
story to the defaults, which are then remembered too.

**Device (web only).** Device renders the story inside an iframe of a phone or
tablet size (320×568, 360×800, 390×844, 412×915, 768×1024); Rotate (shown only
once a device is chosen) swaps to landscape, and Fit window is the plain
preview. It is an iframe on purpose: `useWindowDimensions`, `useIsCramped` and
the other window-width checks see the frame's size, which a fixed-width wrapper
would not give them. The frame loads this same page with
`?musclogFrame=1&STORYBOOK_STORY_ID=<id>`, which starts Storybook with
`onDeviceUI: false` (the story alone), and the page that holds the controls
sends it the theme, Plated, Background and serialisable control values through
`postMessage` and receives the Actions back (`storyFrame.ts` is the pure
protocol, `DeviceFrame.web.tsx` the page side, `frameBridge.web.ts` the frame
side). Callback args (`fn()`) stay the frame's own. With a device chosen the
frame is centred in the preview (it scrolls sideways when the window is
narrower than the frame); picking another story reloads the frame. Native
builds have no Device or Rotate control: the device is the frame, so use native
devices for platform-specific keyboard, font scaling, gestures and rendering.

**Addons panel on the right.** In a window 1000 px wide or more (the library's
desktop layout) Controls, Actions and Backgrounds sit in a 360 px column on the
right, mirroring the story list on the left, so the preview keeps its full
height for phone-sized frames. Storybook has no option for this (its panel is a
fixed 300 px strip under the story), so
`patches/@storybook+react-native-ui+11.0.1.patch` moves it and gives the
collapsed state a right-panel icon. The patch edits `dist/index.js`, which
Expo's web bundler loads (web resolves `browser`/`module`/`main`), and
`src/Layout.tsx`, which native loads through the `react-native` field (an iPad
in landscape is wide enough for the desktop layout). On a `@storybook/react-native`
upgrade, redo the change in both files and run
`npx patch-package @storybook/react-native-ui`, or drop the patch. Below 1000 px
and on phones the stock bottom bar and sheet are unchanged.

## Catalogue coverage

The initial 20 stories are joined by 636 new scenarios, organized in these
categories:

- Theme and skin: 100 scenarios.
- Cards and nutrition: 138 scenarios.
- Workouts, progress, cycle and charts: 123 scenarios.
- App modals: 207 scenarios across two batches.
- Website components: 64 scenarios (web only).
- Loggy: a Playground (every pose, face and layer as Controls) and a catalogue of poses, themes, faces, parts and the palette; its data is generated (`npm run generate-loggy`, see `docs/LOGGY.md`).

The scenario count is not a component count: a component can have multiple
stories for its states. The manifests in `coverage/` document the exports
and exceptions (for example, provider-only exports and SEO/JSON-LD helpers).
The website stories run only on web, and the standalone development export
uses unminified JavaScript for useful error stacks.

These previews do not replace full-app dogfooding: database persistence,
navigation, permissions, barcode/camera and health sync still require the real
app and relevant devices.

## Add a story

Add a `*.stories.tsx` file in `.rnstorybook/stories/`. Import the component from
`@/components/...` and declare typed `Meta` and `StoryObj` exports. Use realistic
synthetic data, `fn()` callbacks, and local React state for controlled inputs.
Every custom render function needs an args parameter (even if it is named `_args` and unused), so the shared preview controls appear. Prefer small focused cases over recreating entire screens. Include long text,
empty/disabled/loading/validation states where appropriate.

The catalogue never runs the Expo Router app initialization or mounts the
production SettingsProvider. Its Metro resolver supplies the explicit
`.rnstorybook/fixtures/` for settings (including the legacy theme helper), food portions, and diagnostics.
Opening the actual app database is forbidden in the catalogue bundle: the resolver replaces both platform adapters with an explicitly in-memory Loki adapter and bypasses database boot. A small synthetic profile, workouts, meals and check-in records enable real connected UI previews. Settings, AsyncStorage, secure storage, file APIs, notifications, network, and navigation are isolated or simulated. The catalogue does not load personal records or invoke device authentication, hardware, provider APIs or actual purchase flows. Add only
the fixture data needed for a story; do not use personal records, real AI
providers, or network-backed write actions. The preview loads the app's
English translations from source. Website stories belong in `.rnstorybook/web-stories/`; their assets are prepared by the web Storybook commands.

Storybook generates `.rnstorybook/storybook.requires.ts` at startup, and this
file and `storybook-static/` are ignored. The normal Metro path never imports
Storybook; the dependencies are development dependencies. The regular app
does not add a Storybook route, menu item, or persistent preferences.
