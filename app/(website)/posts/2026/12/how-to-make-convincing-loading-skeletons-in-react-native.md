---
title: 'How to make convincing loading skeletons in React Native'
date: '2026-12-14'
category: 'engineering'
description: 'My food diary showed four grey boxes and then a completely different screen. Here is how I rebuilt the skeleton so the real components draw it, and the two layout bugs I only saw in screenshots.'
tags: ['Musclog', 'React Native', 'Expo', 'UX', 'Design', 'Open Source']
---

A loading skeleton has one job: hold the shape of what is coming, so nothing jumps when the data arrives. The one on the food diary in [Musclog](https://github.com/blopa/musclog-app) did not do that. It drew one big box and three rows. What replaced it was a calorie card, a weekly review, four buttons and the meals.

![The old food diary skeleton: one large dark box with grey blocks in it, followed by three identical rows](/images/blog/2026/12/skeleton-before.webp 'Before: what I showed while loading.')
![The new skeleton: a green calorie card with darker bars where the numbers go, a review card, four button outlines and a food card](/images/blog/2026/12/skeleton-after.webp 'After.')
![The loaded food diary with a green calorie card, a weekly review card, four coloured buttons and a Breakfast section with foods](/images/blog/2026/12/skeleton-loaded.webp 'The real screen.')

## Why it drifted

The skeleton was a second layout, written by hand inside the screen:

```tsx
<View className="flex-row items-center gap-3">
  <SkeletonLoader width={theme.size['10']} height={theme.size['10']} />
  <View className="gap-1">
    <SkeletonLoader width={theme.size['96']} height={theme.size['4']} />
    <SkeletonLoader width={theme.size['16']} height={theme.size['3']} />
  </View>
</View>
```

Every number there is a guess about another component. When the real card changed, nothing told the skeleton. It was wrong in a way that no type checker or test would ever notice.

The funny part is that my calorie card already had an `isLoading` prop that drew a proper placeholder. The home screen used it. The food diary did not.

## Let the component draw its own loading state

The idea is to render the real content, make it invisible, and lay a bar over it:

```tsx
<View {...SKELETON_HIDDEN_PROPS} className={className ?? 'self-start'}>
  <View className="opacity-0">{children}</View>
  <View className="absolute inset-x-0 inset-y-0.5" style={fill} />
</View>
```

The `Text` is still laid out, you just cannot see it. So the bar is as wide as the text and as tall as its line, and it follows the font, the user's text size and whatever I change in that style next month. The small vertical inset keeps two lines from merging into one block.

With a tiny hook around it, teaching a component to load is mostly wrapping the things that come from data:

```tsx
const mask = useSkeletonMask(isLoading, theme.colors.background.ink10);

const title = <Text className="mb-0.5 text-base font-medium text-text-primary">{name}</Text>;

<View>{mask(title, 'w-2/5')}</View>;
```

The card around it is the real card, with the same padding, border and corners, so it cannot drift any more. The order of the cards on the screen is still written twice, once for loading and once for real, but that is a short list.

## Size buttons from the real button

For the buttons I did not want to teach `Button` about loading. A second wrapper renders the real button invisibly and draws the placeholder on top of it:

```tsx
<View {...SKELETON_HIDDEN_PROPS}>
  <View className="opacity-0">{sizedBy}</View>
  <View className="absolute inset-0">{/* outline, icon bar, label bar */}</View>
</View>
```

The hidden button decides the size. In the screenshots above, "Scan barcode" wraps to two lines on a 390 pixel wide screen, so its placeholder is taller than its neighbour too. I never wrote a height.

## Placeholder data is part of the layout

On a 412 pixel wide screen, my first version of the food card was a whole line taller than a real one. The text in it is invisible, but it still takes up room, and I had made up `10.5g` for protein, carbs and fat. `10.5g Protein`, `10.5g Carbs` and `10.5g Fat` did not fit on one line, so the hidden row wrapped and dragged the bar with it. With `10g` it fits.

Fake values should be about as long as typical real ones.

## A wrapper is a new box in your layout

The second bug was the section title. Its bar sat higher than the real "Breakfast". My wrapper defaults to `self-start`, so that a bar hugs its text instead of stretching across the screen. In a row with `items-center`, `self-start` wins, and the title moved to the top. Passing `shrink-0` as the class fixed it.

## Hide it from screen readers and from fingers

With this technique the real content is still in the tree. Without extra care, a screen reader would read out made-up calories and a thumb could press a button nobody can see:

```ts
export const SKELETON_HIDDEN_PROPS = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
  'aria-hidden': true,
  pointerEvents: 'none',
} as const;
```

The first line is for iOS, the second for Android, the third for the web.

## Only draw what you already know

A skeleton cannot know what you ate, but the app knows more than nothing before the diary loads:

- The weekly review card appears only when a review is due, so it gets a placeholder only then.
- The barcode button appears only on a device with a camera, and the skeleton follows the same rule.
- The "Add food" button under each meal depends on your diary layout setting, so the skeleton reads that too.

How many foods are in a meal is a real unknown. I draw one card in each of two sections and accept that the rest will move.

## Themes come along for free

The frames come from the real components and the bars use theme colors, so I did not write any theme-specific code. The screenshots above use Musclog's Retro theme, with thick outlines and offset shadows. The default theme is flat, and the same skeleton does both:

![The skeleton in the default dark theme, with flat cards and soft borders](/images/blog/2026/12/skeleton-depth-loading.webp 'Default theme, loading.')
![The loaded food diary in the default dark theme](/images/blog/2026/12/skeleton-depth-loaded.webp 'Default theme, loaded.')

## How to look at something that lasts a blink

You cannot compare a skeleton with its screen if it disappears before you can see it. I ran the web build and used Playwright to rewrite the development bundle, so the screen stays in its loading state:

```js
await page.route(/\.bundle/, async (route) => {
  const response = await route.fetch();
  const body = (await response.text()).replace(
    'const isScreenLoading = isLoading || isResolvingRelations;',
    'const isScreenLoading = true;'
  );
  await route.fulfill({ response, body });
});
```

Nothing in the repository changes. Take one screenshot held and one loaded, then flip between them. That is how I found both bugs above. The type check and the tests were green the whole time.

These screenshots are from the web build with demo data. Check on a real phone before you trust a layout.

The code is in [SkeletonLoader.tsx](https://github.com/blopa/musclog-app/blob/main/components/theme/SkeletonLoader.tsx), [SkeletonControl.tsx](https://github.com/blopa/musclog-app/blob/main/components/theme/SkeletonControl.tsx) and [FoodDiarySkeleton.tsx](https://github.com/blopa/musclog-app/blob/main/components/nutrition/FoodDiarySkeleton.tsx).
