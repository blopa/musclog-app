---
id: voice-commands
title: Voice commands
summary: Hold the centre button, say what you want, and Musclog turns it into a note, a meal, a weigh-in or a screen to open. Nothing is saved without a tap.
area: ai
platforms: [android, ios, web]
status: shipped
keywords: [voice, speak, dictate, microphone, hold to talk, voice command, voice input]
gates: [isAiConfigured]
sources:
  - components/modals/VoiceWeightSheet.tsx
  - components/modals/VoiceMeasurementSheet.tsx
  - components/modals/VoiceBodyFatSheet.tsx
  - components/modals/VoiceNumberSheet.tsx
  - utils/bodyLimits.ts
  - components/modals/VoiceConfirmSheet.tsx
  - components/navigation/CenterNavControl.tsx
  - utils/centerButtonGesture.ts
  - hooks/useHoldToTranscribe.ts
  - hooks/useSpeechAvailability.ts
  - utils/speechAvailability.ts
  - services/speech/
  - components/speech/SpeechSetupDialog.tsx
  - components/modals/VoiceSettingsModal.tsx
  - components/navigation/VoiceListeningOverlay.tsx
  - context/VoiceCommandContext.tsx
  - components/modals/VoiceCommandModal.tsx
  - components/modals/VoiceTranscriptModal.tsx
  - services/voiceCommand.ts
  - services/voiceRouter.ts
  - services/workoutVoiceRouter.ts
  - utils/voiceCommand/
  - utils/workoutVoice/
  - data/workoutVoiceHead.json
  - components/workout/session/WorkoutVoiceControl.tsx
  - components/workout/session/VoiceLogSetSheet.tsx
  - components/settings/VoiceToolsSheet.tsx
  - components/settings/VoiceAutoSendPicker.tsx
tests:
  - components/modals/__tests__/VoiceBodyFatSheet.dom.test.tsx
  - components/modals/__tests__/VoiceSettingsModal.dom.test.tsx
  - components/navigation/__tests__/CenterNavControl.dom.test.tsx
  - components/workout/session/__tests__/WorkoutVoiceControl.dom.test.tsx
  - components/workout/session/__tests__/VoiceLogSetSheet.dom.test.tsx
  - utils/__tests__/centerButtonGesture.test.ts
  - hooks/__tests__/useHoldToTranscribe.test.ts
  - hooks/__tests__/useSpeechAvailability.test.ts
  - services/__tests__/voiceCommand.test.ts
  - services/__tests__/voiceRouter.test.ts
  - services/__tests__/workoutVoiceRouter.test.ts
  - utils/voiceCommand/__tests__/resolve.test.ts
  - utils/voiceCommand/__tests__/nativeTools.test.ts
  - utils/workoutVoice/__tests__/head.test.ts
  - utils/workoutVoice/__tests__/spokenWorkout.test.ts
  - utils/workoutVoice/__tests__/sessionAction.test.ts
  - utils/workoutVoice/__tests__/workoutVoiceData.test.ts
settings: [nav_center_action, voice_command_tools, voice_auto_send_seconds, speech_engine, speech_local_model]
related: [ai-coach, ai-providers, on-device-ai, notes, navigation, cardio, body-metrics, workout-session, food-logging]
runtime: []
---

# Voice commands

## Overview

Voice input turns speech into text while the person holds the big centre button of the bottom bar. With an AI provider ready, the words become a voice command: the app picks one tool (for example "I weigh 82.4" opens a weigh-in to confirm, "add a note" opens the note form with the text filled in) and carries it out up to the point where a person taps to save. Speech never writes data by itself. Without a ready AI the same hold still transcribes, and the words are shown in a transcript sheet.

## Availability

- Platforms: Android and iOS use the phone's own offline recognizer, or the offline Whisper engine when the system one is missing. On web the browser does the recognizing (`VoiceTranscriptModal` shows the browser notice, `voiceInput.failure.browserNotice`). The recognizer choice, phone language and offline models are not shown on web (`isNative` in `VoiceSettingsModal`).
- Hold-to-talk needs the microphone. `useSpeechAvailability` decides whether a recording can start. A phone that cannot record draws the microphone disabled and opens the set-up dialog (`SpeechSetupDialog`) instead.
- Commands need an AI provider: `VoiceCommandContext` treats the AI as ready only when `aiReadiness(...) === 'ready'`, which covers the configured providers including on-device AI. The "Voice commands" section appears in Settings → Voice only while speech is ready (`isSpeechReady`), and its "Voice tools" row also needs `isAiConfigured`.
- The `open_camera` command needs a camera (`needsCamera`); without one it is left out of the tools offered.
- No subscription is required. Commands run through the AI you configured; the Musclog Iron hosted AI is one such provider (see [premium](premium.md)).

## Sub-features

- `hold-to-talk`: press and hold the centre button, speak, let go. Lets you record only when the button is set to voice.
- `recording-display`: Retro Dark frames the live caption and square level bars in a dark slab and gives the swipe targets coloured plates.
- `camera-or-voice`: the centre button is either the camera or the microphone (setting `nav_center_action`). Holding the camera button shows a small menu: "Record what you say" and a switch to the microphone.
- `gestures`: swipe up to lock a recording so you can keep talking (in camera mode you swipe up to speak), swipe down to cancel, swipe sideways to switch the button between camera and voice.
- `auto-send`: a locked recording can send itself after a pause; the wait is `voice_auto_send_seconds` (off, 2, 3, 5, 10 or 15 seconds, default 2).
- `voice-command`: the AI picks one of the enabled tools and the app performs it (table below).
- `voice-tools`: choose which of the 12 tools the AI may use, in the order you pick, with a limit note on how many it chooses between at once.
- `offline-speech`: the system recognizer, or the Whisper model set-up under Settings → Voice.
- `workout-session-voice`: during a live workout session (`WorkoutVoiceControl`), a hold-to-talk control sits beside "Complete set" (Guided) or above the rest bar (Inline). The control is drawn only when the Smart routing model is installed and the workout head is trained. When a trained workout head (`data/workoutVoiceHead.json`) and the on-device encoder are present, it classifies one of five in-session commands (`log_set`, `skip_set`, `next_exercise`, `rest_timer`, `session_note`) locally with deterministic slot parsing and no LLM or AI provider required. Otherwise it falls back on the same embedding to the general voice command flow with mid-workout exclusions (`start_workout`, `log_cardio`, `open_camera`, `add_note`). Nothing writes a workout record without a tap (`rest_timer` runs directly; `log_set`, `skip_set`, `next_exercise` with unresolved sets, and `session_note` confirm first).

Tools (labels from `voiceInput.command.tool.*`; the effect says what happens after the AI picks one):

| Tool | Label | What it does after the pick |
| --- | --- | --- |
| `copy_meal` | Copy a meal or a day | Opens the copy form for food already logged on another day |
| `search_food` | Search for a food | Opens food search with the food prefilled |
| `log_meal` | Log a meal | Opens a meal estimate for several foods, reusing saved meals and foods (see [food-logging](food-logging.md)) |
| `log_weight` | Log my weight | Confirm sheet "Log your weight" (past days only) |
| `log_body_fat` | Log my body fat | Confirm sheet "Log your body fat" (past days only) |
| `log_measurement` | Log a body measurement | Confirm sheet "Log your measurements" (past days only) |
| `log_cardio` | Log a walk or run | Confirm sheet before saving (past days only) |
| `add_note` | Take a note | Opens the new note form with the text filled in |
| `go_to` | Open a screen | Opens the screen the AI names (weekly review is "checkin") |
| `ask_coach` | Ask the coach | Opens the coach with the words in the composer; nothing is sent |
| `start_workout` | Start a workout | Asks which workout, then opens its session |
| `open_camera` | Open the camera | Opens the smart camera (needs a camera); with All-in-one camera on and no mode named, it opens Auto |

## User navigation

- Enable voice: Settings → Appearance and home → Center button, choose "Voice to text" (its description: "Hold it and speak: what you say becomes text, recognized offline on your phone"; web: "your browser turns what you say into text"). You can also switch by holding the camera button and swiping sideways.
- Offline speech and models: Settings → "Voice" (subtitle "Speech recognition and voice commands"), which opens `VoiceSettingsModal`: "Status", "Voice commands", and on phones "Recognizer", "Phone language" (Android) and "Offline models". The set-up dialog from a disabled microphone button opens the same modal.
- Voice tools: Settings → "Voice" → section "Voice commands" → "Voice tools" (the sheet "Voice tools"). The auto-send picker "Send after a pause" sits in the same section.
- Leave a voice command: tap Cancel, or the close control on the sheet. Nothing is saved by leaving.
- Route: none of its own; voice opens existing screens and sheets.

- Voice sheets: `VoiceCommandModal` opens `VoiceWeightSheet`, `VoiceMeasurementSheet` or `VoiceBodyFatSheet` for a spoken body figure. Those use `VoiceNumberSheet` to enter the number and `VoiceConfirmSheet` to confirm it before anything is saved.

## User journeys

1. Dictate a note. Hold the microphone button, say "Note: buy more oats", let go. The "Listening…" overlay shows the words as you speak. The AI picks "Take a note"; the new note form opens with the text. Tap Save note to store it.
2. Log a weigh-in. Hold, say "I weigh 82.4", let go. The "Log your weight" sheet opens with 82.4 in the field. Change it if needed and confirm. A weight given for tomorrow is refused for these past-only tools. A weight outside 30–300 kg (or body fat outside 5–60% in `VoiceBodyFatSheet`, both via `utils/bodyLimits.ts`) shows the range and cannot be confirmed.
3. Lock a long dictation. Hold, swipe up ("Swipe up to lock"), keep talking, then tap "Send what you said" or stop talking and let auto-send act.
4. Cancel. While holding, swipe down ("Swipe down to cancel") and let go: nothing is recognized or sent.
5. Recognition failed. Holding with no words shows "No words heard"; a denied microphone shows "Microphone access is off" with "Open settings". The failure sheets are the only feedback; hold again to retry.
6. No AI configured. Hold and speak: the transcript sheet "What you said" appears. Open AI settings is offered from the command sheet when the AI is missing.
7. Wrong pick. If the AI is unsure the sheet "What did you mean?" lists the offered tools ("Pick one and Musclog tries again.").
8. Ask the coach. Say "How much protein do I need?": the coach opens with the words in the composer and nothing is sent until you tap send.

## Programmatic interaction

- No `testID` is set on the voice components, so locate controls by accessible name: the centre button is labelled "Hold to speak" (`common.a11y.holdToSpeak`), or "Open camera" when the button is the camera, and "Speech recognition is not set up" while speech is unavailable.
- Browser automation of a real microphone is not possible. The fakes in `tests/helpers/voiceFakes.ts` replace the Web Speech API (`installFakeSpeech`: permission, hold, partial and final words, errors), the camera (`installFakeCamera`) and the AI (`installFakeAi`, which answers each reply by its schema name with a made-up key, so no real key is needed).
- Existing automation: `tests/screenshot-voice.spec.ts` (run with `npm run screenshots:voice`) drives every voice state and tool screen with these fakes, and fails on a blank screen.
- The copy-meal and search-food commands exercise the first visit to the food diary after a page load.

## Verification

- Confirming a dated body-metric entry stores the device’s UTC offset at midnight on the selected day.

- With the fakes, a hold shows "Listening…", then the transcript, then the command sheet or the opened screen. Nothing is written until the final tap in the sheet.
- The database changes only on the final save in the opened form: for example a weigh-in adds a `user_metrics` row, a note adds a `notes` row. A cancelled command leaves the tables as they were.
- Without a microphone permission, or with speech unavailable, the centre button is disabled and the set-up dialog opens instead of recording.
- With AI not ready, the transcript appears and no command runs.
- Unit coverage: gesture thresholds and transitions (`centerButtonGesture.test.ts`), the centre button (`CenterNavControl.dom.test.tsx`), the hold hook (`useHoldToTranscribe.test.ts`), the tool parser and resolver (`utils/voiceCommand/__tests__/`), the router (`voiceRouter.test.ts`) and speech availability (`speechAvailability.test.ts`). None of them drives a real microphone or a real model.

## Implementation references

- Centre button and gestures: `components/navigation/CenterNavControl.tsx`, `utils/centerButtonGesture.ts` (thresholds: hold 300 ms, lock 80, cancel 36, side switch 72).
- Recognizer client: `hooks/useHoldToTranscribe.ts`. Speech availability: `utils/speechAvailability.ts`, `hooks/useSpeechAvailability.ts`, `services/speech/`.
- Command flow: `context/VoiceCommandContext.tsx` (submit, perform, confirm states), `services/voiceCommand.ts` (`interpretVoiceCommand`), `services/voiceRouter.ts`, `services/workoutVoiceRouter.ts`.
- Workout session voice: `components/workout/session/WorkoutVoiceControl.tsx`, `components/workout/session/VoiceLogSetSheet.tsx`, `utils/workoutVoice/` (`types.ts`, `head.ts`, `spokenWorkout.ts`, `sessionAction.ts`), `data/workoutVoiceHead.json`, `data/rules/training.json` (`workoutVoice.confidenceThreshold`).
- Tools: `utils/voiceCommand/tools.ts` (`VOICE_TOOLS`), `utils/voiceCommand/toolSelection.ts` (default order and selection), `utils/voiceCommand/resolve.ts`, `utils/voiceCommand/parse.ts`.
- Sheets: `components/modals/VoiceCommandModal.tsx`, `components/modals/VoiceTranscriptModal.tsx`, `components/modals/VoiceConfirmSheet.tsx`, `components/navigation/VoiceListeningOverlay.tsx`.
- Settings: `components/settings/VoiceToolsSheet.tsx`, `components/settings/VoiceAutoSendPicker.tsx`, `components/modals/VoiceSettingsModal.tsx`, `components/speech/SpeechSetupDialog.tsx`.
- Maintainer reference: `docs/VOICE_INPUT.md`.

## Gotchas

- Intended: nothing is saved by speech alone. Every tool opens a form or sheet with the fields filled in, and the person saves.
- Intended: "Log" tools for weight, body fat, measurements and cardio accept past days only; a tomorrow date is refused.
- Intended: `ask_coach` only fills the composer. It never sends the message.
- `Observed:` with AI not ready the hold still records and shows the transcript sheet. I read the `onText` path in `CenterNavControl.tsx` but did not run it, so the exact sheet is not confirmed.
- Web recognition goes to the browser's own speech service, which may send the audio to its maker; the notice says so. The phone path stays on device (`requiresOnDeviceRecognition`).
- A microphone that cannot record must not swap the centre button for the camera. The button is disabled instead.
- `Observed:` the tool list is fixed in code (12 tools, `VOICE_TOOLS`). A new tool needs an entry there with its copy keys in every locale.

## Verification status

- Source: inspected for the centre button, gestures, recognizer, command service, tool table, settings and sheets.
- Tests: unit tests cover gestures, the centre button, the hold hook, parsing, resolving, routing and speech availability. No test drives a real microphone, a real model or a real key. `tests/screenshot-voice.spec.ts` covers the visible states with fakes.
- Runtime: not exercised.
