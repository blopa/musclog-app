# Tool calling

Reference for every place the app lets a model pick an action, what each action does and what the code does with the answer. Checked against the code on 2026-12-17. Voice rules and the gesture details live in `docs/VOICE_INPUT.md`; the user-facing voice table lives in `.agents/skills/verify-musclog/references/features/voice-commands.md`.

## What counts as a tool call here

A tool call is a model naming one action from a list the app defines, and the app then carrying that action out or preparing it for the person.

Structured replies are not tool calls. When the app asks for JSON and reads its fields as data (a coach reply, a meal estimate, a generated plan, an onboarding turn), the model is filling a form, not choosing an action. They are listed below only where they write something.

## At a glance

| Surface                       | Who picks the action                                   | Actions the model can pick                | Writes without a tap?                                                                                                        |
| ----------------------------- | ------------------------------------------------------ | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Voice command (centre button) | The model, or the voice router on the downloaded model | 12 action tools (below)                   | No. Every action opens a screen or a sheet and saves only on the final tap.                                                  |
| Workout session voice         | A local classifier first, the model only as a fallback | 5 in-session commands, plus 8 voice tools | Partly. `rest_timer` runs at once; the others confirm first (below).                                                         |
| AI Coach chat                 | Nobody. The coach has no tools.                        | None                                      | Yes: a reply's memory and summary are saved, and generated workout and meal plans are created. Tracked meals wait for a tap. |

## Voice commands

Hold the centre button, speak, and the app turns the transcript into one command. The code lives in `services/voiceCommand.ts` (`interpretVoiceCommand`) and `utils/voiceCommand/`. The registry is `VOICE_TOOLS` in `utils/voiceCommand/tools.ts`.

### The 12 action tools

| Tool              | Effect   | What happens after the pick                                                   |
| ----------------- | -------- | ----------------------------------------------------------------------------- |
| `copy_meal`       | prefill  | Opens the copy review for food already logged on an earlier day               |
| `search_food`     | prefill  | Opens food search with the food name filled in                                |
| `log_meal`        | prefill  | Estimates a meal, reusing saved meals and foods, then the meal review         |
| `log_weight`      | confirm  | Opens a sheet to confirm a weigh-in (past days only)                          |
| `log_body_fat`    | confirm  | Opens a sheet to confirm a body-fat percentage (past days only)               |
| `log_measurement` | confirm  | Opens a sheet with each body measurement read from the words (past days only) |
| `log_cardio`      | confirm  | Opens the walk or run form with distance and duration read (past days only)   |
| `add_note`        | prefill  | Opens the new-note form with the words filled in                              |
| `go_to`           | navigate | Opens the screen the model names (`checkin` means the Weekly Review)          |
| `ask_coach`       | prefill  | Opens the coach with the words in the composer; nothing is sent               |
| `start_workout`   | confirm  | Asks which workout, then opens its session                                    |
| `open_camera`     | navigate | Opens the smart camera; only offered when the device has a camera             |

Effects, from `VoiceToolEffect`: `prefill` fills a form, `confirm` opens a sheet that saves on a tap, `navigate` opens a screen. No effect writes anything by itself.

Two results are not tools. `none` and `cant_determine_tool` mean the model chose nothing usable; the app then opens a picker so the person can choose a tool.

### Two request shapes

Which shape is used depends on the provider's policy (`utils/providerPolicy.ts`):

- **Native tool call**, only for the downloaded GGUF model (`nativeToolCalls`). The model gets llama.rn's `tools` list with `tool_choice: 'auto'` and answers in its own trained format. Its tools and example turns come from `utils/voiceCommand/nativeTools.ts`. A reply with no call is plain text and means `none`. The request goes through `requestNativeToolCall` (`utils/coachAI.ts`), which throws for any other provider.
- **Structured reply** for every other provider (OpenAI, Gemini, Claude, Musclog Iron, a custom local server, Apple's on-device model). The schema is `voice_command`: a `tool` enum plus the slots of the offered tools, from `buildVoiceCommandSchema` (`utils/voiceCommand/schema.ts`). Gemini and Claude receive it as a schema, not as a function list.

### Which tools are offered

- The person's picks come from `SETTINGS.voiceCommandTools` (AI behaviour → Voice tools). Unset means `DEFAULT_VOICE_TOOL_SELECTION`.
- `needsCamera` tools drop out on a device without a camera.
- A provider limit applies (`maxVoiceTools`): 3 for the 450M on-device model, 5 for the 1.2B model, Apple's on-device model and a custom local server. Cloud providers have no limit. The first picks that are available are kept, in registry order.

### The voice router

On the downloaded model, when the voice router is installed (`routesVoiceWithRouter`), `services/voiceRouter.ts` embeds the sentence and a linear head chooses the tool before the model is asked. The model then answers only for that tool's slots. A router that cannot answer falls back to the model. A tool the person picks by hand never goes through the router.

### Checks after the model answers

The code, not the model, decides whether a command is acted on:

- A slot whose value is outside its choices drops the whole command.
- A `search_food` whose food the person never said becomes `cant_determine_tool`.
- A weigh-in, body-fat figure and body measurement are read from the transcript (`utils/voiceCommand/spokenWeight.ts`, `spokenMeasurement.ts`, `spokenBodyFat.ts`), never from the model's numbers.
- A `pastOnly` tool refuses `tomorrow` unless the person picked the tool, in which case the day becomes today.
- A tool the person picked always ends in that tool's action, even with unusable slots (a food that was not said opens an empty search).

Every rejection opens the picker (`VoiceCommandModal`).

### Where the code lives

- `utils/voiceCommand/tools.ts` (registry, effects, examples, resolvers), `types.ts` (`VOICE_ACTION_TOOLS`), `schema.ts`, `parse.ts`, `prompt.ts`, `nativeTools.ts`, `toolSelection.ts`, `router.ts`, `resolve.ts`, `grounding.ts`.
- `services/voiceCommand.ts`, `services/voiceRouter.ts`.
- `context/VoiceCommandContext.tsx` (submit, perform, confirm states), `components/modals/VoiceCommandModal.tsx`.
- `utils/voiceCommand/__tests__/`, `services/__tests__/voiceCommand.test.ts`, `utils/__tests__/coachAINativeToolCall.test.ts`.

## Workout session voice

`app/app/workout/workout-session.tsx` (`handleVoiceTranscript`) routes each transcript in this order:

1. **Local classifier.** `routeWorkoutVoiceSentence` (`services/workoutVoiceRouter.ts`) embeds the sentence with the on-device encoder and classifies it with the trained workout head (`data/workoutVoiceHead.json`). A label that clears `trainingRules.workoutVoice.confidenceThreshold` is a session command. No AI provider is needed. The control is drawn only when the smart routing model is installed and the head is trained.
2. **Fallback to voice commands.** Anything else goes to `voiceCommands.submit` with `excludeTools: WORKOUT_SESSION_EXCLUDED_TOOLS` and the embedding already computed, so the encoder runs once.

### The five session commands (no model call)

| Command         | What it does                                                                                         | Confirms first?               |
| --------------- | ---------------------------------------------------------------------------------------------------- | ----------------------------- |
| `log_set`       | Fills the next unlogged set's weight, reps and effort from the words (`VoiceLogSetSheet` shows them) | Yes                           |
| `skip_set`      | Skips the set it names or the next one                                                               | Yes                           |
| `next_exercise` | Moves to the next exercise; unresolved sets are shown first                                          | Yes, when sets are unresolved |
| `rest_timer`    | Starts, skips or adjusts the rest timer                                                              | No, it runs directly          |
| `session_note`  | Adds the words to the block's notes (opens the notes panel)                                          | Yes                           |

Parsing is in `utils/workoutVoice/spokenWorkout.ts` (`resolveWorkoutVoiceCommand`). Nothing writes a workout record without a tap.

### Voice tools still offered in a session

Four tools are excluded in a session (`WORKOUT_SESSION_EXCLUDED_TOOLS`: `start_workout`, `log_cardio`, `open_camera`, `add_note`), so eight remain: `copy_meal`, `search_food`, `log_weight`, `log_meal`, `go_to`, `ask_coach`, `log_body_fat`, `log_measurement`. They behave as in the voice section above.

### Where the code lives

- `utils/workoutVoice/` (`types.ts`, `head.ts`, `spokenWorkout.ts`, `sessionAction.ts`), `services/workoutVoiceRouter.ts`, `services/voiceWorkout.ts` (finds a workout by name for `start_workout`).
- `components/workout/session/WorkoutVoiceControl.tsx`, `VoiceLogSetSheet.tsx`.
- Tests: `utils/workoutVoice/__tests__/`, `services/__tests__/workoutVoiceRouter.test.ts`, `components/workout/session/__tests__/WorkoutVoiceControl.dom.test.tsx`.

## AI Coach

The coach chat does not call tools. It has no tool list, no function schema and no action it can run, and it cannot open screens. It sends a structured reply and the app saves what that reply says to save.

### The chat reply

Every chat reply is one schema (`utils/coachAI.ts`, the chat schema): `msg4User` (the text shown) and `remember_me` (a neutral memory, empty when there is nothing worth keeping). `sumUserMsg` and `sumMsg` are optional; the model is no longer asked for them, so only templated replies set them. Free chat streams `msg4User` as it is written (`utils/jsonStringFieldStream.ts`).

After a reply is saved, `services/coachReplyStream.ts` (`persistCoachReply` path) does two writes without a tap:

- `sumUserMsg`, when present, is stored as the summary of the person's message.
- `remember_me`, when present, is saved as an AI memory through `AiCustomPromptService.createPrompt` (dated, `'memory'`), and is then sent with the prompts of every thread.

### The five intentions

The chat chips and the pending intentions (`CHAT_INTENTIONS` in `constants/chat.ts`, configured in `components/coach/coachIntentions.ts`) each run one request. They are not tool calls: each asks the model for one fixed kind of answer.

| Intention                               | Request                                                  | What comes back                          | What is saved, and when                                                                                         |
| --------------------------------------- | -------------------------------------------------------- | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Create workout (`GENERATE_MY_WORKOUTS`) | `generateWorkoutPlan`, then `processWorkoutPlanResponse` | A plan card listing the workouts created | The plan and its workouts (`WorkoutTemplateService.createPlanWithTemplates`) **when generated, before any tap** |
| Meal plan (`GENERATE_MEAL_PLAN`)        | `generateMealPlan`, then `processMealPlanResponse`       | A meal-plan card                         | The meals of the plan **when generated, before any tap**                                                        |
| Track meal (`TRACK_MEAL`)               | `trackMeal`, saved meals and foods first (+ photo)       | A card with the estimated meals          | Nothing until the person taps to log it (`markMealAsTracked` → `logTrackedMeal`)                                |
| Analyse progress (`ANALYZE_PROGRESS`)   | Streamed reply over the last seven days                  | Text                                     | The reply, its summary and any memory                                                                           |
| Nutrition check (`NUTRITION_CHECK`)     | Streamed reply over the last seven days                  | Text                                     | The reply, its summary and any memory                                                                           |

The plan intentions write on generation, so a plan the person does not keep still exists afterwards. The card lists what was created. This is current behaviour.

### Where the code lives

- `utils/coachAI.ts` (`CoachResponse`, the chat schema, `requestStructured`), `utils/coachFeatures.ts` (insights, critique, plans), `utils/coachMealEstimate.ts` (`trackMeal`).
- `utils/coachMealItems.ts`: the dish list (`listMealItems`) and saved-item match (`matchSavedItems`) requests that run before a meal estimate, both structured replies (`docs/THINKING_LEVELS.md` → Saved meals and foods first).
- `hooks/chatIntentionRunners.ts` (`runMealPlanIntention`, `runWorkoutPlanIntention`, `runTrackMealIntention`), `hooks/useChatMessages.ts` (`sendMessage`, `markMealAsTracked`), `services/coachReplyStream.ts`, `services/trackedMealLogging.ts`.

## Plumbing that exists but is not used

These are real code paths with no caller that sends a tool list today. Do not build on them without a new decision.

- `configureBasicGenAI` (`utils/gemini.ts`) accepts a `tools` argument. Its only caller in the app passes none.
- The Premium Worker's allowlist (`services/premium-worker/src/proxy/allowlist.ts`) accepts `tools`, `tool_choice` and `parallel_tool_calls` up to a `max_tools` limit. The app sends none of them.
- `spikes/premium-p0/bench/` benchmarks tool calls against the Worker. It is not product code.

## Adding or changing a tool

For a voice tool, follow the "Adding a tool" steps in `docs/VOICE_INPUT.md`: a name in `VOICE_ACTION_TOOLS`, an entry in `VOICE_TOOLS`, the handler, the native-profile wording if the downloaded model needs it, training sentences and a retrained router head, translations in every locale, and a `voice-commands` feature page update. Re-measure the downloaded models' routing with the new tool offered (`docs/RESEARCH.md`).

For a coach intention, add it to `CHAT_INTENTIONS`, to `COACH_INTENTIONS` (a `Record`, so the build fails until it is configured), and to `useChatMessages`'s intention dispatch. Decide first whether it writes without a tap; if it does, say so in the feature page and in this file.

Any change to a tool's behaviour also updates the feature map (`docs/FEATURE_MAP.md`, `.agents/skills/verify-musclog/references/features/voice-commands.md` or `ai-coach.md`).
