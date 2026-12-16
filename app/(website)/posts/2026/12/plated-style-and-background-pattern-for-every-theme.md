---
title: 'Plated style and background patterns now work with every theme'
date: '2026-12-16'
category: 'product-updates'
description: 'Plated style and Background pattern are now two independent switches in Musclog. Combine them with any of the nine themes or System to build your own look.'
tags: ['Musclog', 'Themes', 'Design', 'Retro', 'UX', 'Open Source']
---

When I shipped [Retro Dark](/blog/2026/12/musclog-has-a-retro-theme-and-it-is-my-1990s-childhood-on-your-phone) and Retro Light, the look came as one fixed bundle. Thick outlines, hard offset plates, cut corners, chunky italic numbers and the subtle geometric background were all welded to the bright 90s candy palette.

That worked fine as long as Retro was the only theme built that way. Then I tried turning the same plated geometry on for **Scope**, which is near-black with a quiet lime accent, and it came out looking like a rainbow. Fun for Retro, completely wrong for a calm theme.

I wanted the tactile shapes without forcing the candy colours onto every other palette, and I wanted people to be able to pick the background texture on its own too.

## Two switches, any theme

**Plated style** and **Background pattern** are now two independent on/off toggles sitting right above the theme picker, and they work with all nine themes in Musclog plus **System**:

- **Plated style** turns on the thick outlines, hard offset plates, cut corners, sticker icons and heavy italic headings. On **Retro Dark** and **Retro Light**, it keeps the bright 90s candy palette. On every other theme, it derives those plates and borders from the active theme's own colours: charcoal surfaces and muted olive-lime plates on **Scope**, emerald on **Kinetic Depth**, pink on **Kinetic Shock**, electric yellow on **Kinetic Volt**, orange on **Kinetic Varia**, and light surfaces with soft tinted plates on **Kinetic Light** and **Kinetic Blush**.
- **Background pattern** turns the subtle stationary grain and geometric line art on or off behind screens, modals and the website. On regular themes it draws in that theme's own palette; on Retro themes it uses the Retro swatches.

![The Appearance settings on the Scope theme with the Plated style and Background pattern switches both on, above the theme picker](/images/blog/2026/12/plated-settings-switches.webp 'The two switches, right above the theme picker')

Here is the same Home screen with both switches on, one theme at a time:

![The Home screen with the plated style and background pattern on, in Scope](/images/blog/2026/12/plated-home-scope.webp 'Scope')
![The Home screen with the plated style and background pattern on, in Kinetic Depth](/images/blog/2026/12/plated-home-depth.webp 'Kinetic Depth')
![The Home screen with the plated style and background pattern on, in Kinetic Shock](/images/blog/2026/12/plated-home-shock.webp 'Kinetic Shock')
![The Home screen with the plated style and background pattern on, in Kinetic Volt](/images/blog/2026/12/plated-home-volt.webp 'Kinetic Volt')
![The Home screen with the plated style and background pattern on, in Kinetic Varia](/images/blog/2026/12/plated-home-varia.webp 'Kinetic Varia')
![The Home screen with the plated style and background pattern on, in Kinetic Light](/images/blog/2026/12/plated-home-light.webp 'Kinetic Light')
![The Home screen with the plated style and background pattern on, in Kinetic Blush](/images/blog/2026/12/plated-home-blush.webp 'Kinetic Blush')
![The Home screen with the plated style and background pattern on, in Retro Dark](/images/blog/2026/12/plated-home-retro-dark.webp 'Retro Dark')

Because the two switches are separate, you can combine them however you like to make your own look:

- **Plated + pattern** for the full textured card-and-outline style in your favourite palette.
- **Plated on a plain background** if you like the crisp borders, cut corners and offset plates without anything behind them.
- **Flat cards on a patterned background** if you want the soft default surfaces with a little texture underneath.
- **Flat Retro Dark or Retro Light** if you like Retro's colours and contrast, just without the heavy outlines and plates.

![The Home screen on Scope with outlined plated cards over a geometric background pattern](/images/blog/2026/12/plated-home-scope.webp 'Scope: plated and pattern')
![The Home screen on Scope with outlined plated cards over a plain background](/images/blog/2026/12/plated-home-scope-no-pattern.webp 'Scope: plated, plain background')
![The Home screen on Scope with flat cards over a geometric background pattern](/images/blog/2026/12/plated-home-scope-pattern-only.webp 'Scope: flat cards, pattern')
![The Home screen on Retro Dark with flat cards and no background pattern](/images/blog/2026/12/plated-home-retro-flat.webp 'Retro Dark: both off')

## Nothing changes unless you flip a switch

If you already use **Retro Dark** or **Retro Light**, both switches still default to on until you turn one off. Every other theme still defaults to both off. Your existing setup looks the same after updating until you decide to mix things up.

## Kept readable on purpose

Generating plated tones from nine different palettes can easily produce muddy borders or low-contrast labels, especially across both dark and light modes. Every generated tone and text pairing is checked against WCAG AA contrast (at least 4.5:1 for primary and secondary text on every plate fill, and at least 3:1 for outlines), on both dark and light themes.

Charts keep that same restraint. On Retro themes, bars and lines still use the bright candy swatches. On every other plated theme, charts keep your theme's normal status and accent colours inside the outlined bars and dots so multiple series stay easy to tell apart.

![A stacked macro chart on the plated Scope theme, using the theme's own status colours inside outlined bars](/images/blog/2026/12/plated-macros-scope.webp 'Scope keeps its own chart colours')
![The same stacked macro chart on Retro Dark, using the candy swatches](/images/blog/2026/12/plated-macros-retro.webp 'Retro Dark keeps the candy ones')

## Where to try it

- **What's new (version `2.20.18`)**: Right after updating, the **What's new** screen puts both **Plated style** and **Background pattern** in front of you. Flip either switch and watch your active theme update on the spot.
- **In the app**: Open **Settings → Appearance and home** anytime. Both toggles sit directly above the theme picker.
- **On the website**: On [musclog.app](https://musclog.app), open **Preferences** (at the top on desktop, or inside the menu on a phone), switch to the **Theme** tab, and flip the same two toggles above the theme list. Your browser remembers what you pick.

![The What's new screen titled Mix and match your theme, with switches for Plated style and Background pattern](/images/blog/2026/12/plated-whats-new.webp "The 2.20.18 What's new screen")
![The website Preferences panel on the Theme tab, with both switches above the list of themes](/images/blog/2026/12/plated-website-preferences.webp 'Preferences on musclog.app')

If you are curious how the theme tokens, contrast checks and CSS work under the hood without multiplying every theme by four, I wrote up the technical side in [Separating theme geometry from theme colour in React Native](/blog/2026/12/separating-theme-geometry-from-theme-color-in-react-native). As always, all of the code is in [the repository](https://github.com/blopa/musclog-app).
