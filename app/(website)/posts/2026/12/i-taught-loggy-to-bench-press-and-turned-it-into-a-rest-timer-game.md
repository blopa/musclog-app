---
title: 'I taught Loggy to bench press, then turned it into a rest timer game'
date: '2026-12-05'
category: 'engineering'
description: 'How a mockup of a log on a bench became hand-traced SVG parts, how those parts became a bench press with real elbows, and how one CSS animation became a timing game you can play between sets.'
tags: ['Musclog', 'Loggy', 'SVG', 'Animation', 'React Native', 'Expo', 'Game', 'Open Source']
---

Resting between sets is mostly watching a number go down. Musclog now has an optional alternative: Loggy lies down on a bench under the countdown and presses, and you time his reps.

![Loggy, a green log with a headband and sneakers, bench pressing: the elbows bend as the barbell comes down towards his face, then he drives it back up](/images/blog/2026/12/loggy-bench-press.svg)

That is not a video. It is an SVG, generated from the same parts and keyframes as the Loggy in the app. This post is about the three things it took: drawing him, making him press, and turning the press into a game.

## Drawing a log lying down

[Loggy](/blog/2026/11/my-mascot-was-a-kettlebell-named-loggy-until-i-remembered-what-a-log-is) is a log with arms and legs, drawn as a library of SVG parts. He had never lain down. I had a mockup of the pose, and the bench and the barbell were already traced, so what was missing was him.

![Two pictures side by side: the mockup of Loggy bench pressing, and the finished hand-traced SVG, which matches it closely except that the fingers wrap over the bar](/images/blog/2026/12/loggy-bench-mockup-and-traced.webp 'The mockup on the left, the SVG on the right.')

As with every Loggy pose, nothing is auto-traced. Claude wrote the paths by hand from coordinates read off a gridded, zoomed copy of the mockup, and I checked each render against it. An auto-tracer would have given me one flat blob per colour, and a flat blob cannot bend an elbow.

Looking closely is where the corrections came from:

- **The nose was upside down.** The face is the existing lifting face, scaled and tilted to fit a head that is leaning back. The nose needed turning a further 180 degrees.
- **The barbell was at the wrong angle.** The existing one was drawn flatter than the mockup, so this pose got its own, slightly tilted copy.
- **The mockup had a bug.** The bar crossed in front of his fingers. A hand that holds a bar goes around it, so that is one thing I did not copy.
- **The arms looked faceted.** The first attempt at them was built from traced outlines and had corners where a limb should flow. A few hand-placed curves replaced them.

Then there is everything you cannot see in a still. Part of the log is hidden behind his right arm. Once that arm moves, whatever is behind it shows, so the outline and shading back there had to be completed from imagination. And any stroke belonging to the face, the sweat drops or an arm had to be taken off the log itself, or it would stay behind as a ghost when the real one moved.

## A grip is two drawings

A fist around a bar is in front of it and behind it at once. SVG paints in order and has no way to say “both”, so each hand is two layers: the palm goes down first, then the bar, then the fingers and thumb.

![Three close-ups of Loggy's left hand being assembled: the palm alone, then the bar painted over the palm, then the fingers and thumb painted over the bar](/images/blog/2026/12/loggy-bench-grip.webp 'Palm, bar, fingers.')

My first version painted the whole fist over the bar, so the bar ran behind the hand instead of through it. A test now checks that each palm comes before the barbell in the stack, each set of fingers after it, and that both halves of a hand move identically.

## Making him press

The still is drawn at the top of the rep, arms extended. The animation is plain CSS keyframes in a [2.8 second loop](https://github.com/blopa/musclog-app/blob/main/assets/avatars/loggy-parts/animations/benching.css), and an arm is two nested groups so that it can bend:

- the upper arm rotates around the shoulder
- the forearm, nested inside it, rotates around the elbow
- the hands and the bar do not rotate with the arm at all; they travel down on their own

The third point is the awkward one. A wrist on a rotating forearm moves along an arc, while a translated hand moves in a straight line. The two only agree at the keyframes, and in between they drift apart. So the animation is held to a rule by a test: sample the loop every 10 milliseconds, and neither wrist may separate from its hand, nor the hand from the bar, by more than 0.6 units on a drawing 784 units wide.

The first version passed that test and barely moved. The fists came down about 18 units on one side and 26 on the other, partly because the rig notes said to stop before the bar covered his face. It was a tidy rule and the wrong one. A bench press goes to the bottom. The final version travels 63 and 76 units, the bar ends up in front of his eyes, and it reads as a rep.

![The bottom of the rep in two versions: on the left the first animation, where the bar stops high above his face; on the right the final one, where the elbows are fully bent and the bar has come down across his eyes](/images/blog/2026/12/loggy-bench-first-and-final.webp 'The lowest point of the first version, and of the final one.')

Going deeper meant bigger rotations, which meant more drift, so the 11 keyframe stops became 19. The test that used to ask for more than 15 units of travel now asks for more than 60, so nobody can quietly tidy the rep away again.

## The game does not play the animation

The app cannot run CSS animations on an SVG, so a [generator already turns them into data](/blog/2026/11/my-mascot-was-a-kettlebell-named-loggy-until-i-remembered-what-a-log-is) that a Reanimated clock plays back. Normally that clock just runs in circles. For the game, `LoggyPose` accepts a clock from outside, and whoever holds it decides where in the rep Loggy is.

The loop already has the shape of a rep: down, a pause at the bottom, up. The game reads the borders out of the animation itself:

```ts
const frames = animation.layers.barbell.frames;
const segments = {
  downEnd: frames[8].at * animation.loopMs,
  holdEnd: frames[9].at * animation.loopMs,
  upEnd: frames[17].at * animation.loopMs,
};
```

Then it scrubs. A descent that should last four seconds moves the clock from zero to `downEnd` over four seconds. A good press runs the upward part in 0.26 seconds. A failed one runs it in 1.8, with a sine wave added to the clock:

```ts
if (state.phase === 'stalled') {
  return segments.holdEnd + Math.abs(struggleMs(state, now));
}
```

That line is Loggy straining at the bottom, arms and bar shaking. There is no second drawing and no second animation. It is the same rep, rocked back and forth by 110 milliseconds.

## One tap per rep

A ring closes onto a target while the bar comes down. Tap as it crosses the highlighted band and he drives the weight up; the brighter stripe in the middle is a perfect. Miss, or do nothing, and he gets stuck.

```mermaid
stateDiagram-v2
    state "Bar coming down" as down
    state "Held at the bottom" as bottom
    state "Fast press" as fast
    state "Stuck and shaking" as stuck
    state "Slow, shaky press" as slow
    state "Locked out" as top
    [*] --> down
    down --> bottom: no tap yet
    down --> fast: hit
    down --> stuck: miss
    bottom --> fast: hit
    bottom --> stuck: miss or too late
    stuck --> slow
    fast --> top
    slow --> top
    top --> down: next rep
```

The rules are [a pure TypeScript module](https://github.com/blopa/musclog-app/blob/main/utils/restGame/restGameEngine.ts): give it a state and a time, get the next state back. Randomness is passed in as a function, so a test can ask for exactly the rep it wants, the tightest or the most generous, and check it. On the phone the same functions run as worklets, on the UI thread, so a busy JavaScript thread does not get between your thumb and the verdict.

## Five commits to find the timing

The first version said “Tap when the rings meet” and had one thin target circle. It worked, in the sense that it compiled and counted. Then it went through five commits in 24 minutes:

| Version | How the ring behaves                             | How much room you get                |
| ------- | ------------------------------------------------ | ------------------------------------ |
| First   | Appears 0.9 to 1.6 s before the hit              | Fixed: ±220 ms, not shown on screen  |
| Second  | Closes over the whole descent                    | Same, now shaded on the target       |
| Third   | Only the last 0.9 s, at constant speed           | Same, drawn as a band                |
| Fourth  | Fades in as a warning, then closes in 1 to 1.8 s | Rolled for each rep: ±120 to ±260 ms |
| Now     | Closes in 0.6 to 1.9 s                           | Rolled for each rep: ±60 to ±450 ms  |

The change that matters is the last column. With a fixed window you learn one rhythm and then you are just repeating it. Now every rep rolls its own descent, ring speed and window, so you have to read the one in front of you. The band is calculated from that rep's numbers, which keeps it honest: the ring's edge is inside the stripe exactly while a tap would count.

![The rest game during a workout, with a thin target band: Loggy lowering the bar beside a white ring closing on a narrow green circle, a streak of 2 and the rest countdown above](/images/blog/2026/12/loggy-bench-rest-game-thin-band.webp 'A thin band.')
![The same screen with a very wide green target band, which gives much more room for the tap](/images/blog/2026/12/loggy-bench-rest-game-wide-band.webp 'A wide one, a few reps later.')

All of these numbers sit in [`data/rules/training.json`](https://github.com/blopa/musclog-app/blob/main/data/rules/training.json), which is why the last two tuning commits changed no code outside their tests.

## Left hands, and a high score

Two things followed once it was playable.

**Your thumb is part of the layout.** Loggy is on one side and the ring on the other, so which side the ring is on matters. Your profile now has a handedness setting (right, left or both), and if you are left-handed the two swap places. You can tap anywhere on the panel either way.

**Of course there is a high score.** The streak counts hits in a row during one rest. Your best one stays on your device and shows under the streak and on your profile. It is not part of backups.

## It stays out of the way

The game is **off by default**. Turn it on in **Workout settings → Rest timer → Rest game**. It then appears in the expanded rest timer, but only while Loggy and his animation are both on and your phone is not asking for reduced motion. Otherwise you get the big countdown you had before. The time left stays visible while you play, and skipping or adding rest works as usual.

It counts nothing towards your training. It does not log a set, change a target or award anything. It is something to do with the ninety seconds between the sets that do count.

## What I would tell my past self

**Draw for the movement, not for the still.** The split hand, the finished log behind the arm and the nested forearm cost little while drawing and would have been a redraw later.

**A test can pin the wrong thing politely.** “The wrists stay attached” was true of a rep that hardly moved. It needed a second line saying how far the bar has to go.

**An animation you can scrub is a game engine you did not have to write.** One loop, a clock held from outside and a few numbers in a JSON file gave a descent, a fast press, a grind and a failure.

Loggy's artwork, this pose included, is [public domain](https://github.com/blopa/musclog-app/blob/main/assets/avatars/LOGGY_LICENSE.txt). If you want him benching on your own website, the [animated SVG](https://github.com/blopa/musclog-app/blob/main/assets/avatars/loggy-animated/loggy-benching.svg) is yours.
