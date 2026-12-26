---
title: 'My camera widget opened the camera, closed it, and opened it again'
date: '2026-12-27'
category: 'engineering'
description: 'Tapping the Musclog camera widget had become a lottery. The cause was a link with no path that rebuilt the whole app. Here is the fix, and the new icon the widget got on the same day.'
tags: ['Musclog', 'React Native', 'Expo', 'Android', 'Design', 'Open Source']
---

[Musclog](https://github.com/blopa/musclog-app) has a home screen widget with one job: you tap it, the camera opens, you point it at your food. It is one square, and it should be the most boring thing in the app.

It was not. With the app already running in the background, I got a different result almost every time. Sometimes no camera. Sometimes the camera opened and closed again. Sometimes it opened, closed and then opened once more. And sometimes it just worked, which is the worst kind of bug, because for a moment you believe you imagined the others.

I had [just spent a while making tab switches faster](/blog/2026/12/why-my-tabs-did-not-switch-like-whatsapp), so that was my first suspect. That work did move the moment Home noticed a widget tap, and it may have made the timing worse. The cause was somewhere else.

## A link with no path

The widget opens this link:

```
com.werules.logger://?action=open-camera
```

Expo Router lets you look at an incoming link and rewrite it before it navigates, in a file called `+native-intent.tsx`. Mine did something sensible when the app was closed, and something else when it was already running:

```ts
if (action === 'open-camera') {
  (global as any).__PENDING_WIDGET_ACTION = action;
  return initial ? '/app' : path;
}
```

`initial` is true on a cold start. On a warm one, I returned the link as it came.

Look at the link again. It has a query and no path, so it means `/`. In Musclog `/` is a small entry screen whose only job is to send you to `/app`, and it lives outside the part of the project that holds the app. My root layout renders one child at a time, so going to `/` unmounted everything, the camera included, and then the redirect mounted it all again.

```mermaid
sequenceDiagram
    participant W as Widget
    participant R as Router
    participant A as The app
    participant E as Entry screen at /
    W->>R: ?action=open-camera
    R->>A: unmount everything
    R->>E: show /
    E->>R: redirect to /app
    R->>A: mount everything again
```

Meanwhile, three different pieces of code on the Home screen were trying to open the camera: one listening for links, one listening for the app coming back to the front, and the freshly mounted Home reading that global variable. Some of them belonged to the screen that was being torn down. Which one won decided what you saw.

I want to be honest about how I know this: I got there by reading the code, not by catching it in the act on a phone. It explains each thing I saw, which is why I trust it.

## The widget gets its own screen

I stopped trying to open a modal from whatever happened to be on screen. There is now a route, `/app/camera`, and the link always goes there:

```diff
 if (action === 'open-camera') {
-  (global as any).__PENDING_WIDGET_ACTION = action;
-  return initial ? '/app' : path;
+  return '/app/camera';
 }
```

The screen has nothing on it but the background colour. It waits until it knows your settings and whether your food diary is locked, opens the camera once, and when the camera closes it sends you Home.

```mermaid
flowchart TD
    T[Tap the widget] --> C[Go to the camera screen]
    C --> L{Food diary locked?}
    L -- yes --> U[Lock screen with a back button]
    U -- unlock --> O[Open the camera]
    L -- no --> O
    O --> X[Camera closes]
    X --> H[Home]
```

There is one catch in "send you Home". The camera has a button that takes you to the AI settings, and it closes the camera on the way. A screen that always goes Home on close would throw you out of the settings you just asked for. So it only leaves if it is still the screen you are looking at:

```ts
const leave = useCallback(() => {
  hasClosed.current = true;
  if (navigation.isFocused()) {
    goHome();
  }
}, [navigation, goHome]);
```

When you later come back from the settings, the screen notices the camera is already closed and takes you Home then. The global variable and two of the listeners are gone. There is one way to open the camera from the widget now, and it is the same whether the app was running or not.

## And it looks like an icon now

While I was on the widget, I also fixed how it looked. It was my camera artwork on a white rectangle that filled its whole cell, because the artwork was drawn for a white page. On a dark home screen it looked like a sticker someone had left there.

It sits among app icons, so now it is shaped like one: a square with a barcode viewfinder, the word "Musclog", and the colours of the theme you picked. If your theme uses the plated style, the tile looks like the plated app icon: cut corners, an offset plate, and a white barcode and name with a dark edge and a drop shadow.

![The old camera widget, a white rectangle with a green and blue barcode, next to the new tiles in the Depth, Light, Scope, Retro, Volt and Blush themes, flat with rounded corners and plated with cut corners and white lettering, on a dark and on a light wallpaper.](/images/blog/2026/12/camera-widget-before-after.webp)

That picture is drawn from the widget's artwork and theme colours. It is not a photo of a phone, and your launcher may round the corners its own way.

Making it was less obvious than it sounds. Android widgets built this way have no custom shapes, no borders and no text shadows. So the plated tile is seven flat images stacked on top of each other, each a plain white shape that the widget tints: the plate, the face, their edges, then the shadow, the edge and the white of the barcode and the name. One set of files serves every theme.

On iOS the tile uses the system's own barcode viewfinder symbol, in the rounded shape iOS gives every widget, with white lettering and a hard shadow on plated themes.

## Where it stands

Both changes are in the code and will reach your phone with an update. The link did not change, so a widget you already have keeps pointing at the right place.

The tests cover the routing, the closing and the lock, and I checked the new screen in a browser. A browser has no home screen, so it cannot tell me what a real tap on a real widget does. As I write this I have not done that yet, and after this bug I am not going to say "fixed" with a straight face until I have.

If you build something similar, the short version is this: give a deep link a real route to land on. A link that only carries a question mark and an action still has a destination, and it is probably not the one you meant.

The code is in [CameraLaunch.tsx](https://github.com/blopa/musclog-app/blob/main/components/camera/CameraLaunch.tsx), [+native-intent.tsx](https://github.com/blopa/musclog-app/blob/main/app/%2Bnative-intent.tsx) and [SmartCameraWidget.android.tsx](https://github.com/blopa/musclog-app/blob/main/widgets/SmartCameraWidget.android.tsx).
