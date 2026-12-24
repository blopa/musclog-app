---
title: 'Adding Storybook to my Expo app, and making room for the phone'
date: '2026-12-23'
category: 'engineering'
description: 'How I added a single React Native Storybook catalogue to Musclog for Android, iOS and web, made the theme and device settings into real Storybook controls, and patched its desktop layout to put the controls beside the preview.'
tags: ['Musclog', 'Storybook', 'React Native', 'Expo', 'Metro', 'Design Systems', 'Open Source']
---

Musclog has nine themes. Each of them can be used with or without the Plated geometry, and with or without the patterned background. A button can be loading or disabled, an ingredient name can be ridiculously long, and a set in the workout history can be a warm-up, a partial, a skipped set or have a note attached to it.

If I want to change one of those things in the app, I shouldn't have to create a workout, perform a few sets, finish it and navigate to the history screen just to see what the row looks like.

That's why I added [React Native Storybook](https://github.com/storybookjs/react-native) to [Musclog](https://github.com/blopa/musclog-app). The interesting bit was not getting a button to render. It was making the catalogue work with the same components, themes and responsive layout as the app, without opening the real application's database.

You can [try Musclog's live Storybook](https://blopa.github.io/musclog-app/) in your browser, without cloning the repository or installing anything. Pick a story, theme and phone size to see the same components in action.

## One catalogue, not another app to maintain

Musclog is an Expo project. It uses React Native, NativeWind, Metro and Expo Router; the public website is also exported from the same project. I wanted Storybook to fit into that setup rather than build a parallel web-only design system.

The catalogue uses Storybook for React Native 11, whose native Controls and Actions panels are built in (the separately installed addon packages in this configuration are compatibility shims in v11). Metro is still the bundler. When `STORYBOOK_ENABLED=true`, the existing resolver redirects the Expo Router entry to `.rnstorybook/index.tsx` and wraps the project's NativeWind configuration with Storybook:

```js
const nativewindConfig = withNativeWind(config, { input: './global.css' });

module.exports = storybookEnabled
  ? require('@storybook/react-native/withStorybook').withStorybook(nativewindConfig, {
      configPath: path.join(__dirname, '.rnstorybook'),
      docTools: false,
      enabled: true,
    })
  : nativewindConfig;
```

The regular entry point is unchanged when the switch is off. The story tree is included in Tailwind's content scan only in Storybook mode, and a separate public-assets directory keeps the catalogue export from copying the public website.

There is one deliberate difference between a story and an app screen: data. Stories import the real UI implementations but feed them synthetic settings, food portions and other example values. The resolver substitutes a handful of explicit fixtures, bypasses diagnostics and rejects imports that would open the real database. I can play with component states without adding a fake chicken breast to my actual food diary.

The commands are:

```sh
npm run storybook:web       # React Native Web in the browser
npm run storybook:android   # Metro + Android dev client
npm run storybook:ios       # Metro + iOS dev client
npm run storybook:export    # standalone static web catalogue
```

For the native commands you need an existing Musclog development build on an emulator, simulator or physical device. These commands start Metro; they are not commands to build a new APK or IPA. The web catalogue is useful for layout work, but it doesn't replace checking real native rendering.

## First mistake: giving the phone less room

React Native Storybook uses a navigator on the left on desktop-size windows. Its addons panel, however, normally sits **under** the story in a fixed 300-pixel-high strip.

That makes sense if your story is one small button. It is less useful when the story is a 390 × 844 phone viewport: the very dimension I want to test disappears beneath the controls. I end up scrolling the outer catalogue instead of seeing the whole phone.

![Unmodified React Native Storybook desktop layout with the addon panel underneath the preview](/images/blog/2026/12/storybook-controls-before.webp 'Before: stock addons layout, under the phone preview. Reproduced with the same catalogue and without the package patch.')

The project uses `patch-package` already, so I made a small, version-pinned patch for `@storybook/react-native-ui@11.0.1`. I moved the addons container out of the vertically stacked preview and into the surrounding desktop row, on its right. Its fixed height becomes a 360-pixel width, the top border becomes a left border, and its collapsed toggle gets a right-panel icon.

In the screenshots, I used the exact same 1,440 × 1,000 browser window, the same story and the same 390 × 844 device. With the unmodified package, the controls begin at y=700, cutting off the bottom of the phone in the visible area. With the patch, the full device frame is visible. The only code difference between these two builds is the package patch.

The result is a conventional three-column layout: stories on the left, the component or phone in the middle, and the controls on the right. The desktop breakpoint remains Storybook's own 1,000 pixels; below that, the original mobile navigation and addons sheet still work the same way.

![Patched Storybook desktop layout with the same phone-sized preview and controls in a right-hand column](/images/blog/2026/12/storybook-controls-after.webp 'After: the same story and viewport with the addons at the right. The phone retains the available height.')

One detail worth remembering if you use Expo: patching just the TypeScript source is not enough. Metro resolves the library's React Native source entry on native, but the web build uses its compiled module. The [patch](https://github.com/blopa/musclog-app/blob/ff56a19e4e2b57d2c455f06172fe4724733c265e/patches/%40storybook%2Breact-native-ui%2B11.0.1.patch) changes both `src/Layout.tsx` (plus its new icon) and `dist/index.js`. Otherwise the layout can look fixed on a tablet and still be unchanged in the browser, or vice versa.

This is not a new configuration option in Storybook itself; it is a local patch that has to be reviewed when I upgrade the dependency. If Storybook adds a native equivalent of desktop panel positioning, the best outcome is to delete the patch.

## Second mistake: building a second control bar

The first catalogue had its own theme switch and toggles. When I added phone viewport selection, I also had my own device picker. But Storybook already has a Controls panel whose entire purpose is manipulating story args. Why make another one?

I moved the preview settings into Storybook's own Controls addon. They are defined at the preview level in `previewControls.ts` and registered in `preview.tsx`. Every story inherits them:

- **Theme**: any of Musclog's nine actual palettes.
- **Plated** and **Background**: two independent booleans. Geometry is not tied to colour.
- **Device**: fit the window or choose a phone/tablet-sized viewport (web only).
- **Rotate**: landscape orientation when a device is selected (web only).

The component's normal controls, such as a button's label, variant and disabled state, live alongside those settings. Internally, the preview-only args have distinct capitalised names. The decorator strips those reserved names before passing the remaining args to the actual story. That means the component doesn't need to know about Storybook's device or theme UI.

The relevant `argTypes` look like this (trimmed for clarity):

```ts
{
  Theme: { options: [...THEME_IDS], control: { type: 'select' } },
  Plated: { control: { type: 'boolean' } },
  Background: { control: { type: 'boolean' } },
  Rotate: {
    control: { type: 'boolean' },
    if: { arg: 'Device', neq: 'fit' },
  },
}
```

There's a small trap here: matching arguments that end in `background` or `color` normally marks them as colour controls. Our capital-B `Background` is a boolean, so the colour matcher specifically excludes it.

The preview remembers the last choices across stories. On web, `previewChoice.ts` also persists them in local storage using a catalogue-specific key; when a different story loads, it re-applies the remembered values through Storybook's `UPDATE_STORY_ARGS` event. Resetting the controls goes back to the defaults. On native, the choices are retained in memory during the catalogue session. None of this writes to Musclog's normal settings.

![Storybook Controls with theme, plated, background and device options next to the real component](/images/blog/2026/12/storybook-theme-controls.webp 'The preview settings and component props now live in the same Storybook panel.')

## A phone-shaped div is not a phone viewport

A fixed-width View looks like a phone, but the component's `useWindowDimensions()` can still report the width of the entire desktop. Musclog's responsive checks, including `useIsCramped`, use the actual window width. I wanted those branches to run, not just squeeze a desktop layout inside a border.

On web, the device preview is an iframe loading the **same catalogue** with a story ID and a `musclogFrame=1` query parameter. In that mode Storybook renders the story without its navigator or addons UI. The frame dimensions really are 320×568, 360×800, 390×844, 412×915 or 768×1024, depending on the selected preset. Rotation swaps width and height.

A small message protocol connects the parent to the frame:

1. The frame notifies the parent that it is ready.
2. The parent sends the selected theme, Plated and Background flags and the serialisable component args.
3. The frame renders the story inside the real `ThemeScope` and sends action events back to the parent so they appear in Storybook's Actions tab.

Both sides check the message's origin and the sending window. Functions and React elements cannot be sent through this bridge as component args; the frame retains its own `fn()` callbacks, while action payloads are converted to displayable data. The bridge and its validation live in `storyFrame.ts`, `DeviceFrame.web.tsx` and `frameBridge.web.ts`.

![Storybook Actions showing an onPress event triggered by clicking Save changes inside the device iframe](/images/blog/2026/12/storybook-actions.webp 'The button inside the iframe fired its real story callback; the action appeared in the parent catalogue.')

On native there is no need to have a second virtual device inside the real device. Those controls are hidden, and the simulator, emulator or phone itself provides the viewport.

## It is already paying off

One early use was the workout-history set table. Rather than building a different table for the demo, I extracted the table composition into the real shared `WorkoutSetTable`, used by the workout history and the story. It shows a warm-up, an active set, a set with partial reps and a note callout, and a skipped set together. That is a much quicker way to see how those states fit into the Plated design at different widths.

![Workout set table with warm-up, partial reps, skipped set and note callout in the Storybook device preview](/images/blog/2026/12/storybook-workout-table.webp 'Real workout-history components, populated with synthetic sets.')

The first 20 stories grew into a catalogue with 656 scenarios, covering theme and skin components, cards, nutrition, training, progress, cycle tracking, charts, modals and website UI. Some components have multiple scenarios; the count is not the number of unique components. The previews use synthetic records in an in-memory database, with isolated settings and simulated external services. They're not meant to replace the entire app: the idea is to turn the bits that are awkward to reach through navigation into small, reusable, independently inspectable examples.

A component catalogue also gives automated agents a useful surface: open a story, switch the theme or viewport, exercise the controls, and inspect what actually rendered. A separate GitHub Actions workflow builds the catalogue and launches Chromium for browser smoke tests. On `main`, it publishes the tested export to GitHub Pages so anyone can browse the catalogue. In the actual browser I checked the device frame at 390 × 844, rotated it to 844 × 390, switched Scope to Retro, reloaded a different story and saw the selected controls persist. The button callback inside the frame also arrived in the Actions panel. Full app QA still matters for things like navigation, persistence, real permissions, camera scanning, health sync and platform quirks.

The [Storybook catalogue source](https://github.com/blopa/musclog-app/tree/main/.rnstorybook) lives in the Musclog repository, alongside [the instructions for running it and adding stories](https://github.com/blopa/musclog-app/blob/main/.rnstorybook/README.md). If you're adding Storybook to a similar Expo app, the lesson I'd take away is this: the best catalogue is the one that renders exactly the thing you're already shipping, under conditions you can change in seconds.
