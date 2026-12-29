---
id: workout-library
title: Workout library
summary: Browse, create, edit, archive and schedule saved workouts and workout plans, and start one from the Workouts tab.
area: workouts
platforms: [android, ios, web]
status: shipped
keywords: [workouts, templates, routine, plan, weekly plan, rotating plan, schedule, browse templates, chatgpt, claude, export, json]
gates: [isAiConfigured]
routes:
  - /app/workout/workouts
settings: [workout_insights]
sources:
  - components/WorkoutDetailsMenu.tsx
  - components/modals/WorkoutOptionsModal.tsx
  - app/app/(tabs)/workout/workouts.tsx
  - components/workout/WorkoutLibraryContent.tsx
  - components/workout/WorkoutTodayCard.tsx
  - components/workout/useWorkoutTodayActions.ts
  - components/workout/WorkoutTodayModals.tsx
  - components/workout/usePlanAssignment.tsx
  - components/workout/WorkoutPlanSection.tsx
  - utils/workoutPlanGrouping.ts
  - components/modals/CreateWorkoutModal.tsx
  - components/modals/EditTemplateExerciseModal.tsx
  - components/modals/SwapTemplateExerciseModal.tsx
  - components/workout/template/TemplateSetCard.tsx
  - utils/setCardHeader.ts
  - components/planReview/
  - utils/planReview/
  - components/workout/WorkoutPlanDraftReview.tsx
  - components/modals/WorkoutPlanReviewModal.tsx
  - hooks/useWorkoutForm.ts
  - components/modals/CreateWorkoutOptionsModal.tsx
  - components/modals/CreateEditPlanModal.tsx
  - components/modals/WorkoutPlanPickerModal.tsx
  - components/modals/BrowseTemplatesModal.tsx
  - components/modals/GenerateWorkoutWithAiModal.tsx
  - components/modals/ExternalWorkoutPlanModal.tsx
  - components/externalAssistant/ExternalAssistantHandoff.tsx
  - utils/share/parseWorkoutShareFile.ts
  - utils/shortSession.ts
  - components/modals/AssistantFilesSheet.tsx
  - components/modals/WorkoutShareSheet.tsx
  - database/services/WorkoutExportService.ts
  - scripts/generate-ai-resources.js
  - public/data/exercises/
  - public/schemas/workout-plan/
  - database/services/WorkoutTemplateService.ts
  - database/services/WorkoutPlanService.ts
  - utils/aiWorkoutPlan/
  - data/workoutTemplatesData.json
  - components/cards/WorkoutCard.tsx
  - database/models/WorkoutTemplate.ts
  - database/repositories/WorkoutTodayRepository.ts
  - hooks/useWorkoutTemplates.ts
  - utils/workoutAI.ts
tests:
  - database/services/__tests__/WorkoutPlanService.test.ts
  - utils/__tests__/workoutPlanGrouping.test.ts
  - components/workout/__tests__/WorkoutLibraryContent.archive.dom.test.tsx
  - database/services/__tests__/WorkoutTemplateService.test.ts
  - hooks/__tests__/useWorkoutPlans.test.ts
  - hooks/__tests__/useWorkoutTemplates.test.ts
  - utils/aiWorkoutPlan/__tests__/aiWorkoutPlan.test.ts
  - utils/__tests__/parseWorkoutShareFile.test.ts
  - utils/aiWorkoutPlan/__tests__/publicResources.test.ts
  - utils/aiWorkoutPlan/__tests__/templateShare.test.ts
  - database/services/__tests__/WorkoutExportService.test.ts
  - components/workout/__tests__/WorkoutTodayCard.dom.test.tsx
  - components/modals/__tests__/GenerateWorkoutWithAiModal.dom.test.tsx
  - components/modals/__tests__/ExternalWorkoutPlanModal.dom.test.tsx
  - components/externalAssistant/__tests__/ExternalAssistantHandoff.dom.test.tsx
  - data/__tests__/workoutTemplatesData.test.ts
  - components/modals/__tests__/CreateWorkoutModal.dom.test.tsx
  - components/modals/__tests__/WorkoutPlanReviewModal.dom.test.tsx
  - components/planReview/__tests__/PlanReview.dom.test.tsx
  - components/planReview/__tests__/PlanReviewAddModal.dom.test.tsx
  - utils/planReview/__tests__/model.test.ts
  - utils/planReview/__tests__/share.test.ts
  - utils/planReview/__tests__/templates.test.ts
  - utils/drafts/__tests__/workoutDraftSchema.test.ts
  - components/cards/__tests__/WorkoutCard.test.ts
  - database/repositories/__tests__/WorkoutTodayRepository.test.ts
  - utils/__tests__/workoutAI.test.ts
testIds: [workout-today]
tables: [workout_templates, workout_template_exercises, workout_template_sets, workout_plans, workout_plan_templates, schedules]
related: [workout-session, workout-history, exercise-library, ai-coach, sharing-and-transfer, navigation]
runtime: [web]
---

# Workout library

## Overview

The Workouts tab is where a person keeps their saved workouts (templates) and groups them into plans. A workout is a named list of exercises with planned sets, reps and loads. A plan either repeats on chosen weekdays (weekly) or cycles through its workouts in order (rotating). From here a person starts a session, previews a workout, edits or archives it, or creates new ones from scratch, from a bundled program, with AI, or from a plan file built in ChatGPT or Claude. A workout or a plan can also be shared via QR or exported as that same plan file.

## Availability

- Platforms: Android, iOS and web. The screen and its modals have no `.web` or `.ios` sibling and no `Platform.OS` branch of their own; the rest-alert prompt on the session screen is the one part that skips web (see [workout-session](workout-session.md)).
- No permission is needed. No subscription is needed.
- "Generate with AI" is offered only while `isAiConfigured` is true and the chosen provider can write a plan (`intentionNeedsCloudAi` in `components/coach/coachIntentions.ts`). With on-device AI alone the entry is hidden.
- "Build with ChatGPT or Claude" needs no AI provider in the app; it works with the external assistant only. Its instructions link to files on musclog.app, so the assistant needs web access or the attached files.
- On the Workouts tab the Today card is always there; on Home it appears only while a session is active.

## Sub-features

- Duplicated workout templates get a default name using the current app language.

- `filter-tabs`: All, Strength, Cardio, Flexibility, Archived (`workouts.filters.*`).
- `search`: free-text search of workout names ("Search workouts...").
- `plans`: plan sections above the library, "Workout plans", with "Unplanned" and "Unscheduled" groups; a flat layout is used when plans are not shown.
- `create-from-scratch`: "Create from empty template" opens the workout form, with Exercises directly under the name and description.
- `template-exercise-editor`: tapping an exercise in the workout form opens "Exercise": reps, load, rest and set type per set, "Add set", removing a set, the progression rule, and "Swap exercise" (which sets the loads back to zero and clears the rule).
- `plan-review`: every new plan is reviewed before saving (AI generator, coach, ChatGPT or Claude, a bundled program, a shared workout). Tapping an exercise changes its sets and reps, swaps it or removes it; "Add exercise" appends an exercise to a workout. "Add workout" asks for a workout name and its first exercise. An empty plan prompts "Add workout" and cannot be saved until a workout contains an exercise. Closing a review that was edited (the AI generator, the coach, or ChatGPT or Claude import, including chosen unmatched exercises) asks before discarding. A newly added weekly workout starts unscheduled and can be scheduled in the plan editor. Rep ranges, supersets and progression rules are kept.
- `generate-with-ai`: "Generate with AI" opens `GenerateWorkoutWithAiModal` (cloud AI only). "Generate plan" stays disabled, with a line saying why, until the preferences have at least 10 characters (`data/rules/training.json` → `planGeneration`).
- `browse-templates`: "Browse templates" opens bundled expert programs from `data/workoutTemplatesData.json`; picking one opens the plan review, and its save button turns the program into one workout per day.
- `external-plan`: "Build with ChatGPT or Claude" copies instructions for designing or converting a routine and imports the `musclog-workout-plan` document that comes back. The same file picker also accepts a full workout or plan file from the public Workout Builder, no AI account required. The preview does not save until confirmed. An exercise may carry the weight the person gave the assistant (`weightKg` or `weightLb`), used as written for every set; without one the review shows a weight suggested from the profile, followed by "(suggested)" until it is changed. A plan marked `source: "musclog"` with no weight in it, the bundled programs and the other plan reviews carry no such mark. Named weekdays make a weekly plan only when there is at least one for each workout; with fewer the review says the plan rotates and that the file had too few days for its workouts, and every workout is kept. Exercise names Musclog does not know open a matching step before the review: "Choose" (an existing exercise) or "Create" (the exercise form, with the name filled in) for each one; "Continue without N exercises" leaves the rest out, and the review names them. The instructions, the matching step and the review each open at their top. "Copy" and "Share" sit side by side, or one above the other when a word would not fit. Workout documents marked `source: "musclog"` by the Programs site or the app’s export use a neutral review without AI wording. Untagged or unrecognized sources retain the AI review wording.
- `assistant-files`: "Assistant can't open web links?" opens "Files for the assistant": "Share exercise list", "Share plan format", "Copy plan format".
- `share-export`: "Share" on a workout and "Share plan" on a plan open a sheet with "Share via QR", "Send as message", "Copy as JSON" and "Share JSON file"; its footer says what the JSON leaves out.
- `plan-editor`: "New workout plan" / "Edit workout plan": name, description, icon, "Schedule type" (Weekly or Rotating) and the member list.
- `plan-assignment`: "Add to plan" on a workout picks which plans include it.
- `today-card`: the one primary action on the screen, `testID` `workout-today`. Unless a session is active it also offers "Start free training" (an empty workout), as a button when nothing is left to start today.
- `weekday-schedule`: a workout that belongs to no plan can carry its own weekdays and reminder time, stored in `schedules` (day of week, reminder time). A workout in a plan takes its days from the plan instead, so a standalone schedule is ignored while the workout is in one.
- `preview`: tapping a workout's heading opens its preview; the Start button on the card starts the session directly.
- `short-session`: supported workout previews offer estimated 10-, 20-, and 30-minute sessions. An active training comeback can also offer "Start quick comeback". These options create a separate session without editing the saved template.
- `archive`: "Archive" hides a workout from the active list and "Unarchive" restores it from the Archived filter; both actions are available on the workout card and in the card menu (`WorkoutDetailsMenu`), with an Undo snackbar.

## User navigation

- Bottom bar → Workouts (`navDestinations.ts`, route `/app/workout/workouts`). The account menu also lists "Workouts".
- Deep link: `/app/workout/workouts?previewTemplateId=<id>` opens that workout's preview; `reminderTemplateId` opens the reminder explainer.
- The Today card's "Start free training" starts an empty session without opening a sheet.
- Home's start-workout action (`start_workout` in `app/app/(tabs)/index.tsx`) navigates to the same screen.
- Back leaves to Home (tab behavior). The screen header menu holds "Create workout" (opens `CreateWorkoutOptionsModal`), "Workout plans" items (create and edit or delete a plan), "Cardio", "Workout history" and goals.
- `CreateWorkoutOptionsModal` offers "Start free training", "Generate with AI" (cloud AI only), "Create from empty template", "Browse templates" and "Build with ChatGPT or Claude".
- Card menu (`WorkoutDetailsMenu`): Preview, Edit, Duplicate, "Add to plan", Share (opens `WorkoutShareSheet`), Archive (on active workouts) / Unarchive (on archived workouts), and Delete. Archive and Unarchive are also card actions (`onArchive` / `onUnarchive`).
- Plan menu (the menu button on a plan section): "Edit workout plan", "Share plan", "Archive plan", and "Delete plan". Archived plans appear in the Archived filter; their menu offers "Restore plan" instead of Edit or Archive.
- Visible names: "My workouts", "Workout plans", "Create workout", "Browse templates", "Generate with AI", "Create from empty template", "Build with ChatGPT or Claude", "Filter workouts", "Add to plan", "Archive", "Unarchive".

- `WorkoutOptionsModal` is the options sheet for a saved workout on the Workouts tab, and `WorkoutDetailsMenu` is the workout's details menu. The insights choice in Create workout is stored as `workout_insights`.

## User journeys

1. Start a saved workout. Open Workouts, tap the card's Start button. The session screen opens with the planned sets (see [workout-session](workout-session.md)).
2. Preview. Tap the card's heading (not its Start button). The preview opens with its exercises; its start action begins the session.
3. Create from scratch. Header menu → "Create workout" → "Create from empty template" → name the workout → add exercises → tap one to edit its sets → save. The workout appears in the list.
4. Browse a program. Header menu → "Create workout" → "Browse templates" → pick a program. Its preview shows duration, exercises and sets. "Create workouts" opens "Review plan" with every day; its "Create workouts" button adds one workout per day of the program. Bundled programs create rotating plans and name workouts by day ("Day 1", …).
5. Make a weekly plan. "New workout plan" → name → Schedule type "Weekly" → tick workouts → choose weekdays on the plan. The workouts are due on those days.
6. Switch a plan to rotating. Edit the plan → Schedule type "Rotating". Confirm "Switch and clear days" in the dialog. Weekday assignments are cleared.
7. Add a workout to a plan. On a card, "Add to plan" → tick the plans in the picker → confirm. Unticking removes it.
8. Archive and unarchive. On an active workout, tap "Archive" (card or `WorkoutDetailsMenu`) → "Workout archived" snackbar with Undo; it moves to the "Archived" filter. In "Archived", tap "Unarchive" (card or menu) → "Workout unarchived" snackbar with Undo; it returns to active.
9. Archive a plan. Plan menu → "Archive plan". The plan moves to Archived and stops contributing to Today and reminders. Member workouts remain active on their own or in other active plans, and past logs stay intact. In Archived, open the plan menu and choose "Restore plan" to bring back its saved schedule. Both actions offer Undo. Plan menu → Delete is still a separate action and keeps the plan’s workouts.
10. Cancel and error paths. Closing a sheet without saving changes nothing. A failed save shows "Failed to save workout plan"; a failed archive shows "Failed to archive workout" and a failed unarchive shows "Failed to unarchive workout".
11. Empty library. With no workouts the list shows the empty state; "Clear search" clears a search that matched nothing.
12. Generate with AI (AI configured with a cloud provider). "Generate with AI" → describe preferences → "Generate plan" → review → "Save plan". Nothing is saved before "Save plan". The AI button is absent when no cloud provider is set up.
13. Build or convert with an assistant. "Create workout" → "Build with ChatGPT or Claude" → "Open ChatGPT" (instructions copied and prefilled) → tap the assistant's link, or "Paste JSON" → review (tap an exercise to change, swap or remove it) → "Create plan". Nothing is saved before "Create plan". Exercises you created are matched by name; unknown ones are listed and left out.
14. Export. Card menu → "Share" → "Copy as JSON" → "JSON copied". Pasting it into "Paste JSON" on the assistant screen shows the same workout in the review. Plan menu → "Share plan" does the same for a whole plan.

## Programmatic interaction

- Route: `/app/workout/workouts`. On web the exported page is `dist/app/workout/workouts.html`; seed data first (the verification helpers under `.agents/skills/verify-musclog/`).
- `testID`: `workout-today` (the Today card). The rest of the screen has no test ids; locate controls by visible text from `lang/locales/en-us/workouts.json`.
- Preview deep link: `previewTemplateId` query parameter (see the route above).
- Existing automation: `tests/layoutAudit/routes.ts` lists the route; `app/app/test/progression-flow.tsx` drives a workout through a seeded progression flow.
- Fixtures: `/app/test/modals` has "Open Assistant Files Sheet", "Open Workout Share Sheet", "Open Coach Workout Plan Review Modal", "Open Edit Template Exercise Modal" and "Open Swap Template Exercise Modal".

## Verification

- The Today card’s fallback for standalone workouts uses the previous 42 local calendar days, including across daylight-saving changes.
- On a short screen, use the down arrow above the fixed buttons in the workout and plan editors and the external workout plan review to reach the end. Check that the arrow disappears there and the review actions stay visible.

- Create a workout: the list shows its name, and `workout_templates` gains one live row (`deleted_at` empty). Its exercises are in `workout_template_exercises` and planned sets in `workout_template_sets`.
- Weekly plan: `workout_plans` has `cycle_type` weekly, and `workout_plan_templates` links it to each member. `week_days_json` on the plan holds the chosen days.
- Rotating plan: `cycle_type` rotating, and the plan's weekdays are empty.
- Template archive sets `is_archived`; plan archive sets `workout_plans.is_archived` and leaves `workout_plan_templates` untouched. Restore clears the flag. Delete is a separate soft-delete action.
- After reload the library and plans are unchanged.
- Units: loads on the cards follow the account's weight unit (`useSettings().units`); the stored value is kilograms.
- Export: the clipboard or file holds `"schema": "musclog-workout-plan"`; importing it again creates the same workouts, sets and reps, and the weekdays when the file could express them.
- Automated coverage: `WorkoutPlanService` and `WorkoutTemplateService` tests cover membership and save rules; `useWorkoutPlans` and `useWorkoutTemplates` cover the hooks; the plan contract is covered by `aiWorkoutPlan.test.ts`, and `ExternalWorkoutPlanModal.dom.test.tsx` covers the source-aware review and confirmation. `templateShare.test.ts` and `WorkoutExportService.test.ts` cover the export and its losses, `publicResources.test.ts` the three public files. No automated test drives the screen end to end.

## Implementation references

- Screen: `app/app/(tabs)/workout/workouts.tsx` (orchestrator only).
- Library rendering: `components/workout/WorkoutLibraryContent.tsx`, `components/workout/WorkoutPlanSection.tsx`, `components/workout/WorkoutTodayCard.tsx`, `components/workout/useWorkoutTodayActions.ts`, `components/workout/WorkoutTodayModals.tsx` (shared with the full Today card on Home under `workout` focus).
- Plan assignment (shared with `CreateWorkoutModal`): `components/workout/usePlanAssignment.tsx`.
- Data: `database/services/WorkoutTemplateService.ts` (`createPlanWithTemplates`, `createWorkoutsFromJsonTemplate`), `database/services/WorkoutPlanService.ts` (`savePlan` changes the plan and memberships; `setArchived` toggles archive state).
- External plan: `utils/aiWorkoutPlan/` (contract, parser, instructions, `toTemplate.ts`), `components/modals/ExternalWorkoutPlanModal.tsx`, `components/modals/AssistantFilesSheet.tsx`.
- Share and export: `components/modals/WorkoutShareSheet.tsx`, `database/services/WorkoutExportService.ts`, `utils/aiWorkoutPlan/templateShare.ts`.
- Public files for assistants: `utils/aiWorkoutPlan/publicResources.ts`, `scripts/generate-ai-resources.js`, `public/data/exercises/v1.json`, `public/schemas/workout-plan/v1.json`.
- Bundled programs: `data/workoutTemplatesData.json`, `components/modals/BrowseTemplatesModal.tsx`.
- Template exercise editor: `components/modals/EditTemplateExerciseModal.tsx`, `components/modals/SwapTemplateExerciseModal.tsx`, `components/workout/template/TemplateSetCard.tsx`, `utils/setCardHeader.ts`.
- Plan review: `components/planReview/PlanReview.tsx`; edits are applied by `utils/planReview/templates.ts` (prepared templates) and `utils/planReview/share.ts` (received share rows).
- New workout review: `components/planReview/PlanReviewAddModal.tsx`.

## Gotchas

- Intended: for someone with no profile (setup skipped) the suggested loads of bundled programs assume the values in `data/rules/training.json` → `assumedProfile` and age 30, so they are a light starting point, not a statement about the person.
- Intended: a plan is the only membership store. A workout can be in several plans. Templates carry no `plan_id`.
- Intended: `savePlan` replaces the whole membership in one write, so changing schedule type without clearing weekdays is impossible.
- Intended: deleting a plan keeps its workouts; deleting a workout removes it from its plans.
- Intended: accepting "Delete workout plan?" gives one warning haptic, from the dialog itself; deleting a workout from its card menu has no dialog, offers Undo and gives the same warning haptic once the delete went through.
- Intended: a workout in an active weekly plan takes its weekdays from the plan. Archived plan memberships do not own scheduling or hide the workout from the standalone library.
- Intended: a changed workout edit (`CreateWorkoutModal`) asks "Discard your changes?" ("Keep editing" / "Discard") against the template as loaded; saving never asks. A new workout keeps a draft on close. A fresh form offers "Resume draft" or "Discard" for up to seven days, and saving clears it; a titled one keeps none and asks.
- Intended: "Generate with AI" never saves before the review's "Save plan".
- Intended: the external plan from ChatGPT or Claude is not filtered by the restricted-exercise list (it is checked at session start instead).
- Intended: the instructions link to the exercise list and plan format on musclog.app instead of carrying them, so those files must be deployed before an app that links to them is released.
- Intended: a weight in an imported plan file is ignored on a bodyweight exercise, whose sets are always planned without a load; the instructions send added weight to the notes.
- Intended: once an exercise has history in Musclog, a session starts from that history and not from the imported weight, unless workout suggestions are manual.
- Intended: the JSON export has no loads or warm-up sets, and a weekly schedule travels only when the import can rebuild it exactly.
- Intended: an exercise listed twice in one workout is exported once and counted as left out.
- Intended: program workouts are named by day, not by their program title.
- Intended: the workout form's rows show a range when sets differ. Rows are keyed per instance, so the same exercise added twice keeps its own sets.
- Intended: swapping an exercise, in the editor or in a review, sets its loads to zero and clears its progression rule.
- Intended: every workout-plan review is `components/planReview/PlanReview.tsx`; never build a second one. An edit changes the prepared templates or the received share rows, never the share wire format.
- Intended: a new weekly workout has no weekday assignment until it is scheduled in the plan editor.
- Intended: "Add plan" in onboarding saves the bundled program as it is; "Review exercises" beside it is the way to change it first.


## Verification status

- Source: read for the screen, the library and plan components, the plan and template services, the AI plan contract, the share and export path and the bundled programs.
- Tests: service and hook tests exist for plans and templates, and unit tests for the plan contract, the export and the public files; no test drives the screen.
- Runtime: web, 2026-12-10, assistant and export flows only: on the demo profile, a workout's "Share" sheet copied the JSON, sent the message to a stubbed `navigator.share` and downloaded the file; "Open ChatGPT" opened a prefilled address; "Files for the assistant" downloaded the exercise list and plan format and copied the format; a pasted two-workout weekly plan was reviewed and created, and "Share plan" copied it back unchanged. Not exercised: the rest of the library, Android, iOS. Web, 2026-12-23, editor and plan review: on the demo profile, per-set reps of 7 and 12 were saved and read back after reopening; an exercise was removed and another changed to 5 reps in the bundled program review, and Day 1 was saved that way; the exercise screen, invalid field and swap screen were rendered, and the editor also at 360×640 in Russian. A swap in the editor was not saved. In a fresh verify-musclog web export, the external workout plan fixture was imported with synthetic JSON, its original exercise removed, then a named workout was added with Barbell Bench Press - Medium Grip and Seated Cable Rows and saved. The database showed one membership, the two expected exercise IDs and six sets of 10 reps at zero weight. Screens were captured at 390×844 and 360×640. Native not exercised. Web, 2026-12-29, external plan weights: on a profile with setup skipped, an imported plan file with a kg, an lb and missing weights marked only the suggested ones; opening the exercise editor kept the mark, changing a set's weight removed it, and the Russian review fit at 360×640. Not exercised: saving that plan, a real assistant chat, Android, iOS. The same day, a two-workout file naming only Monday was reviewed as rotating, with the too-few-days notice under the workouts, in English at 390×844 and Russian at 360×640; it was not saved. In Russian at 360×640, the matching step, the review and the instructions reached through "different file" each opened at their top.
- Verification: remove all exercises from a plan, use "Add workout" to name a workout and select its first exercise, add another with "Add exercise", then confirm "Save plan" is enabled only once a workout contains an exercise.
