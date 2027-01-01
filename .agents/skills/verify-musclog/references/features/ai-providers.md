---
id: ai-providers
title: AI providers and AI behavior
summary: Choose which AI answers your requests (Musclog Iron, free tier, your own Gemini, OpenAI or Claude key, a local server, or the phone) and tune how it thinks.
area: ai
platforms: [android, ios, web]
status: shipped
keywords: [api key, gemini, openai, claude, provider, thinking, tokenmaxxing, photo quality, ocr, consent, free tier]
gates: [isAiConfigured]
settings: [enable_google_gemini, enable_openai, enable_claude, enable_local_llm, local_llm_base_url, use_musclog_free_tier, use_hosted_ai, ai_provider_order, ai_fallback, use_thinking_mode, ai_image_quality, ai_meal_camera_flow, ai_prompt_language, use_ocr_before_ai, send_foundation_foods_to_llm, max_ai_memories, daily_nutrition_insights, ai_consent_records, claude_api_key, google_gemini_api_key, openai_api_key, local_llm_api_key, local_llm_headers, claude_model, google_gemini_model, openai_model, local_llm_model, dump_llm_requests, auto_update_ai_models]
routes:
  - /app/settings
sources:
  - components/modals/AiCustomPromptsModal.tsx
  - components/modals/AiCustomPromptEditModal.tsx
  - components/modals/AISettingsModal.tsx
  - components/modals/AIBehaviorSettingsModal.tsx
  - components/settings/PromptLanguageConfirmModal.tsx
  - components/modals/AiProviderConsentModal.tsx
  - components/settings/AiProviderOrderSection.tsx
  - components/settings/CustomHeadersInput.tsx
  - components/settings/LocalLlmSettingsSection.tsx
  - components/settings/OwnKeyProviderSection.tsx
  - components/settings/ProviderCard.tsx
  - utils/customHeaders.ts
  - components/ai/ThinkingLevelPicker.tsx
  - components/ai/AiContextAndOcrControls.tsx
  - hooks/useAiConsentGate.ts
  - services/AiService.ts
  - services/GatewayService.ts
  - utils/aiProviderOrder.ts
  - utils/aiConsent.ts
  - utils/aiThinkingLevel.ts
  - constants/promptLanguages.ts
  - utils/promptLanguage.ts
  - utils/promptText.ts
  - utils/aiImage.ts
  - utils/aiImagePlan.ts
  - utils/claude.ts
  - utils/coachAI.ts
  - utils/coachNutritionTypes.ts
  - utils/aiFailover.ts
  - services/aiModelList.ts
  - utils/aiModelList.ts
  - public/data/ai-models/
tests:
  - utils/__tests__/aiConsent.test.ts
  - utils/__tests__/customHeaders.test.ts
  - components/settings/__tests__/CustomHeadersInput.dom.test.tsx
  - services/__tests__/AiService.test.ts
  - services/__tests__/AiService.hosted.test.ts
  - utils/__tests__/aiFailover.test.ts
  - utils/__tests__/aiModelList.test.ts
  - services/__tests__/aiModelList.test.ts
  - utils/__tests__/aiModelListResource.test.ts
  - constants/__tests__/promptLanguages.test.ts
  - utils/__tests__/promptText.test.ts
testIds: [ai-key-test-result, thinking-level-row]
related: [ai-coach, on-device-ai, premium, onboarding, settings, food-logging]
runtime: []
---

# AI providers and AI behavior

## Overview

Two screens decide how every AI feature in Musclog answers: AI providers (which service answers, and with which key) and AI behavior (how hard it thinks, how much memory and history it gets, how photos are sent, and the coach's personality and custom prompts). Nothing leaves the phone until you have switched a provider on and agreed to send data to it.

## Availability

- Platforms: the two modals open on Android, iOS and web from Settings. Which providers can be used depends on the platform: the on-device model is native only (see [on-device-ai](on-device-ai.md)); the free tier is switched off on production web (`utils/musclogGatewayAvailability.ts`).
- Musclog Iron (the paid plan) is shown as a card that opens `PremiumModal` (see [premium](premium.md)). It is not a provider you configure here. The smaller Musclog Cloud plan has no hosted AI, so it never makes Iron a provider.
- Age: the free tier and Musclog Iron are for adults (18+). The consent gate refuses them to anyone under 18 (`useAiConsentGate`, `utils/ageGate.ts`), and they are hidden in the premium modal for such people.
- Keys are stored encrypted and never shown back in the UI after saving. Do not record key values in notes or tests.
- No provider configured makes `isAiConfigured` false; then AI buttons are hidden and the coach shows its setup sheet.

## Sub-features

- `musclog-free-tier`: Musclog's free tier (Google AI Studio model through the gateway). Its own switch, with consent.
- `own-keys`: Google Gemini, OpenAI and Claude. Each has a key field, "Test key", a model picker and an enable switch.
- `local-server`: a local OpenAI-compatible server (base URL, model, optional key, optional custom headers).
- `on-device`: AI on this phone (Apple Intelligence or a downloaded model). Its section lives in AI providers and is described in [on-device-ai](on-device-ai.md).
- `provider-order`: "Who answers first" list with move up/down and "Back to the default order"; `ai-fallback` ("Try the next one if it fails") lets the next provider answer a failed request.
- `insights`: daily nutrition insights (`daily_nutrition_insights`, off by default) and workout insights.
- `thinking-level`: Off, Medium, High, Tokenmaxxing, shown in AI behavior with a description for each. High and Tokenmaxxing ask for confirmation when Musclog Iron is used.
- `photo-quality`: Low, Medium (default), High, Max for photos sent to the AI (`ai_image_quality`).
- `ai-meal-camera`: Detailed (up to 5 photos, review before estimating) or Quick (estimate right after the shot) (`ai_meal_camera_flow`), chosen in Settings → Food and nutrition → "Camera and labels".
- `ocr-before-ai`: "Use OCR before sending to AI" (`use_ocr_before_ai`): reads text locally and sends text instead of the image.
- `foundation-foods`: "Send Foundation Foods to AI" (`send_foundation_foods_to_llm`).
- `memory-and-history`: "Max AI memories", and how many days of food logs and workouts a cloud AI may receive.
- `prompt-language`: "Prompt language", one of ten languages, English by default (`ai_prompt_language`), a row that opens a language menu: the language of the instructions Musclog sends to the AI and hands to ChatGPT or Claude. Separate from the app language, which still decides the language answers are asked for in. Leaving English asks first ("Change the prompt language?"), and asks a second time when on-device AI is the active provider.
- `custom-prompts`: "Custom system prompts" (`ai_custom_prompts`, general, nutrition or exercise context, active toggle).
- `coach-personality`: the persona picker (see [ai-coach](ai-coach.md)).
- `model-list-updates`: "Update the AI model list automatically" (`auto_update_ai_models`, on by default) in AI providers. While a Gemini, OpenAI or Claude key is saved, the app downloads the published model list (`https://musclog.app/data/ai-models/v1.json`) about once a day (retry after an hour on failure), at start, on return to the foreground, when AI providers opens and after a key is saved. A downloaded list is used only while its revision is higher than the one shipped in the app. Turning the setting off stops the requests; a list already downloaded stays in use until an app update ships a newer one. The shipped lists stay in `constants/ai.ts`; the published file holds only model names and defaults.

## User navigation

- Settings (`/app/settings`) → AI providers (title "AI providers", subtitle "Which AI answers: Musclog, your own keys or your phone"). The "Update the AI model list automatically" switch is in this screen.
- Settings → AI behavior (title "AI behavior", subtitle "Thinking, memory, photos, personality and prompts"). It opens from a row inside AI providers as well.
- Onboarding has its own AI steps (`app/app/onboarding/ai-*.tsx`, for example the Musclog AI step); those set the same settings. This document covers only the settings screens.
- Leave: the close control of each full-screen modal.

- Keys and models: each provider row lets you enter its key (stored encrypted on the device) and pick its model. `local_llm_api_key` is the optional key for a local server. `local_llm_headers` holds its custom headers (`utils/customHeaders.ts`). Like the other providers' keys, both are stored encrypted and left out of backups, so they are entered again after a restore. A custom `Authorization` header replaces the one built from the key. Custom prompts are listed by `AiCustomPromptsModal` from AI behavior and edited in `AiCustomPromptEditModal`.

## User journeys

1. Use your own Gemini key. Settings → AI providers → Google Gemini integration → paste "Google Gemini API key" → Test key. A result line (`ai-key-test-result`) reports the outcome. The "Enable Google Gemini" switch starts on (so do the OpenAI and Claude ones), so saving a key is what activates a provider. Saving a key, or turning a provider's switch on again after it was off, asks for consent first: the sheet "Send data to Google Gemini?" appears and "Agree and use it" saves the consent.
2. Turn on the free tier. Musclog free tier card → "Use Musclog free tier LLM" → the sheet "Share data with Google?" → "Agree and enable". The note "Free tier is active. Your own API keys are not used." appears.
3. Local server. "Enable local LLM" → set "Local LLM base URL" and "Local LLM model", add any "Custom headers" and press "Save" (a name with spaces or one the app sets itself, such as `Host`, shows an error and nothing is saved); the consent sheet describes the server address you set.
4. Change order. Under "Who answers first", use "Move ... up" or "Move ... down". "Back to the default order" restores it.
5. Fallback. Turn on "Try the next one if it fails". When the first provider fails, a notice says which provider answered instead.
6. Thinking level. AI behavior → "Thinking level" → pick Off, Medium, High or Tokenmaxxing. High or Tokenmaxxing with Musclog Iron asks "Use High thinking?" or "Use Tokenmaxxing?" first; Tokenmaxxing may ask you to confirm it is you.
7. Photo quality. AI behavior → Image processing → Photo quality → Low, Medium, High or Max. Changing it changes only what is sent.
8. Meal camera flow. Settings → Food and nutrition → "Camera and labels" → "AI meal camera" → Detailed or Quick.
9. Prompt language. AI behavior → "Prompt language" → opens a menu of ten languages → pick one (for example Русский) → "Change language" (with on-device AI, then "Change anyway"); "Keep English" leaves it unchanged. The row shows it, it survives a reload, and the app's own language does not change.
10. Custom prompt. AI behavior → "Manage custom prompts" → "Add prompt" → name, context, content, Active → save. "Delete prompt" asks "Are you sure you want to delete this prompt?". Closing the editor after a change asks "Discard your changes?".
11. Error paths. A wrong key shows a failed test result; a network failure in "Test key" is reported as a connection problem, not a rejected key.

## Programmatic interaction

- Route: `/app/settings`, then the AI providers row. The two modals are not separate routes.
- Stable ids in source: `ai-key-test-result` (AI providers key test result), `thinking-level-row` (the thinking level row). Per-level ids are built as `thinking-level-${level}` (template, not a fixed string): match them by visible text from `lang/locales/en-us/settings.json` ("Off", "Medium", "High", "Tokenmaxxing").
- Locate other controls by visible label: "Test key", "Save", "Enable Google Gemini", "Use Musclog free tier LLM", "Agree and use it", "Agree and enable", "Thinking level", "Photo quality".
- No key values may be typed into automation logs. Use a fake key with the test fixtures.

## Verification

- A saved key is stored encrypted through the settings service (keys `google_gemini_api_key`, `openai_api_key`, `claude_api_key`); verify that the field shows masked text after reload, never the value.
- A consent is recorded in the `ai_consent_records` setting (versioned, with a time) before the feature turns on. Turning a switch off does not ask for consent.
- Changing thinking level, photo quality, the meal camera flow or the prompt language changes the stored setting (`use_thinking_mode`, `ai_image_quality`, `ai_meal_camera_flow`, `ai_prompt_language`) and takes effect on the next request.
- Without a real provider: use Jest mocks (`services/__tests__/AiService.test.ts`, `AiService.hosted.test.ts`) that replace the SDK clients; the voice fakes in `tests/helpers/voiceFakes.ts` answer OpenAI calls by reply schema name with a made-up key. Never use a real key to test.
- Cannot be verified without a real model: the quality of answers, real rate limits, real key validity, and how long a high thinking level takes.
- Consent and age rules: `utils/__tests__/aiConsent.test.ts`; model lists: `utils/__tests__/aiModelList.test.ts`.

## Implementation references

- Screens: `components/modals/AISettingsModal.tsx` (providers), `components/settings/OwnKeyProviderSection.tsx` (Gemini, OpenAI and Claude key cards), `components/settings/LocalLlmSettingsSection.tsx` (local server card), `components/settings/ProviderCard.tsx` (the card chrome both share), `components/modals/AIBehaviorSettingsModal.tsx` (behavior), `components/modals/AiProviderConsentModal.tsx` (consent sheet), `components/settings/AiProviderOrderSection.tsx`, `components/ai/ThinkingLevelPicker.tsx`, `components/ai/AiContextAndOcrControls.tsx`.
- Consent: `hooks/useAiConsentGate.ts`, `utils/aiConsent.ts`.
- Routing and requests: `services/AiService.ts` (`getAiConfig`, provider order), `services/GatewayService.ts` (free tier), `utils/aiProviderOrder.ts`, `utils/coachAI.ts` (every request funnel), `utils/claude.ts`.
- Models and thinking: `utils/aiModelList.ts` (`resolveAiModel` and supported model lists), `services/aiModelList.ts` (`useAiModelList`, download/refresh), `utils/aiThinkingLevel.ts`.
- Prompt language: `constants/promptLanguages.ts`, `utils/promptLanguage.ts` (the language in use), `utils/promptText.ts` (the texts, `data/<language>/prompts.json`).
- Photos: `utils/aiImage.ts`, `utils/aiImagePlan.ts`.
- Settings keys: `constants/settings.ts` (`*_SETTING_TYPE`).

## Gotchas

- Intended: the free tier and Musclog Iron are for 18+; the app refuses on the switch and hides the paid card otherwise.
- Intended: the free tier sends data to Google, which may keep and review it; the consent says so. Do not describe it as private.
- Intended: "Send Foundation Foods to AI" is not offered for on-device AI (the setting note says it is disabled there to save memory).
- Intended: a stored model that is not in the shipped or downloaded list resolves to the provider's default at use time and is not written back, so the choice returns if a list containing it loads later.
- Intended: the schema and exercise files Musclog publishes for ChatGPT and Claude stay English whatever the prompt language is.
- Intended: the photo quality choice applies to every provider; it is not a per-provider setting.
- Intended: the first provider switched on in the order list answers. The default order is Musclog Iron, free tier, AI on this phone, local server, Gemini, OpenAI, Claude (AGENTS.md, `AI_PROVIDER_KINDS`). Musclog Iron and the free tier take priority while on (`onDeviceAi.json` priority note).
- Bug: none confirmed from source in this pass.

- Observed: `dump_llm_requests` has no screen. The development seed turns it on (`database/seeders/dev.ts`), and while it is on `DebugDumpService` writes each LLM request to the `debug_dump` table.

## Verification status

- Source: read for both modals, consent, provider order, thinking levels and photo settings.
- Tests: consent, model list and service tests exist; no automated test opens these screens.
- Runtime: not exercised.
