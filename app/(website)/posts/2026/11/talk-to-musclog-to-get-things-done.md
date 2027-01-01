---
title: 'You can now talk to Musclog to get things done'
date: '2026-11-29'
category: 'product-updates'
description: 'Hold the center button and ask Musclog to log a meal, find a food, open a workout or take a note. Here is how voice commands work, and why I ended up building a small model to choose the right action.'
tags: ['Musclog', 'Voice', 'On-device AI', 'Machine Learning', 'Privacy', 'Open Source']
---

Sometimes I know exactly what I want to put in Musclog, but getting there means finding the right screen, tapping through a form and typing it all out. That feels especially silly when the thing I want to record is a sentence: “I had two eggs and toast for breakfast.”

Musclog can now turn sentences like that into actions. Hold the big button in the middle of the navigation bar, say what you want, and let go. If the button is showing the camera, hold it, swipe up, say what you want, and tap send. The app opens the right place with the details it understood, ready for you to check.

![Musclog listening to a voice command, with the recognized words above the microphone](/images/blog/2026/11/voice-listening.webp)

It sounds simple, but getting the app to choose the right action turned out to be a much more interesting problem than I expected. I ended up making a small model just for that decision. First, here's what you can do with it.

## One button for the camera and your voice

The big button in the middle of the navigation bar starts out as the camera, and you don't have to give that up to use your voice. A tap opens the camera as usual. Hold it, and the screen shows what you can do from there:

- **Swipe up** to speak. The recording stays on after you lift your finger, so tap the send button when you're done.
- **Swipe left or right** to turn the button into a microphone.
- **Swipe down** to cancel.
- **Let go** without swiping to open the camera.

![Holding the camera button shows swipe up to speak, swipe sideways to switch to the microphone and swipe down to cancel](/images/blog/2026/11/voice-camera-hold.webp)

If you talk more than you take photos, keep it as a microphone. Then you only hold it, speak and let go, and a swipe to either side brings the camera back. You can also choose **Camera** or **Voice to text** under **Settings → Appearance and home → Navigation bar → Center button**.

![The Center button setting offers Camera or Voice to text](/images/blog/2026/11/voice-picker.webp)

While you hold the microphone, you can slide your finger up to lock it and keep talking hands-free, then tap the send button. Slide down to cancel. You will see the words as they are recognized, so you can tell if your phone heard something unexpected.

Letting go has to finish your sentence, not cut it off. Getting that right on Android meant changing the speech library, which I explain in [how I patched expo-speech-recognition](/blog/2026/11/patching-expo-speech-recognition-so-letting-go-keeps-your-words).

Voice recognition is available on iOS, Android 13 and newer, and web browsers that support speech recognition. Where it isn't, the camera button just opens the camera. On a phone, you may need to download the language or enable its dictation first. Set up an AI provider to turn the text into an action; without one, the recognized text opens in a window instead.

## Things you can say

You don't need a fixed phrase. These are examples of the ten kinds of action Musclog can try:

- **“I had the same breakfast as yesterday.”** Open the copy review for that meal.
- **“Search oats for lunch.”** Open food search with the search filled in.
- **“I had two eggs and toast for breakfast.”** Review a meal with the foods the app found or estimated.
- **“I weigh 82.4 kilos.”** Review a weigh-in, including the date and your preferred unit.
- **“Note: buy more oats.”** Open a new note with your words filled in.
- **“Show my weekly review.”** Go to a supported screen.
- **“How much protein do I need?”** Open the coach with your question ready to send.
- **“Start my leg workout.”** Resume a live session or preview a saved workout.
- **“I ran five kilometres in thirty minutes.”** Review a cardio log.
- **“Open the camera to scan a barcode.”** Open a supported camera mode.

Opening a screen can happen straight away. A meal, weight or cardio entry gives you a chance to review and save it yourself. The same goes for a note: voice fills it in; you decide what to keep. The coach receives your question only when you send it.

If Musclog can't make sense of a command, it asks what you meant. Pick an action and it will try the same words again, or ask the coach. You can also choose and order the actions you want it to offer under **Settings → Voice → Voice tools**.

## Why choosing the action was hard

A sentence has at least two jobs. “I had the same breakfast as yesterday” means **copy a meal**, and it also supplies the meal and day. “Search oats for lunch” means **search**, with a food and meal to fill in. Before Musclog can extract details, it needs to decide which task you meant.

The smaller language models that can run on a phone struggled with that choice when offered more actions. They sometimes preferred the first tool in the list or chose an action for a sentence that wasn't a request. Offering fewer tools helped, but it also meant that some useful commands were unavailable unless you changed your preferences.

So I split the job in two. The optional **voice model** chooses an action first. If that action needs details, the language model then reads those details for that one action. Some actions need no extra extraction at all. The app still checks the result, and an unclear or unusable answer takes you to the picker.

The voice model is a classifier I trained for Musclog using a pre-trained multilingual sentence encoder, not a language model I built from scratch. It is an optional 53 MB download for the downloaded on-device AI. With it installed, that AI can offer all ten selected voice actions. Without it, or if it cannot run, voice falls back to the existing language-model route and its smaller selection of tools. Cloud providers can already offer all ten without this download.

On a desktop test of 83 written sentences with three tools offered, the router chose correctly 77 times, compared with 63 for the 450M language model. On 160 sentences with five tools, it chose correctly 153 times, compared with 124 for the 1.2B model. These measure **tool choice**, not the whole command or its extracted details. The sentences were written, not recordings, and I haven't measured this on a phone. It can still get a command wrong.

I wrote a [separate technical post about building the voice router](/blog/2026/11/how-i-built-musclogs-voice-router), including the training data, the smaller encoder and what the tests do and don't tell us.

## What happens to your voice?

On a phone, speech recognition happens offline in the app's language. Musclog neither stores nor sends the audio. The recognized text goes to the AI provider you chose; if you use the downloaded on-device AI, it stays on your device for that step too.

On the web, your browser handles speech recognition and may send audio to its maker's servers. Musclog tells you before your first use; it does not receive or store that audio. In either case, check the result before saving: recognition and AI can both make mistakes.
