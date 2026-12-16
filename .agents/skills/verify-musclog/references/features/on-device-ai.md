---
id: on-device-ai
title: On-device AI
summary: Run the coach and meal photo reading on the phone, with Apple Intelligence on iPhone or a model you download, and no data sent out.
area: ai
platforms: [android, ios]
status: shipped
keywords: [offline, private, apple intelligence, download model, smart routing, no internet, local ai]
gates: [isAiConfigured, hasLocalAiOption]
settings: [use_on_device_ai, on_device_engine]
routes:
  - /app/settings
sources:
  - components/localModels/ImportModelSheet.tsx
  - components/settings/OnDeviceAiSection.tsx
  - components/settings/SmartRoutingSection.tsx
  - components/localModels/LocalModelCard.tsx
  - components/localModels/SmartRoutingCheckbox.tsx
  - components/localModels/useSmartRoutingAddOn.ts
  - app/app/onboarding/on-device-ai-options.tsx
  - components/modals/AINotConfiguredModal.tsx
  - services/onDeviceAiSetup.ts
  - services/localModels/modelStore.ts
  - services/localModels/modelStore.web.ts
  - services/localModels/modelDownload.ts
  - services/localModels/modelInstall.ts
  - services/localModels/modelDiskScan.ts
  - services/localModels/modelFolders.ts
  - services/localModels/llamaRuntime.ts
  - services/localModels/llamaRuntime.web.ts
  - utils/onDeviceAi.ios.ts
  - utils/onDeviceAi.ts
  - utils/onDeviceEngine.ts
  - utils/painMention.ts
  - constants/localModels.ts
  - modules/on-device-ai/
tests:
  - services/__tests__/onDeviceAiSetup.test.ts
  - services/localModels/__tests__/modelStore.test.ts
  - services/localModels/__tests__/llamaRuntime.test.ts
  - components/settings/__tests__/OnDeviceAiSection.dom.test.tsx
  - components/localModels/__tests__/LocalModelCard.dom.test.tsx
  - utils/__tests__/painMention.test.ts
related: [ai-providers, ai-coach, voice-commands, smart-camera, settings]
runtime: []
---

# On-device AI

## Overview

On-device AI answers the coach and reads meal photos on the phone. Nothing is sent to a server, the coach works without a connection, and no key or account is needed. The trade-off is quality and speed: small models answer less well, cannot plan workouts or meals, and need a large download. It is one of the choices under AI providers (see [ai-providers](ai-providers.md)).

## Availability

- Platforms: Android and iOS only. The web build has no on-device model: `utils/onDeviceAi.web.ts` and `services/localModels/modelStore.web.ts` answer "unsupported" (`isOnDeviceAiAvailable` returns false, `getAppleAvailability` returns `unsupportedOs`), and `OnDeviceAiSection` is shown only when a local option exists.
- Two engines, chosen by `resolveOnDeviceEngine` (`utils/onDeviceEngine.ts`):
  - `apple`: Apple Intelligence (Apple's system model) on iOS only. Needs iOS 26 and an iPhone that supports Apple Intelligence (copy: iPhone 15 Pro or later). It is built in, with nothing to download. `utils/onDeviceAi.ios.ts` returns `unsupportedOs` on any other platform.
  - `gguf`: a downloaded model run through llama.rn (`services/localModels/llamaRuntime.ts`). Works on Android and iOS. The choice "Which AI runs on this phone" offers Apple or the model; `auto` picks Apple on iOS and the model elsewhere.
- Models (`constants/localModels.ts`):
  - Default photo model, "LFM2.5-VL 450M" (`LFM_VL_450M`, `DEFAULT_LOCAL_MODEL`): reads meal photos and answers text. Needs about 5 GB of RAM (`LOCAL_MODEL_MIN_RAM_BYTES`).
  - Larger text model, "LFM 1.2B" (`LFM_12B`, `LOCAL_TEXT_MODEL`): text only, for chat and voice; offered in AI settings only once the default model is ready and the phone has 7 GB of RAM (`LOCAL_TEXT_MODEL_MIN_RAM_BYTES`). Never offered during onboarding.
  - Smart routing model (`VOICE_ROUTER_MODEL`): a small model that works out what a voice command means; shown by `SmartRoutingSection` for every provider, needs 3 GB of RAM. Voice commands are described in [voice-commands](voice-commands.md).
- No downloaded model is used while the Iron or free tier is on: "Musclog Iron and the free tier take priority while they are on" (`onDeviceAi.settings.priorityNote`).
- Gate: the section (`OnDeviceAiSection`) renders nothing without a local option, so on a device that cannot run any engine it is absent.

## Sub-features

- `apple-toggle`: "Use Apple Intelligence" on iOS (`onDeviceAi.sectionTitle` is the heading in the AI section).
- `engine-choice`: "Which AI runs on this phone" with Apple or the model.
- `download`: download the default model with its size and the free space on the phone; progress shows "Downloading: received of total".
- `pause-resume`: "Pause", "Resume", "Cancel".
- `import-from-files`: "Import from files" copies model files you already have into place. Files are matched to the pinned model and checked (size, then SHA-256). The import page links the Hugging Face download page.
- `text-model`: optional 1.2B chat model, once downloaded, is used for chat, voice and text; photos still use the default model.
- `smart-routing`: "Recommended: Smart routing" (`SmartRoutingSection`).
- `smart-routing-add-on`: an "Also download Smart routing" checkbox, checked by default, wherever the on-device AI is set up: the onboarding "Choose how it runs" step (both engines), the model card in AI providers and the "Download the model" sheet. The shown download size includes it while checked. Not offered when Smart routing is already installed or downloading, or the phone cannot run it.
- `delete`: "Delete the model" or "Delete the chat model" or "Delete Smart routing", each with a confirm sheet. Your data is not affected.
- `update`: "Update the model" when a newer version is pinned.

## User navigation

- Settings (`/app/settings`) → AI providers → the on-device section (it appears inside AI providers, below the local server section).
- Onboarding: an "AI on your phone" step offers "Yes, run AI on this phone" or "No, show me other options", then "Choose how it runs" (Apple Intelligence or downloaded model) or "Set up later". See [onboarding](onboarding.md).
- Away from the setup: the coach's unconfigured sheet offers "Download" or "Open iOS Settings" when on-device AI is the chosen route.
- Leave: close the modal. A paused download keeps its partial file for "Resume".

- Import files: `ImportModelSheet`, opened from a model card, copies model files you already downloaded instead of downloading them. Each file is checked against the pinned SHA-256 before the model is installed.

## User journeys

1. Turn on Apple Intelligence (iOS 26, supported iPhone). Settings → AI providers → "Use Apple Intelligence" on. If iOS reports it off, the row says "Apple Intelligence is switched off. Turn it on in iOS Settings to use it." with "Open iOS Settings".
2. Download the default model (Android or iOS). Settings → AI providers → on-device section → "Download (size)". The card shows "Downloading: x of y". "Pause" keeps progress; "Resume" continues.
3. Space check. If the phone lacks room, the card says "Not enough space: this needs X and the phone has Y free." Nothing is downloaded.
4. Interrupted download. A dropped connection shows "The connection dropped. Try again when you are online." with "Try again". A checksum failure removes the files and says "The model files did not pass the check and were removed." A file that arrives with the wrong size is removed and fetched from the mirror; if the mirror sends the wrong size too, it says "The download was interrupted. Try again."
5. Import. "Import from files" → "Choose files" → pick the listed files. A wrong or duplicate file gets a specific message (for example "The same file was picked twice."). Nothing is copied before the sheet accepts the files.
6. Chat model. After the default model is ready and the phone is big enough, "Optional: a bigger model for chat" appears. Download it; chat and voice then use it.
7. Delete. "Delete the model" → confirm "On-device AI stops working until you download the model again."
8. Use the coach on the phone. With on-device AI selected, send a message. Plan intentions ("Create workout", "Meal plan") are refused: the reply says "This feature is not available with AI on your phone."
9. Pain mention. If a message mentions pain or injury and the phone has only the default model, the reply is a fixed safety message in the app's language, not a model answer (`utils/painMention.ts`).

## Programmatic interaction

- Route: `/app/settings`, then AI providers. No test ids are defined in the on-device section.
- Locate by visible text from `lang/locales/en-us/onDeviceAi.json` and `settings.json`: "Use Apple Intelligence", "Download", "Pause", "Resume", "Import from files", "Choose files", "Delete the model".
- Native-only: web cannot run these steps, so drive them on a device or emulator.
- Fakes: `tests/helpers/voiceFakes.ts` covers the voice path, not model downloads. Model files are never downloaded in tests; `modelStore.test.ts` and `llamaRuntime.test.ts` use mocks.

## Verification

- After a download completes, the state is "Ready. Works offline, with meal photos." (or "for text only" for a text model). The file is installed under the app's local-ai folder (`constants/localModels.ts`, `LOCAL_AI_DIRECTORY`); the installed record is what the app reads on restart.
- With on-device AI on and no network, the coach answers a simple question. The reply comes from the phone and the app sends no request to a server (confirm with the network off).
- Android release smoke test: install a native build on an ARM64 phone with the default photo-capable model ready. With the network off, cold-start the app, send a short coach message, then submit a meal photo for estimation. Both should return a result without switching to a cloud provider. A web run or text-only model cannot verify the photo path.
- A plan request on-device is refused with the not-available message.
- Delete: the state returns to "Download", and the coach falls back to its unconfigured sheet if no other provider is on.
- Without a real model: the download and install logic is covered by Jest mocks; the llama.rn runtime is replaced by mocks. Real model answers, latency, and whether a phone has enough memory can only be checked on a physical device.
- Apple Intelligence: `onDeviceAi.ios.ts` needs a real iOS 26 device with Apple Intelligence on; the simulator and Android cannot verify it.

## Implementation references

- Section and card: `components/settings/OnDeviceAiSection.tsx`, `components/settings/SmartRoutingSection.tsx`, `components/localModels/LocalModelCard.tsx`.
- Setup service: `services/onDeviceAiSetup.ts` (enable, disable, engine choice; never rejects).
- Model store and files: `services/localModels/modelStore.ts` (two instances: photo model and text model; the router store), `modelDownload.ts`, `modelInstall.ts`, `modelDiskScan.ts`, `modelFolders.ts`; `utils/localModels/` for the device gate and file matching.
- Runtime: `services/localModels/llamaRuntime.ts` (one context at a time; a photo request goes to the default model). Android uses CPU inference. `plugins/withLlamaRn.js` disables the optional OpenCL and Hexagon backend and trims its native binaries, so the generated manifest does not need the vendor OpenCL or DSP library declarations.
- Engines: `utils/onDeviceEngine.ts`, `utils/onDeviceAi.ios.ts` (Apple), `utils/onDeviceAi.ts` and `utils/onDeviceAi.web.ts` (unsupported stubs).
- Pain safeguard: `utils/painMention.ts`.
- Manifests and RAM gates: `constants/localModels.ts`.
- Native module: `modules/on-device-ai/` (Expo module; on iOS it reports Apple Intelligence availability and locale support, and provides the app storage folder, file hashing and the no-backup flag for downloaded models).

## Gotchas

- Intended: the web build never has an on-device model; do not look for one there.
- Intended: the on-device coach gets a shorter context (`ON_DEVICE_CONTEXT_CHARS`), no foundation-food list, and no cloud-only intentions.
- Intended: the text model never replaces the photo model: photos always use the default model.
- Intended: the setting "Send Foundation Foods to AI" is not used on-device to save memory.
- Observed: the label "Apple Intelligence" appears in AI providers on iOS even when the device cannot run it; the row then says why (`toggleSubtitleNotReady`). Confirm on a non-supported iPhone before relying on the wording.
- Observed: the on-device section includes the copy "Your data stays on device and is never sent to external servers." Downloading a model does contact the model mirror (`https://models.musclog.app`, `constants/localModels.ts`); the privacy copy refers to your data, not to the download itself.
- Bug: none confirmed from source in this pass.

## Verification status

- Source: read for the engines, model manifests, the section, the store and the pain safeguard.
- Tests: setup, store, runtime and section tests exist (mocked); none runs a real model.
- Runtime: not exercised.
