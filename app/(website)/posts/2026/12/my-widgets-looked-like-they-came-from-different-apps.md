---
title: 'My widgets looked like they came from different apps'
date: '2026-12-29'
category: 'engineering'
description: 'I added a widget for the training and diet scores and a half-width one for macros. Then I looked at my home screen and nothing matched. Here is how they became one set, inside the very small toolkit Android gives a widget.'
tags: ['Musclog', 'React Native', 'Expo', 'Android', 'Design', 'Open Source']
---

[Musclog](https://github.com/blopa/musclog-app) got two new home screen widgets: one for the training and diet balance scores, and a half-width one for calories and macros. I put them on my home screen next to the older ones and it looked like I had installed three different fitness apps.

The scores widget was an outlined card with a tilted sticker for each number. The nutrition widgets were dark rounded boxes with a calorie ring. The cycle widget was a few lines of text. The activity heatmap had little badges and boxed lanes of its own.

Now they look like this:

![Five Musclog widgets on an Android home screen, each drawn as the same grey outlined card with an offset plate and lime stickers](/images/blog/2026/12/widgets-one-style-home-screen.webp)

## The scores widget

It shows what the card on Home shows: your [training balance score](/blog/2026/12/a-training-score-you-can-finish) and your [diet balance score](/blog/2026/12/a-diet-score-that-would-rather-say-nothing-than-guess), each with a few words. Tapping it opens Progress.

Most of the work was deciding when it should not show a number.

- If a score is turned off, or intuitive eating mode hides the diet one, it is not there.
- A home screen can be read without unlocking the app. So if you locked your workouts or your nutrition behind Musclog's app lock, that score is not even calculated.
- If there is not enough data, you get a grey sticker with a dash and a short reason. Never a zero, because a zero reads like a terrible score.
- A score gets old. The training one is good until four weeks after your last session, the diet one for four days.

That last point is awkward on Android, because it redraws a widget from the last data the app saved, without running the app. So every row carries its own expiry date, and the layout checks it while drawing:

```ts
const now = Date.now();
const rows = props.rows.map((row) =>
  row.expiresAt > now
    ? row
    : { ...row, kind: 'note', score: '', caption: props.refreshMessage, sticker: undefined }
);
```

Checking at draw time only helps if something draws. The widget library I use, `expo-widgets`, tells Android never to redraw on a timer, so a [small config plugin](https://github.com/blopa/musclog-app/blob/main/plugins/withWidgetUpdatePeriod.js) changes that to every six hours for this widget.

## What an Android widget can draw

Not much. Boxes, rows, columns, text, images and progress bars. There are no borders, no rotation, no custom fonts and no flexible weights. The layout function is also turned into a string and run on its own, so it cannot import a component from the app.

The card I wanted has a grey outline and a darker plate peeking out below and to the right. That is three boxes: one for the plate, pushed down and right, then one in the outline colour with a smaller one in the fill colour inside it.

```tsx
<Box modifiers={[fillMaxSize(), padding(far, far, near, near)]}>
  <Box modifiers={[fillMaxSize(), background(card.plate), cornerRadius(12)]} />
</Box>
<Box modifiers={[fillMaxSize(), padding(near, near, far, far)]}>
  <Box modifiers={[fillMaxSize(), background(card.outline), cornerRadius(12), paddingAll(card.outlineWidth)]}>
    <Box modifiers={[fillMaxSize(), background(card.fill), cornerRadius(10)]}>{body}</Box>
  </Box>
</Box>
```

I had tried frames before and removed them earlier this month. Launchers cut every widget to their own rounded shape, so a frame drawn at the very edge loses its corners. This time the widget itself is transparent and the card sits 5dp inside it. The launcher can round all it wants, it is only cutting empty pixels.

The stickers were the other problem. A tilted box with italic text in [Rubik](https://fonts.google.com/specimen/Rubik) is out of reach for a widget, so the app draws it as a picture with Skia: plate, outline, fill, number, then a few degrees of rotation. It saves a PNG, and the widget just shows an image. Everything that changes the picture is part of the file name, so each one is drawn once.

The layout also needs to know how much room it has, because a launcher cuts text that does not fit, with no ellipsis and no warning. `expo-widgets` does not pass that along by itself, so a [small patch](https://github.com/blopa/musclog-app/tree/main/patches) I keep on top of it adds the widget's width, height and your text size. The layout estimates how wide each word will be and picks a type size from there.

## The half-width nutrition widget

It takes two cells by one and shows the day's calories against your target, plus protein, carbs and fat.

It is not a second design. Both nutrition widgets use the same layout function:

```ts
createWidget('Nutrition', AndroidNutritionCard, INITIAL_NUTRITION_SNAPSHOT);
createWidget('NutritionCompact', AndroidNutritionCard, INITIAL_NUTRITION_SNAPSHOT);
```

Each call lives in its own file, but there is one [AndroidNutritionCard](https://github.com/blopa/musclog-app/blob/main/widgets/AndroidNutritionCard.tsx). When the slot is narrower than 240dp there is no room for the macro names, so it uses the short ones from the Home screen, in each macro's colour: P, C and F in English, P, KH and F in German, Б, У and Ж in Russian.

## One card for everything else

Here is where the nutrition widgets started the day:

![The two nutrition widgets before the change: flat dark rounded boxes, each with a thin calorie ring and plain macro bars](/images/blog/2026/12/widgets-nutrition-before.webp)

The ring is gone. The calorie total is now a sticker with a bar under it, and every bar got the same outline and offset as the card. The ring had needed its own build plugin to stop Android drawing it thick and starting at three o'clock, so I got to delete that too. Deleting a workaround is my favourite kind of progress.

The cycle widget now shows the day as a sticker. It still only says "Musclog" and "Day", on purpose, because anyone holding your phone can read it. The heatmap dropped its badges and uses plain names with a divider, the same way the scores widget separates its two rows.

The camera and food logging shortcuts were already little plated tiles, so I left them alone.

All of this is for the plated themes. If you use a flat theme, the widgets stay flat. On iOS things are easier: SwiftUI can rotate a view, so the sticker is heavy italic text on a few rounded rectangles, and there is no card because iOS already gives a widget its shape.

## Three things that broke on the way

**Text is taller than I thought.** I budgeted 1.25 times the type size for a line. Android takes about 1.34. The difference was only a few dp, which is exactly enough to push the last bar into the edge of the card.

**Old data outlives new code.** Right after an update, a widget is still drawing the last data the old version saved, and that data has no sticker colours in it. My first iOS layout assumed they were there. It now falls back to the plain theme colours until the app runs again.

**"Musc..."** At 1.3 times text size the cycle widget could not fit its own app's name. The sticker now gives up some width so the name can keep it.

The tests now lay the cards out at real widget sizes, with large text, and fail if the content is taller than the card.

## Where it stands

The new look is in the code and will reach your phone with an app update. Your widgets stay where you put them.

I checked it on an Android 16 emulator, at normal and at 1.3 times text size. The screenshot above is from there, with made-up food and workouts. I have not seen the iOS versions running yet, and I have only tried one launcher, so if a corner looks clipped on yours, I would like to know.

The code is in [BalanceScoresWidget.android.tsx](https://github.com/blopa/musclog-app/blob/main/widgets/BalanceScoresWidget.android.tsx), [AndroidNutritionCard.tsx](https://github.com/blopa/musclog-app/blob/main/widgets/AndroidNutritionCard.tsx) and [scoreStickers.ts](https://github.com/blopa/musclog-app/blob/main/widgets/scoreStickers.ts).
