---
id: workout-library
title: Workout library
summary: Browse, create, edit, archive and schedule saved workouts and workout plans, and start one from the Workouts tab.
area: workouts
platforms: [android, ios, web]
status: shipped
keywords: [workouts, templates, routine, plan, weekly plan, rotating plan, schedule, browse templates]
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
  - components/workout/usePlanAssignment.tsx
  - components/workout/WorkoutPlanSection.tsx
  - components/modals/CreateWorkoutModal.tsx
  - components/modals/CreateWorkoutOptionsModal.tsx
  - components/modals/CreateEditPlanModal.tsx
  - components/modals/WorkoutPlanPickerModal.tsx
  - components/modals/BrowseTemplatesModal.tsx
  - components/modals/GenerateWorkoutWithAiModal.tsx
  - components/modals/ExternalWorkoutPlanModal.tsx
  - components/modals/FilterWorkoutsModal.tsx
  - database/services/WorkoutTemplateService.ts
  - database/services/WorkoutPlanService.ts
  - utils/aiWorkoutPlan/
  - data/workoutTemplatesData.json
tests:
  - database/services/__tests__/WorkoutPlanService.test.ts
  - database/services/__tests__/WorkoutTemplateService.test.ts
  - hooks/__tests__/useWorkoutPlans.test.ts
  - hooks/__tests__/useWorkoutTemplates.test.ts
  - utils/aiWorkoutPlan/__tests__/aiWorkoutPlan.test.ts
  - components/modals/__tests__/GenerateWorkoutWithAiModal.dom.test.tsx
  - data/__tests__/workoutTemplatesData.test.ts
testIds: [workout-today]
tables: [workout_templates, workout_template_exercises, workout_template_sets, workout_plans, workout_plan_templates, schedules]
related: [workout-session, workout-history, exercise-library, ai-coach, sharing-and-transfer, navigation]
runtime: []
---

# Workout library

## Overview

The Workouts tab is where a person keeps their saved workouts (templates) and groups them into plans. A workout is a named list of exercises with planned sets, reps and loads. A plan either repeats on chosen weekdays (weekly) or cycles through its workouts in order (rotating). From here a person starts a session, previews a workout, edits or archives it, or creates new ones from scratch, from a bundled program, with AI, or from a plan file built in ChatGPT or Claude.

## Availability

- Platforms: Android, iOS and web. The screen and its modals have no `.web` or `.ios` sibling and no `Platform.OS` branch of their own; the rest-alert prompt on the session screen is the one part that skips web (see [workout-session](workout-session.md)).
- No permission is needed. No subscription is needed.
- "Generate with AI" is offered only while `isAiConfigured` is true and the chosen provider can write a plan (`intentionNeedsCloudAi` in `components/coach/coachIntentions.ts`). With on-device AI alone the entry is hidden.
- "Build with ChatGPT or Claude" needs no AI provider in the app; it works with the external assistant only.
- The Today card appears only when there is something to show (a workout scheduled today, a rotation next, an active session, or a finished workout today).

## Sub-features

- `filter-tabs`: All, Strength, Cardio, Flexibility, Archived (`workouts.filters.*`).
- `search`: free-text search of workout names ("Search workouts...").
- `plans`: plan sections above the library, "Workout plans", with "Unplanned" and "Unscheduled" groups; a flat layout is used when plans are not shown.
- `create-from-scratch`: "Create from empty template" opens the workout form.
- `generate-with-ai`: "Generate with AI" opens `GenerateWorkoutWithAiModal` (cloud AI only).
- `browse-templates`: "Browse templates" opens bundled expert programs from `data/workoutTemplatesData.json`; "Create workouts" turns a program into one workout per day.
- `external-plan`: "Build with ChatGPT or Claude" imports a `musclog-workout-plan` document (see Gotchas).
- `plan-editor`: "New workout plan" / "Edit workout plan": name, description, icon, "Schedule type" (Weekly or Rotating) and the member list.
- `plan-assignment`: "Add to plan" on a workout picks which plans include it.
- `today-card`: the one primary action on the screen, `testID` `workout-today`.
- `weekday-schedule`: a workout that belongs to no plan can carry its own weekdays and reminder time, stored in `schedules` (day of week, reminder time). A workout in a plan takes its days from the plan instead, so a standalone schedule is ignored while the workout is in one.
- `preview`: tapping a workout's heading opens its preview; the Start button on the card starts the session directly.
- `archive`: "Archive" moves a workout out of the default list.

## User navigation

- Bottom bar → Workouts (`navDestinations.ts`, route `/app/workout/workouts`). The account menu also lists "Workouts".
- Deep link: `/app/workout/workouts?previewTemplateId=<id>` opens that workout's preview; `reminderTemplateId` opens the reminder explainer.
- Home's start-workout action (`start_workout` in `app/app/(tabs)/index.tsx`) navigates to the same screen.
- Back leaves to Home (tab behavior). The screen header menu holds "Create workout" (opens `CreateWorkoutOptionsModal`), "Workout plans" items (create and edit or delete a plan), "Cardio", "Workout history" and goals.
- `CreateWorkoutOptionsModal` offers "Start free training", "Generate with AI" (cloud AI only), "Create from empty template", "Browse templates" and "Build with ChatGPT or Claude".
- Card menu (`WorkoutDetailsMenu`): Preview, Edit, Duplicate, "Add to plan", Share and Delete. Archive is a card action wired through `onArchive`.
- Visible names: "My workouts", "Workout plans", "Create workout", "Browse templates", "Generate with AI", "Create from empty template", "Build with ChatGPT or Claude", "Filter workouts", "Add to plan", "Archive".

- `WorkoutOptionsModal` is the options sheet for a saved workout on the Workouts tab, and `WorkoutDetailsMenu` is the workout's details menu. The insights choice in Create workout is stored as `workout_insights`.

## User journeys

1. Start a saved workout. Open Workouts, tap the card's Start button. The session screen opens with the planned sets (see [workout-session](workout-session.md)).
2. Preview. Tap the card's heading (not its Start button). The preview opens with its exercises; its start action begins the session.
3. Create from scratch. Header menu → "Create workout" → "Create from empty template" → name the workout → add exercises and sets → save. The workout appears in the list.
4. Browse a program. Header menu → "Create workout" → "Browse templates" → pick a program. Its preview shows duration, exercises and sets. "Create workouts" (after "Create workouts from template" confirmation) adds one workout per day of the program. Bundled programs create rotating plans and name workouts by day ("Day 1", …).
5. Make a weekly plan. "New workout plan" → name → Schedule type "Weekly" → tick workouts → choose weekdays on the plan. The workouts are due on those days.
6. Switch a plan to rotating. Edit the plan → Schedule type "Rotating". Confirm "Switch and clear days" in the dialog. Weekday assignments are cleared.
7. Add a workout to a plan. On a card, "Add to plan" → tick the plans in the picker → confirm. Unticking removes it.
8. Archive. On a workout card tap its "Archive" button (not in the card menu) → "Workout archived". The workout moves to the Archived filter.
9. Delete a plan. Plan menu → Delete → confirm "Delete workout plan?". The plan goes; its workouts stay.
10. Cancel and error paths. Closing a sheet without saving changes nothing. A failed save shows "Failed to save workout plan"; a failed archive shows "Failed to archive workout".
11. Empty library. With no workouts the list shows the empty state; "Clear search" clears a search that matched nothing.
12. Generate with AI (AI configured with a cloud provider). "Generate with AI" → describe preferences → "Generate plan" → review → "Save plan". Nothing is saved before "Save plan". The AI button is absent when no cloud provider is set up.

## Programmatic interaction

- Route: `/app/workout/workouts`. On web the exported page is `dist/app/workout/workouts.html`; seed data first (the verification helpers under `.agents/skills/verify-musclog/`).
- `testID`: `workout-today` (the Today card). The rest of the screen has no test ids; locate controls by visible text from `lang/locales/en-us/workouts.json`.
- Preview deep link: `previewTemplateId` query parameter (see the route above).
- Existing automation: `tests/layoutAudit/routes.ts` lists the route; `app/app/test/progression-flow.tsx` drives a workout through a seeded progression flow.

## Verification

- Create a workout: the list shows its name, and `workout_templates` gains one live row (`deleted_at` empty). Its exercises are in `workout_template_exercises` and planned sets in `workout_template_sets`.
- Weekly plan: `workout_plans` has `cycle_type` weekly, and `workout_plan_templates` links it to each member. `week_days_json` on the plan holds the chosen days.
- Rotating plan: `cycle_type` rotating, and the plan's weekdays are empty.
- Archive and delete are soft (`deleted_at` set); the row is hidden from the list after reload.
- After reload the library and plans are unchanged.
- Units: loads on the cards follow the account's weight unit (`useSettings().units`); the stored value is kilograms.
- Automated coverage: `WorkoutPlanService` and `WorkoutTemplateService` tests cover membership and save rules; `useWorkoutPlans` and `useWorkoutTemplates` cover the hooks; the AI plan contract is covered by `aiWorkoutPlan.test.ts`. No automated test drives the screen end to end.

## Implementation references

- Screen: `app/app/(tabs)/workout/workouts.tsx` (orchestrator only).
- Library rendering: `components/workout/WorkoutLibraryContent.tsx`, `components/workout/WorkoutPlanSection.tsx`, `components/workout/WorkoutTodayCard.tsx`.
- Plan assignment (shared with `CreateWorkoutModal`): `components/workout/usePlanAssignment.tsx`.
- Data: `database/services/WorkoutTemplateService.ts` (`createPlanWithTemplates`, `createWorkoutsFromJsonTemplate`), `database/services/WorkoutPlanService.ts` (`savePlan` is the only way to change an existing plan).
- External plan: `utils/aiWorkoutPlan/` (contract, parser, instructions, `toTemplate.ts`), `components/modals/ExternalWorkoutPlanModal.tsx`.
- Bundled programs: `data/workoutTemplatesData.json`, `components/modals/BrowseTemplatesModal.tsx`.

## Gotchas

- Intended: a plan is the only membership store. A workout can be in several plans. Templates carry no `plan_id`.
- Intended: `savePlan` replaces the whole membership in one write, so changing schedule type without clearing weekdays is impossible.
- Intended: deleting a plan keeps its workouts; deleting a workout removes it from its plans.
- Intended: a workout in a weekly plan takes its weekdays from the plan. A standalone schedule is ignored for a workout that belongs to any plan.
- Intended: "Generate with AI" never saves before the review's "Save plan".
- Intended: the external plan from ChatGPT or Claude is not filtered by the restricted-exercise list (it is checked at session start instead).
- Observed: the external plan prompt carries every catalogue exercise, so the copy-to-clipboard step is what works in practice; the URL prefill rarely applies.
- Intended: program workouts are named by day, not by their program title.

## Verification status

- Source: read for the screen, the library and plan components, the plan and template services, the AI plan contract and the bundled programs.
- Tests: service and hook tests exist for plans and templates; no test drives the screen.
- Runtime: not exercised.
