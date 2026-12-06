---
title: 'Adding a motion sensor no longer feels like a developer tool'
date: '2026-12-06'
category: 'product-updates'
description: 'Musclog has a new Devices screen: add a Bluetooth motion sensor by tilting it, see in plain words whether it is ready, and let it connect itself when a workout starts.'
tags: ['Musclog', 'Bluetooth', 'Sensors', 'Workouts', 'Privacy']
---

Musclog can record a set with a Bluetooth motion sensor and count the reps from the movement. Until now, getting one connected meant a list of scanned devices with their raw Bluetooth addresses, and a sensor that was asleep looked exactly like an app that was broken.

I rewrote that part. It lives in **Settings → Devices** now.

## Add it by tilting it

The setup is four short steps, and none of them asks you to know what a Bluetooth address is.

1. **Get it ready.** Switch the sensor on, keep it next to your phone and close the WitMotion app if it is open, because a sensor talks to one app at a time.
2. **Find it.** Musclog searches for about fifteen seconds. If nothing shows up, it tells you what to check instead of just stopping.
3. **Tilt it.** After you tap Connect, a dot on the screen moves with the sensor in your hand. If the dot follows, it is yours. If you are in a gym with three of the same sensor, this is how you tell them apart.
4. **Name it.** The sensor is only saved after you confirm it.

![The search screen: one sensor found, named Motion sensor with its model name underneath and a Connect button](/images/blog/2026/12/devices-find-your-sensor.webp 'Step two: the sensor shows up with its model name.')
![The tilt screen: a square with a green dot, and the text “The dot follows your sensor”](/images/blog/2026/12/devices-tilt-to-confirm.webp 'Step three: tilt it and watch the dot.')
![The confirmation screen, “Sensor added”, with a name field and a Done button](/images/blog/2026/12/devices-sensor-added.webp 'Step four: give it a name.')

Bluetooth permission is asked for when you tap Continue, not when you open Settings. On Android that is the Nearby devices permission, which Musclog does not use for your location. Data from the sensor stays on your phone.

## What state is it in?

A saved sensor is not the same as a connected one, and the app now says which it is, in words: not connected, connecting, getting ready, ready, receiving data, reconnecting, not found, Bluetooth is off, needs Bluetooth access. Each state has its own icon, so it never depends on a colour alone. A sensor that is simply asleep says “Not found” and tells you to wake it. It does not say anything is wrong.

Tap a sensor to rename it, check its live data, see troubleshooting tips or forget it. Under Technical details there is the model name, the Bluetooth ID with a copy button and the last problem, for when you need to ask for help.

![A sensor's page: “Ready · Receiving data”, battery 80%, a Disconnect button, then rows for Name and Check live data, and Troubleshooting and Technical details sections](/images/blog/2026/12/devices-sensor-detail.webp 'A sensor’s own page.')

## In a workout

You do not have to do anything. When you open a workout, Musclog connects to the sensor you used last, in the background. A bar under the header shows its state, with a **Record** button for the set you are on and **Stop** when you are done. Tap the bar to connect, disconnect or open Devices.

![A workout with a bar under the header reading “Motion sensor · Ready” and a Record button](/images/blog/2026/12/devices-workout-sensor-bar.webp 'The sensor bar, under the workout header.')

A few rules that I wanted to be true:

- **Opening the app never connects.** Only a workout does, and **Connect automatically** in Devices turns even that off.
- **If the link drops**, Musclog keeps waiting for the sensor to come back for as long as the workout is open, and the bar says “Reconnecting”.
- **When the workout ends** or you pause it, the sensor is disconnected, so it is not draining its battery in your bag.
- **A recording that was cut short is kept.** It is marked incomplete and has no chart, rather than being thrown away or quietly stitched to the wrong set.

## What I have not tested

I built and checked all of this against a simulated sensor, including the failure cases: Bluetooth off, permission refused, nothing found, a connection that fails. The next step is a real sensor on a real phone, on both Android and iPhone, and that is where I expect to find things that a simulation cannot show. The screenshots above come from the simulated one.

Musclog works with WitMotion sensors only. It does not connect to scales, heart rate straps or watches, and it does not promise to keep recording with the screen off.
