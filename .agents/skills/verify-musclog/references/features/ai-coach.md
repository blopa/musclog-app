---
id: ai-coach
title: AI coach chat
summary: Chat with the coach, which answers questions, tracks meals, checks nutrition and analyzes progress through whichever AI provider you set up.
area: ai
platforms: [android, ios, web]
status: shipped
keywords: [coach, chat, loggy, assistant, ask, persona, track meal, memories]
gates: [isAiConfigured]
settings: [coach_persona, coach_custom_persona, max_ai_memories, use_thinking_mode, nutrition_log_history_days, workout_history_days]
tables: [chat_messages, ai_custom_prompts]
sources:
  - components/modals/CoachQuickSettingsModal.tsx
  - components/modals/CustomCoachPersonaModal.tsx
  - components/modals/CoachModal.tsx
  - components/coach/coachIntentions.ts
  - components/coach/CoachPersonaPicker.tsx
  - components/coach/CoachContextSheet.tsx
  - components/CoachContext.tsx
  - components/modals/AINotConfiguredModal.tsx
  - components/ai/AiOutputNotice.tsx
  - constants/chat.ts
  - constants/coachPersonas.ts
  - hooks/useChatMessages.ts
  - hooks/useConversationTransition.ts
  - services/coachReplyStream.ts
  - services/coachReplyStore.ts
  - services/coachPersona.ts
  - database/services/ChatService.ts
  - hooks/chatIntentionRunners.ts
  - components/chat/ChatPlanStatus.tsx
  - components/modals/MealPlanReviewModal.tsx
  - components/modals/WorkoutPlanReviewModal.tsx
  - utils/coachMealItems.ts
  - components/coach/PeriodReviewButton.tsx
  - hooks/useCoachFeedback.ts
  - services/coachFeedback.ts
  - services/periodPromptData.ts
  - services/coachReviewPrompts.ts
  - components/coach/CoachComposer.tsx
  - context/CoachSheetContext.ts
tests:
  - services/__tests__/coachReplyStream.test.ts
  - hooks/__tests__/useChatMessages.test.ts
  - components/coach/__tests__/coachStatusBadge.test.ts
  - components/coach/__tests__/CoachContextSheet.dom.test.tsx
related: [ai-providers, on-device-ai, notes, food-logging, workout-session, voice-commands]
runtime: []
---

# AI coach chat

## Overview

The coach is a chat with an AI that knows your recent meals, workouts, weigh-ins and goals. A person uses it to ask fitness and nutrition questions, to have a meal described in words or a photo turned into a logged entry, to ask for a workout or meal plan, and to get a check on progress. The coach is not a separate account: it uses the AI provider you configured in AI providers (see [ai-providers](ai-providers.md)).

## Availability

- Platforms: Android, iOS and web. The same modal is used everywhere (`CoachModal.tsx`).
- Gate: the chat needs an AI provider. The bottom-bar "Coach" entry (route `null`, it opens a modal) is always shown. With no provider configured it opens `AINotConfiguredModal` with an "Open AI settings" action instead of the chat; that action opens the AI providers screen (`aiSettingsHref()` in `constants/aiSettingsRoute.ts`). The copy names OpenAI, Google Gemini or Claude as the providers, plus the free tier and on-device options. Source: `components/navigation/navDestinations.ts`, `components/modals/AINotConfiguredModal.tsx`.
- Inside menus and sheets, AI buttons are hidden unless `isAiConfigured` is true (AGENTS rule). The coach entry point is the one deliberate exception.
- On-device AI always answers as Loggy and cannot run plan generation (see [on-device-ai](on-device-ai.md)).
- Settings that change behaviour: coach persona (`coach_persona`), custom persona (`coach_custom_persona`), memories count (`max_ai_memories`), thinking level (`use_thinking_mode`).

## Sub-features

- `chat`: free conversation in one of three contexts (General, Fitness, Nutrition), switched with the context control at the top of the chat (each shows its unread count). Each context has its own history. Switching context shows an empty chat for a moment, then the messages ease in.
- `context-sheet`: "What the coach saw for this reply" under a reply opens `CoachContextSheet` ("What the coach saw"), an information sheet listing the data given to the model for that reply; it is not the context picker.
- `failed-send`: a reply that fails while the chat is open removes the sent message, puts its text back in the composer and shows an error banner; a reply interrupted by the app being killed is recovered at the next start.
- `intention-chips`: five armable intentions, each a chip that parks a prompt and runs on the next send: Create workout (`GENERATE_MY_WORKOUTS`), Meal plan (`GENERATE_MEAL_PLAN`), Analyze progress (`ANALYZE_PROGRESS`), Track meal (`TRACK_MEAL`), Nutrition check (`NUTRITION_CHECK`). Registry: `components/coach/coachIntentions.ts`.
- `persona`: Loggy (default), Dracula, Cthulhu, Sherlock Holmes or a custom coach with its own name, voice and avatar.
- `message-actions`: a screen reader gets a "More options" action on each chat message, the same as the long press (`components/coach/CoachMessageBubble.tsx`).
- `free-tier-notice`: a notice while the free tier (`gateway`) is the provider.
- `message-actions`: copy, share, delete, and "Report a problem" (sends one reply to Musclog after confirmation; if the report cannot be sent, the app opens the mail composer with the reply and the subject "Problem with a Musclog AI reply").
- `older-messages`: a chat opens on its latest messages and loads earlier ones as you scroll up, with a spinner at the top while it reads.
- `chat-history-admin`: Chat options menu → Clear chat history, Share chat history, Quick settings.
- `ai-output-notice`: the chat shows an AI output notice; tapping it opens a sheet saying AI can be wrong.
- `feedback-requests`: "Get AI feedback" buttons (a past workout, the progress screen, a Weekly Review week) and "Get day insights" or "Get meal insights" (food diary) first post your question in this chat (for example "What do you think of this workout from Dec 26, 2026: Push day?", with any note you typed under it), then send the data to the coach and write its reply below. A failed request takes the question away again. A period question names the whole period you chose, even when the coach can only read the end of it (90 days, 7 on the device) and says so in its answer. Shown only when AI is set up. While the question is being posted the button shows a spinner (a past workout shows it in place of its menu button). Each opens the chat over its screen, or closes back to the chat when the workout was opened from it. See [workout-history](workout-history.md), [food-diary](food-diary.md), [progress-analytics](progress-analytics.md) and [weekly-review](weekly-review.md). The food figures sent with them are each record's own calendar day, with carbs as net carbs and a day marked fasted named as an intentional fast.

## User navigation

- Bottom bar: Coach (its label in the account menu is "Coach"; the bottom-bar label is "Chat"). Opens the chat modal.
- Account menu (user menu sheet) → "Coach".
- Other screens that open the coach: Notes → note menu "Track this" (opens with the note text in the composer and the track-meal intention armed); the Comeback tips "track meal" action; the nutrition screen (`app/app/(tabs)/nutrition/food.tsx`, nutrition check and day or meal insights); the workout summary (workout feedback).
- Chat options (the menu in the chat header) → "Quick settings", "Clear chat history", "Share chat history".
- A reply that fails for lack of credits offers "Go to settings", which opens AI providers over the chat, so closing it returns to the conversation.
- Leave: the modal close control. Closing does not stop a reply that is still being written; it is saved when finished.

- Coach quick settings: `CoachQuickSettingsModal`, opened from the coach, sets how many days of nutrition and workout history the coach sees (`nutrition_log_history_days`, `workout_history_days`). `CustomCoachPersonaModal` writes a custom persona's name and voice.

## User journeys

1. Ask a question. Open Coach (bottom bar or account menu). Type in the field "Type a message..." and send. The reply appears and the message is saved in the chat.
2. Track a meal. Tap the "Track meal" chip (it arms; a banner shows the armed intention), describe the food or attach a photo, send. The coach reuses the saved meals and foods it recognises, estimates the rest and offers to log it; nothing is logged until you confirm the review (see [food-logging](food-logging.md)).
3. Create a workout or meal plan. Tap "Create workout" or "Meal plan", send the request. The reply is a suggestion with a "Review plan" button, and nothing is saved yet. The workout review lists each workout with its exercises (tap one to change its sets or reps, swap it or remove it; "Add exercise" appends one to a workout; "Add workout" asks for a workout name and first exercise). An empty plan prompts "Add workout" and cannot be saved until a workout contains an exercise. Newly added weekly workouts start unscheduled and can be scheduled in the plan editor. The meal review lets you tap a meal to open its foods and a food to change it. "Save plan" saves it, after which the message says "Saved in My workouts" or "Saved in My meals". Closing keeps the suggestion in the chat; closing after changing a food asks "Discard your changes?". Plan generation needs a cloud AI: on-device AI shows a "This feature is not available with AI on your phone" message instead.
4. Change persona. Chat options → Quick settings, or AI behavior → coach personality (`CoachPersonaPicker`). Choosing a persona changes wording only.
5. Custom coach. In the persona picker, "Edit custom coach" (`coach-persona-edit-custom`) opens the name, voice and avatar form. Unsafe text is refused.
6. No provider. Open Coach with nothing configured: the "AI isn't set up yet" sheet ("Add an API key before you can chat with the coach.") appears with "Open AI settings".
7. Clear history. Chat options → Clear chat history → confirm "Clear chat history?". Any active reply stream for that context is cancelled and messages in this conversation context are deleted.
8. Report a reply. Long-press or open the message actions → Report a problem → edit the text → Send report. A "Report sent. Thank you." note confirms it.
9. Empty chat. A new conversation shows "No messages yet" with "Start a conversation with Loggy".

## Programmatic interaction

- Route: none. The coach is a modal (`CoachModal`), opened by `useCoach().openCoach(...)`. Never pass `openCoach` straight to an `onPress`; wrap it.
- Stable ids: `coach-persona-${id}` on persona options (`components/coach/CoachPersonaPicker.tsx`), `coach-persona-edit-custom` on the custom persona button. The chat itself has no `testID`; locate by visible text from `lang/locales/en-us/coach.json` ("Type a message...", "Track meal", "Create workout", "Chat options").
- Fixtures: `app/app/test/modals.tsx` opens the coach through the modals fixture; the voice fakes in `tests/helpers/voiceFakes.ts` answer OpenAI calls by reply schema name with a made-up key (see [ai-providers](ai-providers.md) for how to test without a real provider).

## Verification

- With no provider, Coach shows "AI isn't set up yet"; after a provider is set (use a fake or Jest mock, never a real key), the chat composer appears.
- A sent message appears as a user bubble; the reply streams in and is saved as a coach message in `chat_messages` (table columns `sender`, `message`, `message_type`, `context`, `payload_json`, `created_at`).
- Track meal: the database changes only after the person confirms the review (new `nutrition_logs` rows with a shared `group_id` when a meal is grouped). Before confirmation, no `nutrition_logs` row is written.
- Workout or meal plan: before "Save plan" the coach message's `payload_json` holds a `draft` and empty `templateIds`/`mealIds`, and no `workout_plans`, `workout_templates`, `meals` or `foods` row is written. After it, the ids are filled in and `draft` is gone.
- Clear history: `chat_messages` rows in that context get `deleted_at` set (soft delete).
- Reload: the conversation is still listed after restart.
- Platform difference: the same modal everywhere; on-device AI differs only in what it refuses (plan generation) and its persona (always Loggy).
- Automated coverage: `coachReplyStream.test.ts` (streaming and saving outside the modal), `useChatMessages.test.ts` (send, intention arming, saving a suggested plan), `chatIntentionRunners.test.ts` (a plan is only a draft), `MealPlanReviewModal.dom.test.tsx` and `WorkoutPlanReviewModal.dom.test.tsx` (the reviews), `CoachContextSheet.dom.test.tsx` (the "What the coach saw" sheet). No automated test drives the modal end to end.

## Implementation references

- Modal and chat UI: `components/modals/CoachModal.tsx`, `components/coach/CoachPersonaPicker.tsx`, `components/coach/CoachContextSheet.tsx`.
- Intentions (one `Record` per intention, with prompt key and chip label): `components/coach/coachIntentions.ts`, `constants/chat.ts`. `intentionNeedsCloudAi` blocks plan intentions on on-device AI.
- Reply stream (survives closing the modal): `services/coachReplyStream.ts`; light store for watchers: `services/coachReplyStore.ts`; hook that watches it: `hooks/useChatMessages.ts`.
- Personas: `constants/coachPersonas.ts` (presets and custom resolution), `services/coachPersona.ts`.
- Persistence: `database/services/ChatService.ts` over `chat_messages` and `ai_custom_prompts`.
- Plan suggestions: `hooks/chatIntentionRunners.ts` prepares, `components/modals/{WorkoutPlanReviewModal,MealPlanReviewModal}.tsx` review, `saveSuggestedWorkoutPlan`/`saveSuggestedMealPlan` in `hooks/useChatMessages.ts` save.
- Unconfigured state: `components/modals/AINotConfiguredModal.tsx`.

## Gotchas

- Intended: in intuitive eating mode the meal analysis reply states no calorie total, and cloud and on-device chat and the insight prompts ask the model not to state calorie or macro figures unless asked. What the model then writes is not guaranteed.
- Intended: closing the custom coach persona editor after a change asks "Discard your changes?".
- Intended: the coach can be wrong, so every AI reply surface shows `AiOutputNotice` and the disclaimer sheet.
- Intended: an armed intention is removed when the chat is sent; plan intentions are refused on on-device AI.
- Intended: a plan message from an older version has no `draft`, because that version saved the plan at once; it shows as saved.
- Intended: the coach uses the persona only for wording. Advice and rules do not change with persona.
- Observed: the bottom-bar label is "Chat" while the account-menu label is "Coach" (copy from `home.json` and `userMenu.json`). Both open the same modal.
- Observed: a reply that is still being written keeps running after the modal closes and is saved when done (`coachReplyStream.ts`), so reopening the chat can show a finished reply that was not on screen.
- Observed: the Chat header's status shows "Online" with a cloud provider and "On-Device AI" with on-device AI (`coach.status`, `coach.statusOnDevice`).
- Observed: while a context's messages load, the message area is empty, then fades and slides in over 220 ms (`hooks/useConversationTransition.ts`). The previous context's messages are never shown under the new header.

## Verification status

- Source: read for the modal, intentions registry, persona resolution, reply stream and chat persistence.
- Tests: reply stream and chat hook unit tests exist; no test drives the chat screen.
- Runtime: web, 2026-12-23, plan review only: in a fresh verify-musclog web export on the demo profile, the Coach workout plan review fixture was opened, all five exercises were removed, the empty UI was checked and "Save plan" was confirmed disabled. A named workout was added with Barbell Bench Press - Medium Grip, then Seated Cable Rows was added with "Add exercise"; "Save plan" became enabled. Screens were captured at 390×844 and 360×640. The chat itself and native platforms were not exercised.
