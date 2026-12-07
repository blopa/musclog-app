---
title: "Patching expo-speech-recognition so letting go doesn't cut off your sentence"
date: '2026-11-29'
category: 'engineering'
description: 'On Android, releasing the microphone button could throw away audio the recognizer had not finished with. Here is the cause, the patch, and a second fix that keeps iOS speech on the phone.'
tags: ['Musclog', 'React Native', 'Expo', 'Voice', 'Privacy', 'Open Source']
---

[Voice commands in Musclog](/blog/2026/11/talk-to-musclog-to-get-things-done) work by holding a button: press, speak, let go. It is natural to let go as you finish the last word, so release is the moment when the app is most likely to still be holding audio that has not become text.

On Android, that audio could be lost. The end of a sentence is often the part that matters, such as the meal in “copy yesterday's breakfast” or the unit in “I weigh 82.4 kilos”.

Musclog uses [expo-speech-recognition](https://github.com/jamsch/expo-speech-recognition), which gives React Native one API over the Android, iOS and web recognizers. This post is about the [patch I apply to version 58.0.1](https://github.com/blopa/musclog-app/blob/8ebd07e7d17d5a220d2530040e59bc88a89a3e81/patches/expo-speech-recognition+58.0.1.patch).

## Who owns the microphone

The explanation starts with a detail that the JavaScript API hides. Musclog asks for continuous, on-device recognition, so pauses don't end the session. On Android 13 and newer, the library handles continuous mode by recording the microphone **itself**. It writes the audio into a pipe and gives the recognizer the read end:

```kotlin
audioRecorder = ExpoAudioRecorder(reactContext, null)

audioRecorder?.let {
    intent.putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE, it.recordingParcel)
    // channel count, encoding and sample rate follow

    if (options.continuous == true) {
        intent.putExtra(
            RecognizerIntent.EXTRA_SEGMENTED_SESSION,
            RecognizerIntent.EXTRA_AUDIO_SOURCE,
        )
    }
}
```

That makes three moving parts: a recording thread filling the pipe, a recognizer reading from it, and the library's service coordinating the two. A segmented session returns text in pieces through `onSegmentResults` and finishes with `onEndOfSegmentedSession`.

## What letting go did

Releasing the button calls `stop()` from JavaScript. In 58.0.1, the native side looked like this:

```kotlin
fun stop() {
    mainHandler.post {
        recognitionState = RecognitionState.STOPPING
        try {
            speech?.stopListening()
        } catch (e: Exception) {
            // do nothing
        }
    }
}
```

It told the recognizer to stop listening, but left the library's own recorder running and the pipe open. Then `onSegmentResults` ended with this:

```kotlin
// If the user opted to stop
if (recognitionState == RecognitionState.STOPPING) {
    teardownAndEnd()
}
```

The first segment to arrive after release ended everything. `teardownAndEnd()` cancels and destroys the recognizer, and only then stops the recorder. If more speech was still waiting in the pipe, or inside the recognizer, there was nothing left to report it.

```mermaid
sequenceDiagram
    participant Library
    participant Recorder
    participant Recognizer
    Recorder->>Recognizer: audio through a pipe
    Library->>Recognizer: stopListening()
    Note over Recorder: still recording, pipe still open
    Recognizer-->>Library: next segment result
    Library->>Recognizer: cancel() and destroy()
    Library->>Recorder: stop and close the pipe
    Note over Recognizer: unreported speech is lost
```

The documentation for [`EXTRA_AUDIO_SOURCE`](https://developer.android.com/reference/android/speech/RecognizerIntent#EXTRA_AUDIO_SOURCE) says that the caller is responsible for closing the audio. About a session segmented on that source, it says it “will end when and only when the audio is closed”. So the signal for “I have finished speaking” in this mode is closing the audio, and release wasn't doing that first.

## Close the audio, not the recognizer

The fix turns the order around. When the library owns the recorder in a continuous session, `stop()` now stops the **recording** and leaves the recognizer alone:

```kotlin
fun stop() {
    mainHandler.post {
        recognitionState = RecognitionState.STOPPING
        if (options.continuous == true && audioRecorder != null) {
            // Segmented sessions fed by EXTRA_AUDIO_SOURCE finish when the source closes.
            // Let the recognizer drain its buffered audio and report its final segments.
            stopRecording()
        } else {
            try {
                speech?.stopListening()
            } catch (e: Exception) {
                // do nothing
            }
        }
    }
}
```

Closing a pipe is not the same as cancelling the work. The bytes already in it can still be read, and the reader reaches end of file after them. The recognizer has its own copy of the file descriptor, so it can work through what it received after the app closes its side.

I also removed the early teardown from `onSegmentResults`. A segment result is now only a result. The session ends when the recognizer calls `onEndOfSegmentedSession`, or reports an error.

```mermaid
sequenceDiagram
    participant Library
    participant Recorder
    participant Recognizer
    Recorder->>Recognizer: audio through a pipe
    Library->>Recorder: stop
    Recorder->>Recognizer: finish writing, then close the pipe
    Recognizer-->>Library: remaining segment results
    Recognizer-->>Library: onEndOfSegmentedSession()
    Library->>Recognizer: destroy()
```

## Finish writing before closing

Closing the audio on purpose exposed a smaller race. The recorder's `stop()` asked the recording thread to finish, then closed the pipe without waiting for it. The thread could still be forwarding its last buffer.

The patch waits for the writer, with a limit:

```kotlin
isRecordingAudio = false
audioRecorder?.stop()
stoppedAtMillis = System.currentTimeMillis()
// stop() unblocks AudioRecord.read. Give the writer time to forward its last buffer
// before closing the pipe, but do not block the main thread indefinitely if it stalls.
try {
    recordingThread?.join(500)
} catch (e: InterruptedException) {
    Thread.currentThread().interrupt()
}
audioRecorder?.release()
// the pipe is closed after this
```

The flag is now `@Volatile`, because one thread writes it and another reads it in a loop. This `join` runs on the main thread, so a stalled writer can block the UI for up to half a second. I chose a bounded wait over an unbounded one.

There is one more consequence. `stopRecording()` used to be called only during teardown. Now `stop()` calls it first and teardown calls it again, so an `audioEnded` flag makes the second call return early. Without it, JavaScript would receive two `audioend` events for one session.

## JavaScript has to wait too

A native fix is no use if the app stops listening to the library when the finger lifts. Release moves Musclog into a `finishing` state, but its result and error listeners stay attached until the session sends `end`. In continuous mode, every final result is a new segment, so the app appends finals and lets each interim result replace the previous one.

Waiting needs a limit. A recognizer that never ends must not leave the button stuck:

```ts
session.finishTimer = setTimeout(() => {
  if (host.getCurrentHold()?.session === session) {
    abandonRecognitionSession(session, host);
  }
}, VOICE_FINISH_TIMEOUT_MS); // 6 seconds
```

After six seconds, the app keeps whatever it has heard and calls `abort()`. If some text was recognized before a late error, the text wins. Cancelling by sliding down is different: it calls `abort()` immediately and discards the words.

That gives `stop()` and `abort()` clearly separate jobs. One means “finish this”, and the other means “throw it away”.

## The other fix: on-device means on-device

The same patch file has an iOS change. Musclog sets `requiresOnDeviceRecognition: true`, because on a phone it should not send speech to a server. Version 58.0.1 applied that setting conditionally:

```swift
if recognizer.supportsOnDeviceRecognition {
  request.requiresOnDeviceRecognition = options.requiresOnDeviceRecognition
}
```

If the recognizer for a language did not support on-device recognition, the flag was never set and the request carried on as an ordinary one, which can use the network. The requirement was quietly dropped.

Setting the property unconditionally is not enough of a guarantee either. [Apple's documentation](https://developer.apple.com/documentation/speech/sfspeechrecognitionrequest/requiresondevicerecognition) says a request only honors it when `supportsOnDeviceRecognition` is also true. My patch checks that before starting:

```swift
if options.requiresOnDeviceRecognition {
  let onDeviceRecognizer = resolveLocale(localeIdentifier: options.lang)
    .flatMap { SFSpeechRecognizer(locale: $0) }
  if onDeviceRecognizer?.supportsOnDeviceRecognition != true {
    sendErrorAndStop(
      error: "language-not-supported",
      message: "On-device recognition is not available for \(options.lang)"
    )
    return
  }
}
```

Failing is the right result here. Musclog can then explain what to change for that language.

[Version 58.0.2](https://github.com/jamsch/expo-speech-recognition/releases/tag/v58.0.2), released on 29 November 2026, adds its own iOS guard against this fallback. It reports `not-allowed`, which my app currently reads as a permission problem, so I need to change that mapping before dropping my version. The two Android files discussed above are the same in 58.0.2 as in 58.0.1.

## Keeping the patch in place

[patch-package](https://github.com/ds300/patch-package) applies the diff after installation. The version is part of the filename, and this package's native code is compiled as part of my app build. That second detail matters: with a module that ships a prebuilt Android library, editing its Kotlin source may change nothing until you also make it build from source.

A test checks that the installed version is the one the patch was made for, that the patch file exists and that the iOS guard is in the installed Swift file. Another feeds a mocked recognizer results **after** release and checks that Musclog combines them before showing the text.

Neither test runs Kotlin. They protect the patch setup and the JavaScript behaviour, while the Android lifecycle has to be checked on a real device. Recognizer implementations also differ, so documented behaviour is a starting point rather than a promise about every phone.

## Before you copy it

This patch is shaped around one use: a continuous microphone session without a saved recording. I would check these things before using it elsewhere or proposing it upstream:

- Removing the early teardown also affects other segmented sessions, including audio files and persisted recordings. Those paths need their own tests.
- The new `stop()` reads `options`, which is assigned by `start()`. It needs a guard for a caller that stops before ever starting.
- The recording loop ends after its current read. It does not explicitly drain anything still left in Android's `AudioRecord` buffer, so that is where I would look if the final syllable were clipped.

The lesson I took from this is to follow the audio, not the button state. “Stopped” can mean that the microphone is off, that the input is closed, or that recognition is complete. Hold-to-talk needs those to happen in that order. The [voice router post](/blog/2026/11/how-i-built-musclogs-voice-router) picks up from there, once there is a complete sentence to understand.
