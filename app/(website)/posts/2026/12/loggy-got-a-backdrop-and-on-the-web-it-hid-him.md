---
title: 'Loggy got a backdrop, and on the web it hid him'
date: '2026-12-08'
category: 'engineering'
description: 'Why the first-time celebration now puts Loggy on a slice of tree trunk, how its three colours turned out to be his own greens mixed with white, and the CSS painting rule that drew the backdrop over him on the web.'
tags: ['Musclog', 'Loggy', 'SVG', 'CSS', 'React Native', 'Theming', 'Open Source']
---

When you do something in Musclog for the first time (your first meal, your first workout, your first goal), confetti goes off and Loggy pops in for about three seconds. Over a busy screen he got lost: a green log over a green progress bar, a card full of numbers, confetti everywhere.

So he now gets a backdrop: a slice of tree trunk, rings and all. The inside of a log, behind a log.

![The food diary in the default dark theme with confetti falling: Loggy, a green log eating from a bowl, stands on a pale mint slice of tree trunk with growth rings, which separates him from the cards behind](/images/blog/2026/12/loggy-backdrop-depth.webp)

It is a small change, and it still managed to teach me three things.

## Three colours that were already his

The first version used three hand-picked colours: a pale wood, a slightly darker grain for the chips flying off it, and muted rings. All mint, which is right in the default theme.

But Loggy is not always green. Pick the pink theme and he is pink; pick Volt and he is yellow. His colours come from [one table](https://github.com/blopa/musclog-app/blob/main/constants/loggyTheme.js) with three entries per theme: his body, a shade and a deep tone. The backdrop did not read that table, so a pink Loggy stood on a mint slice of wood.

I could have picked a new set of three colours for each of the seven themes. Before doing that I checked what the three mint ones actually were. Each of them was, within a few points, one of his own greens mixed with white:

| Part            | Made from | Share of his colour |
| --------------- | --------- | ------------------- |
| Wood            | body      | 13.5%               |
| Grain and chips | body      | 24%                 |
| Rings           | shade     | 48%                 |

So the backdrop now does that mix for whatever theme is on:

```js
function tintOverWhite(hex, share) {
  const channels = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16);
    return Math.round(255 - (255 - channel) * share)
      .toString(16)
      .padStart(2, '0');
  });

  return `#${channels.join('')}`;
}
```

In the default theme the result is at most 10 points away (out of 255) from the hand-picked colours, on one channel of the rings. I cannot see the difference, and a test makes sure it stays that close. Two more tests cover every theme: the wood is lighter than the grain and the grain lighter than the rings, so the rings never disappear, and each colour keeps the hue of the colour it came from.

![The same moment in the pink Kinetic Shock theme: a pink Loggy on a pale pink slice of tree trunk with pink rings](/images/blog/2026/12/loggy-backdrop-shock.webp)

Later the same day it also got a bold edge on its right: the same shape again, in the navy of Loggy's outlines, shifted about four pixels and drawn behind it. That one does not follow the theme. A shadow in the theme's colour would read as a glow, and the ink makes it look like part of the drawing, like his own outlines.

![The backdrop with Loggy eating from a bowl, four times side by side: green on black, green on white, pink on black and pink on white. Each slice has a solid navy edge along its right side](/images/blog/2026/12/loggy-backdrop-themes.webp 'The backdrop in four of the seven themes, with its ink edge.')

## One drawing, two files

The app does not import SVG files, so the backdrop exists twice: as an SVG in the repository, which is what you open in a drawing program, and as a React Native component that draws the same shapes. The first version held the two together with a comment that said to keep them in sync.

Nothing could check that comment. The SVG wrote its paths with relative coordinates and the component with absolute ones, so the same shape looked like two different strings. Converting all 18 paths showed they matched exactly, so both files now carry the same path data, and a test compares them line by line.

The SVG also names its colours the way Loggy's own parts do:

```css
.s0 {
  fill: var(--loggy-backdrop-wood, #e6f4f0);
}
```

Something that knows about themes can set the variable. Anything else, like an image viewer or a drawing program, falls back to the default and draws the mint slice.

## On the web, the backdrop was on top

To get screenshots I did not want to log a first meal over and over, so I patched the development build in the browser to start with the confetti on. The first screenshot had the confetti and the backdrop. It did not have Loggy.

He was there. The page had his drawing, all 82 paths of it, 160 pixels wide. He was underneath the wood.

![The food diary in the light theme with confetti and the pale slice of tree trunk in the middle of the screen, but no Loggy anywhere](/images/blog/2026/12/loggy-backdrop-hidden.webp 'Before the fix: the backdrop and no Loggy.')
![The same food diary screen with Loggy, eating from a bowl, standing on top of the backdrop](/images/blog/2026/12/loggy-backdrop-fixed.webp 'After: Loggy on top.')

The cameo is a box with two things in it: the backdrop, positioned absolutely so it can be centred behind him, and then Loggy. On Android and iOS, React Native draws children in the order they are listed, so the backdrop went first and he was drawn over it.

On the web, react-native-web turns those views into HTML, and CSS has [its own painting order](https://www.w3.org/TR/CSS21/zindex.html): inside a stacking context, elements with a position are painted after the ones without, whatever their order in the page. react-native-web gives every view `position: relative`, so normally this never comes up. But Loggy is not a view. His pose is a bare `<svg>`. That made him the only thing in the cameo without a position, so he was painted first, under an opaque slice of wood.

The fix is one wrapper: Loggy now sits in his own view with `position: relative`. Both are positioned, and the page draws them in the order they are written again.

The test I already had passed the whole time. It checked that the backdrop came first and Loggy second, which was true. It now also checks that his wrapper has a position, because the order in the tree was never the problem.

The bug never reached a release. It lasted from one commit to the next screenshot.

## What I would tell my past self

**A screenshot sees what a unit test cannot.** The test was green, and the first screenshot found the bug.

**Before picking colours for every theme, check where the ones you have came from.** Three hand-picked colours turned out to be three mixes of colours the app already had.

**A comment that says "keep these in sync" is a test nobody has written yet.**
