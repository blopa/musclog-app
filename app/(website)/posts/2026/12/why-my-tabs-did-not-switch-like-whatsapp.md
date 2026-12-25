---
title: 'Why my tabs did not switch like WhatsApp, and what it took to get closer'
date: '2026-12-25'
category: 'engineering'
description: 'Musclog already preloaded its main screens, but tapping between them still lagged. Measuring on a phone found a Home screen that redrew for nothing, a mascot sending thousands of events a second, and seven copies of the same bottom bar.'
tags: ['Musclog', 'React Native', 'Expo', 'Performance', 'Android', 'Open Source']
---

I was using WhatsApp, tapping between its tabs, and the screen changed about as fast as my finger moved. Then I did the same in [Musclog](https://github.com/blopa/musclog-app), my fitness app, and it did not.

The annoying part is that I thought I had already fixed this. Not long before, I had made the app preload the screens in the bottom bar, building them in the background shortly after Home appears. It helped a lot: the first visit to Food went from 778 to 222 ms, and the first visit to Workouts from 701 to 299 ms (with demo data and a rougher way of timing, so do not compare these with the numbers below). I was sure that was the end of it.

Oh boy, was I wrong. Preloading only helps the first visit. Every visit after that was about as slow as before, because the screen was already there. The time was going somewhere else.

Here is the difference on a Pixel 6, between the app as it was and as it is now, replayed ten times slower:

![Two phones side by side switching between Home, Workouts and Food in slow motion, with a millisecond counter under each. The new version shows each screen first.](/images/blog/2026/12/tab-switch-before-after.gif)

The animation is not a screen recording. It draws the measured median times on top of real screenshots, because recording the screen slows the phone enough to change what I am trying to show.

| What I timed, in milliseconds            | Before | After |
| ---------------------------------------- | -----: | ----: |
| Finger lifts, Workouts appears           |    216 |   147 |
| Finger lifts, Food appears               |    136 |   104 |
| Finger lifts, Home appears               |    252 |   131 |
| Finger rests on a button, button answers |    393 |    31 |

```mermaid
xychart-beta horizontal
    title "From finger lifting to the new screen (ms)"
    x-axis ["Workouts, before", "Workouts, after", "Food, before", "Food, after", "Home, before", "Home, after"]
    y-axis "Milliseconds" 0 --> 280
    bar [216, 147, 136, 104, 252, 131]
```

It took four changes. None of them was a clever trick. Each one was the app doing something it had no reason to do.

## Measure the thing you feel

A development build tells you very little about this: it runs unminified JavaScript with checks turned on. I wanted release builds, and I wanted to compare two of them without touching the app I actually use. A Gradle init script gives the test build a different application id, so it installs next to the real one:

```groovy
allprojects {
    plugins.withId('com.android.application') {
        android.defaultConfig.applicationIdSuffix = '.perf'
    }
}
```

Then the phone taps itself while Android records a trace:

```sh
adb shell atrace --async_start -b 65536 input view gfx am wm sched freq -a com.werules.logger.perf
adb shell input tap 338 2150
sleep 2
adb shell atrace --async_stop > tap.txt
```

The trace holds the touch events, the moment React Native inserts the new native views, the frames that get drawn and which thread was running on which processor core. A short script reads the number I care about: from the finger lifting to the first frame drawn with the new views.

```mermaid
sequenceDiagram
    participant F as Finger
    participant UI as UI thread
    participant JS as JavaScript thread
    F->>UI: touch down
    F->>UI: touch up (clock starts)
    UI->>JS: run onPress
    JS->>JS: navigation state changes, subscribers render
    JS->>UI: commit the view changes
    UI->>UI: mount and draw
    UI-->>F: new screen (clock stops)
```

Everything between those two arrows is mine to waste. I alternated between the old and new build several times, because one run on a phone proves nothing.

The table and animation at the top compare the app before the first change with the app after the last one: three such pairs, 21 timed taps per screen and version (15 held ones), on a fresh install with no data, in the default Retro look. The smaller comparisons in the sections below were measured step by step as I went, some in a flatter theme, so do not add them up.

## 1. Home redrew itself because the navigator moved

My Home screen called `useRootNavigationState()` to wait until the navigator was ready before handling a widget tap. It looks harmless. It also re-renders its caller on every navigation change, anywhere in the app.

A tab screen stays mounted after you leave it. So every tab switch re-rendered all of Home, inside the same commit that was supposed to show the next screen. In the web build, where I could count, that switch rendered 1,890 components. Without the hook it was 510.

The fix was to delete it. Home is a screen inside the navigator, so the navigator it was waiting for is always there:

```diff
-  const navigationState = useRootNavigationState();
...
   useEffect(() => {
-    if (!navigationState?.key) {
-      return;
-    }
-
     drainWidgetAction();
-  }, [navigationState?.key, drainWidgetAction]);
+  }, [drainWidgetAction]);
```

An ESLint rule now bans the hook everywhere except the two entry redirects that need it, so I cannot bring it back by accident.

The second half of this change was not about speed at all. My bottom bar buttons had no pressed state, so a finger resting on one saw nothing happen. They now fade as soon as the finger lands, and in the flat themes Android also draws a ripple with no delay. An app that answers at once feels faster even when the screen takes exactly as long.

## 2. Nothing had changed, but React could not know that

Food and Home still re-rendered on every switch. To find out why, I plugged a small fake React DevTools hook into the web build with Playwright. On each commit it walks the component tree and prints, for every component it is watching, which props, state slot or context changed.

My first version lied to me. It stopped after 300 hooks per component, the food screen has more than 400, and so it reported "nothing changed". With the limit raised, the answers were all the same kind:

- A hook reloaded on focus and stored an equal result in a new object.
- A blur handler cleared a selection that was already empty, also with a new object.
- A New Year card reloaded on every focus, which re-renders even when there is nothing to load.

React compares state with `Object.is`. A new object with the same contents is a change. The first fix is a few lines:

```ts
export function keepIfEqual<T extends object>(previous: T | null, next: T): T {
  if (previous === null) {
    return next;
  }

  const keys = Object.keys(next) as (keyof T)[];
  const unchanged =
    keys.length === Object.keys(previous).length &&
    keys.every((key) => key in previous && Object.is(previous[key], next[key]));

  return unchanged ? previous : next;
}
```

The second is to return the old state when there is nothing to do:

```ts
setState((current) => (current.keys.size === 0 ? current : { ...current, keys: EMPTY_KEYS }));
```

The third was to stop asking "did anything change while I was away?" on focus, and reload when one of the database tables the card counts is written to.

On web, one switch to Food went from 2,676 component renders to about 590, and one to Home from 5,166 to about the same, with neither screen rendering at all.

Anything a mounted tab does on focus or blur is paid for by every switch.

## 3. A mascot was sending thousands of events a second

Workouts was still slow, and only Workouts. With no workouts saved, that screen shows Loggy, my mascot, lifting weights. He is an SVG animated with Reanimated.

The trace showed the JavaScript thread about 55% busy and the UI thread about 91% busy while I did nothing. In one 2.7 second window the app handled 19,836 `topSvgLayout` events.

`react-native-svg` 15.16.0 sends a layout event to JavaScript each time a shape's bounds change, whether or not anything is listening. On Android it is unconditional, and on iOS it happens with the New Architecture. An animated drawing changes its bounds constantly.

```mermaid
flowchart LR
    A[Reanimated moves a path] --> B[Native bounds change]
    B --> C[topSvgLayout event]
    C --> D[JavaScript thread looks for a listener]
    D --> E[There is none]
    E -.next frame.-> A
```

I used [patch-package](https://github.com/ds300/patch-package) to stop sending the event. The catch is that `onLayout` on a single shape, such as a `Path`, no longer fires. The root `Svg` still has it, and I use none of the others.

There was a second half. Tabs stay mounted, so Loggy kept training behind Home and Food. His animation clock now stops when his tab is not showing:

```ts
const showing = use(ScreenFocusContext);

useEffect(() => {
  if (!showing) {
    return;
  }

  clock.value = 0;
  clock.value = withRepeat(withTiming(loopMs, { duration: loopMs, easing: Easing.linear }), -1);

  return () => cancelAnimation(clock);
}, [clock, loopMs, showing]);
```

```mermaid
xychart-beta horizontal
    title "How busy the phone was, standing still (%)"
    x-axis ["Workouts JS, before", "Workouts JS, after", "Workouts UI, before", "Workouts UI, after", "Home UI, before", "Home UI, after"]
    y-axis "Busy" 0 --> 100
    bar [55, 0, 91, 65, 60, 13]
```

### And then my taps got slower

After this change, tapping Food measured about 100 ms instead of 75. Nothing about Food had changed.

The traces also record processor frequency. The app was doing the same number of cycles, at a lower clock speed. Before, the phone was never idle, so it never slowed down. Fix a constant load and the governor does its job, and your next tap starts on a sleepier processor.

I kept the change, because work done for nothing still costs battery. But it taught me to compare cycles and not only milliseconds.

## 4. Seven bottom bars

Every main screen drew its own bottom bar. It was the simple thing when I built it: a layout component with the bar at the bottom, used by each screen.

With screens kept mounted, that meant several copies of the bar alive at once, each reading the current path to decide which button to highlight, so each one re-rendering on every switch. The new screen also had to mount and draw its own copy.

```mermaid
flowchart TB
    subgraph before [Before]
        direction LR
        H1[Home + bar] ~~~ W1[Workouts + bar] ~~~ F1[Food + bar]
    end
    subgraph after [After]
        direction TB
        N[Tab navigator] --> H2[Home]
        N --> W2[Workouts]
        N --> F2[Food]
        N --> B[One bar]
    end
    before ~~~ after
```

Expo Router's tab navigator, like React Navigation underneath it, takes a `tabBar` function. Mine used to return `null`. Now it draws the app's own bar once, for the tabs that have one:

```tsx
const renderTabBar: NonNullable<ComponentProps<typeof Tabs>['tabBar']> = ({ state }) =>
  tabHasBar(state.routes[state.index].name) ? <BottomBar /> : null;
```

Screens pushed on top of the tabs still draw their own, so the same layout component has to know where it is. A context tells it:

```tsx
export function MasterLayout({ children }: { children: ReactNode }) {
  const barBelow = use(BarBelowContext);

  return <ScreenLayout bottomBar={barBelow ? undefined : <BottomBar />}>{children}</ScreenLayout>;
}
```

Which tabs have a bar is now one table, and a test fails if the table and the screens disagree.

Compared with the build just before it, this took Food from 124 to 93 ms, Workouts from 166 to 141 ms and Home from 155 to 131 ms.

### The bug my first version had

Two of my tabs, Progress and Settings, have no bar. When you open one, the shared bar goes away and the tab area gets taller. That includes the hidden tabs, which I had not thought about.

A list scrolled to the very bottom cannot stay there when its viewport grows. Android clamps the scroll position, and it does not move back when the viewport shrinks again.

```mermaid
sequenceDiagram
    participant H as Home (hidden, scrolled to the bottom)
    participant N as Tab navigator
    N->>N: open Progress, remove the bar
    N->>H: you are taller now
    H->>H: clamp the scroll position
    N->>N: go back, restore the bar
    N->>H: you are shorter again
    Note over H: the list stays higher than you left it
```

My tests were green and my screenshots looked right. I found it by scrolling Home to the bottom, visiting Progress and going back, on the phone.

The fix is for a hidden tab that owns the bar to keep the same height while the bar is away, by padding itself with the bar's last measured height:

```tsx
<View className="flex-1" style={{ paddingBottom: hasBar && !barShowing ? barHeight : 0 }}>
```

`barShowing` comes from the navigator's `layout` prop, so every hidden tab learns about it in the same commit that removes the bar. An effect would be one commit too late, after the list had already moved.

## Where it stands

It is much better, and it is not WhatsApp. The highlight in the bar still moves in the same commit that shows the new screen. Now that there is only one bar, I could try moving it first and drawing the screen after. I have not measured that, so I will not promise it.

What I would tell myself at the start:

- Preloading a screen does not make switching to it free. Check what re-renders when you switch.
- A hidden screen is still a running screen. Its effects, animations and subscriptions are yours to pay for.
- Look at the threads while the app is doing nothing. That is where the mascot was hiding.
- Measure release builds on a real phone, alternate the two versions, and record the clock speed.
- Test the boring path afterwards. My only real regression was a scroll position.

The code is in [TabKeepAlive.tsx](https://github.com/blopa/musclog-app/blob/main/components/navigation/TabKeepAlive.tsx), [BottomBar.tsx](https://github.com/blopa/musclog-app/blob/main/components/navigation/BottomBar.tsx), [keepIfEqual.ts](https://github.com/blopa/musclog-app/blob/main/utils/keepIfEqual.ts) and the [react-native-svg patch](https://github.com/blopa/musclog-app/blob/main/patches/react-native-svg%2B15.16.0.patch).
