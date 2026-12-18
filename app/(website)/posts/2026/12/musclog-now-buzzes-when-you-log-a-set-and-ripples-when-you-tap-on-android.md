---
title: 'Musclog now buzzes when you log a set, and ripples when you tap on Android'
date: '2026-12-18'
category: 'product-updates'
description: 'I had a research report on haptics and touch feedback for workout apps, and used it to decide what Musclog should feel like. Logging a set, finishing a workout and a personal record now have a vibration, plain buttons stay silent, there is a switch to turn it all off, and Android gets the Material ripple. Here is what the report said, what I took, what I left out, and what I have not felt yet.'
tags:
  ['Musclog', 'Haptics', 'UX', 'Design', 'Accessibility', 'Android', 'React Native', 'Open Source']
---

A workout app gets tapped a lot. You log a set, adjust a weight, skip an exercise, delete a mistake, and most of the time you are not looking at the screen for long. Between sets you are looking at the room, or at nothing.

So how an app answers a tap matters more than I used to think. Not with a message, [I took most of those out](/blog/2026/12/my-app-said-saved-successfully-after-every-tap-so-i-took-the-snackbars-out), but with the other two ways a phone has of saying "that worked": a short vibration you feel, and a highlight you see where your finger landed.

I had a research report on exactly this, so I gave it to Claude and asked it to compare the advice with the app and fix what was missing. This post is what the report said, what ended up in Musclog, and what I decided not to do.

## What the report covered

It is a desk-research summary, not a study of its own. It pulls together Apple's guidance on haptics, Android's guidance, the WCAG criteria about motion, and Nielsen Norman Group's writing on microinteractions, and applies them to a workout logger. Four ideas run through all of it:

- **A haptic answers one clear event.** Apple sorts them into three families (a notification for success, warning or error; an impact of some weight; a selection tick for a value that changes) and says to use them for what they mean, not as decoration.
- **Android wants its own constants.** Instead of making up a vibration pattern, ask the system for one of its named feedback types (a confirm, a reject, a clock tick, a long press) so it follows the person's phone settings.
- **Overuse is the failure.** If everything buzzes, people stop noticing it or switch it off. The report's phrase for the goal is a haptic you hardly notice but would miss if it were gone.
- **Never haptics alone.** Some people can't feel them, or have them off. The visual change has to carry the meaning, and there should be a way to turn the buzzing off.

Then it goes through the events of a workout app one by one and says what each should feel like. That list is the useful part, so here it is next to what Musclog does now:

| Moment                      | What the report suggests                                   | What Musclog does now                                                                                              |
| --------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Tapping a button            | A highlight and a very light tap                           | The highlight (a ripple on Android). No vibration, on purpose                                                      |
| Long press                  | A medium tap when the action engages                       | Same as before, now through one shared helper                                                                      |
| A value changes             | A selection tick on each step                              | Steppers, segmented controls, selection chips, tick boxes and the plated switch tick                               |
| A set is logged             | A success pattern                                          | Success on logging a set, a tick on re-opening it, a light tap on skipping it                                      |
| Undo                        | A very subtle cue, or none                                 | None for the Undo message itself; the delete that led to it already played a warning                               |
| Loading or syncing          | None, or one buzz when it finishes                         | None                                                                                                               |
| Rest timer start and end    | A tick on start, a stronger pattern and a sound at the end | Unchanged: the rest alert already has its own vibration, chime and "get ready" heads-up, each with its own setting |
| Workout finished            | A strong success, under about 300 ms                       | A celebration pattern on the summary                                                                               |
| New personal record         | Clearly bigger than a normal success                       | A success followed by two heavy taps                                                                               |
| Delete or other destructive | A warning pattern                                          | A warning when you accept a destructive confirmation, and when an undoable delete runs                             |
| Something failed            | An error pattern                                           | Every error message plays one                                                                                      |
| Going offline               | Usually none                                               | None                                                                                                               |

## What Musclog did before

Musclog already vibrated in a handful of places: the bottom bar, a long press, a few selection moments, the voice button, some saves, and the rest timer. What it did not do was the most frequent thing you do in a workout app. Logging a set was silent. So was finishing a workout, beating a record, confirming a delete and a failure.

There was a second problem I only found by looking. Five different files called the vibration library directly, with no shared rule about which pattern to use. That meant there was nothing to switch off in one place, and nothing keeping the next screen consistent with the others.

## What buzzes now

**Logging a set** plays the system's success pattern, after the set has been saved. Not on the tap: if saving fails, you should not have been congratulated first. Re-opening a set plays a small tick, and skipping one a light tap, so you can tell the three apart without looking.

**Finishing a workout** plays a short celebration on the summary screen, and a **personal record** plays something visibly bigger: the same success pattern, then two heavy taps. Both are built on top of the success pattern so it still means "that went well", and both are kept well under 300 ms, the ceiling the report suggests even for a celebration. The summary only does this for a workout you finished in the last 15 minutes. You can open an old summary later, and its confetti replays, but a buzz for something you did last week would just be odd.

**Deleting** plays a warning when you accept a destructive confirmation, and when an undoable delete runs, since the point of those is that they are easy to reverse and easy to do by accident. **Errors** play the error pattern, through the same error messages that used to be silent.

**Values that change** tick: the plus and minus on a stepper, a segmented control, a selection chip, a tick box, the plated switch. This one is the easiest to overdo, so a few things are deliberate. The tick is the small one, not a tap. A plain button does not tick. And a stepper does not know the limit the screen clamps it to, so a press at the limit still ticks. That is a small lie in the feel of the control, and I decided one extra tick was a better trade than teaching every stepper about every screen.

## One buzz per action

The easy mistake with haptics is two things each playing one for the same tap. Deleting a workout plan did exactly that. You accepted the warning dialog, and then the screen played a success on top of it, which is the opposite meaning.

The rule now is that whoever owns the moment plays the haptic, and the caller adds none. The confirmation dialog, the steppers, the chips and the error messages each own theirs. A plain button, opening a screen and scrolling play nothing. Deleting a plan now buzzes once, as a warning, and an undoable workout delete buzzes as a warning instead of a success.

## On Android, the phone's own vibrations

Before, the app used generic vibration patterns on Android. Those are plain vibrator patterns, and they do not follow the person's own touch-feedback setting on the phone.

Now each moment asks Android for one of its named feedback types: a confirm for success, a reject for errors, a clock tick for value changes, a long press for warnings and the heavy taps, a context click for the in-between ones, and toggle on and off for a switch. These follow the phone's setting, and they are the types Android's guidance points to.

There is a catch. The confirm and reject types need Android 11, and the toggle types need Android 14. When a phone does not have one, the app falls back to the generic pattern instead of staying silent.

## A switch for all of it

Settings has a new **Haptic feedback** switch, under Appearance and home. It is on by default, and when it is off the app plays none of the above.

I went back and forth on this one. An earlier design note in the repo leaned on the phone's system setting alone. The report's checklist asks for an in-app control too, and on iPhone there is no per-app haptics setting you can reach from the app, so a person who finds the buzzing too much would have to turn off system haptics for everything. A switch in the app is kinder.

Two things the switch does not do. The rest timer's vibration is an alert, not touch feedback, and it has its own switch and firmness in the workout settings, so it keeps working when the haptic switch is off. And your phone's system haptics setting still applies on top of the switch.

To keep it that way, the vibration library can now only be imported by the two files that own haptics, and a lint rule fails the build otherwise. The next screen cannot quietly bypass the switch.

## The ripple

Haptics are the feeling half. The other half of "my tap landed" is what you see.

If you use an Android phone, you have seen this thousands of times without noticing: tap a row in your settings and a soft circle spreads out from where your finger touched, then fades. It is part of Material Design, Android's design language, and it tells you which thing you pressed. iPhone does not have it; a pressed thing there dims or highlights instead.

Musclog already had it on buttons, settings cards and grouped list rows. It did not have it on icon buttons, chips, ordinary list rows, the note cards or the date selector, which only faded a little. Now they ripple too, through one shared helper, so the colour and timing are the same everywhere.

A few decisions came with that:

- **The fade stays.** The ripple is added on top of it, not instead of it. None of this could be tried on an Android screen while it was built, and feedback should not depend on something nobody has seen. If the ripple does not draw as expected, the control still answers.
- **A rounded control clips its own ripple.** Without that, a ripple on a rounded button has square corners. Each of the controls above carries the clip, and the design notes say to add the clip and the ripple together.
- **A short delay of 130 ms.** Without it, scrolling a row of chips with your finger would flash a ripple on every chip you touched on the way. With it, a quick tap still shows the ripple when you let go. The trade-off is that the pressed fade on these controls also starts a moment later on Android.
- **Not in the plated style.** [Plated controls](/blog/2026/12/plated-style-and-background-pattern-for-every-theme), the look the Retro themes use and an option for every theme, draw their own press: the key moves down when you push it. A ripple on top would fight with it, so they opt out. One of them, the settings card, already had a ripple before, so it keeps that but without the delay, because the delay would hold back its own press animation.
- **Not on every card.** About ninety places in the app use the shared card that can be pressed, and a lot of them are rounded without a clip. Switching the ripple on there for all of them at once would have given those cards square corners. A card gets it when it clips, which is why the note cards and the date selector are in and others are not.

## What I left out

The report is a summary, and I did not follow all of it:

- **Skipping haptics when Reduce Motion is on.** The report says it for iPhone. Reduce Motion is about things moving on the screen. Haptics have their own system setting, which the phone applies itself. Tying one to the other would silence the vibrations for someone who only asked for calmer animations. The animations still follow Reduce Motion, as before.
- **A tap on every button.** It is on the report's own list for button presses, and it contradicts the report's own warning about overuse. A button that vibrates every time stops meaning anything.
- **A heavy tap alone for completion.** A heavy impact says "big" but not "good". The celebrations start from the success pattern instead.
- **A haptic when the Undo message appears.** The delete already played its warning. A second cue for the same action is two buzzes for one thing.
- **A haptic for loading and syncing.** The report itself says none. Whether you are offline is shown on screen and stays there.
- **Sound.** The report suggests optional chimes in places. The rest alert already has its own, with its own settings, and I did not add any others.

## What I have not felt yet

This is the part I want to be plain about. At the time of writing, none of this has been checked on a physical phone: the haptics have not been felt and the ripple has not been seen.

What is tested: that each moment calls the right haptic, once, and nothing when the switch is off or on the web; and that the ripple settings reach the controls on Android and are dropped on iPhone, the web and the Retro themes. A check also fails if anything writes a ripple by hand outside the shared helper. Jest cannot feel anything, and the web version of React Native drops the Android ripple before it reaches the page, so the ripple tests read the props the controls pass to the pressable rather than look at pixels.

What is not tested is whether it feels right. Android phones differ a lot in their vibration motors. The context click, the clock tick and the long press are the ones I most want a second opinion on, on a cheap phone and on an expensive one. For the ripple, the corner clip, the colours on every theme and whether a fast scroll through a row of chips flashes anything all need a look on a real device.

If you try it on Android and a buzz is too strong, too weak, or in the wrong place, or a ripple looks off on your theme, please tell me on [GitHub](https://github.com/blopa/musclog-app/issues). And if you don't like any of it, the switch is there.
