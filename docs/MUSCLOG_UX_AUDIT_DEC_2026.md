# Musclog UX audit: creating, adding and logging

Dec 11, 2026 · @Jubinganga

## Summary

Musclog's creation patterns are mostly reasonable. The real problems are a handful of broken or misleading flows, and no rule for where "add" lives on list screens. **Do not add a floating action button**: the bottom bar already has a large centre button, and a second floating circle would compete with it.

**Status, 11 December 2026:** the five fixes below are done, and so are D4, D6, D8, D10, priority items 3 to 10, and the smaller recommendations for Add note, the Weight card and the past workout editor. So are items 11, 12 and 13 (one save footer and wording, the Add food sheet redesign, one exercise picker); the Status columns have the detail. The last open UI items are done too: the Home "Start workout" link, the history "Create" button, the saved-for-later button and the meal form's discard check. Not done: checking Save with the keyboard open on a real device, a pass on iOS and Android devices, and renders in Russian and in a dark theme.

Fix these first, in this order:

1. Food can be logged to the wrong meal. Searching from the diary at 15:12 opened "Add food to Breakfast". **Done.**
2. "Quick track meal" does nothing on Home and on the camera screen. **Done.**
3. In imperial units, a weigh-in such as 173.1 lb cannot be entered. **Done.**
4. A live workout has no way to add a set. **Done.**
5. A new exercise can only be created from Settings, not from the picker where it is missed. **Done.**

## Defects found

"Seen" means reproduced in the web build with demo data. "Code" means read in source and not run.

| #   | Defect                                                                                                                                                                                                         | Effect                                                                                                                                                          | Evidence                                                             | Status                                                                                                                                                                                                                                                                |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Search from the diary defaults to Breakfast and then keeps your last choice (`hooks/useMealUi.ts:23`). Home's search forces Snacks. The meal picker sits below the fold, under the pinned "Track food" button. | Food silently lands in the wrong meal. `utils/mealTypeForHour.ts` exists and the track step already infers from the clock, but the passed default overrides it. | Seen (title at 15:12), code (`FoodMealTrackingDetailsModal.tsx:252`) | **Done.** The meal you started from, otherwise the clock. Meal choices are pinned above "Add to {meal} · {day}".                                                                                                                                                      |
| D2  | The Add food sheet always draws "Quick track meal", but Home (`index.tsx:569`) and the camera (`SmartCameraModal.tsx:581`) pass no handler.                                                                    | The sheet closes and nothing happens.                                                                                                                           | Seen on Home, code for camera                                        | **Done.** Works from Home, and the row is hidden without a handler. The camera's Add food sheet cannot be opened at all (its trigger was removed on 8 March 2026).                                                                                                    |
| D3  | Weigh-in has no typing. It starts at 70 kg (154 lb) instead of your last weight. Imperial steps are whole pounds, with only +1, +2, +10 shortcuts (`AddUserMetricEntryModal.tsx`).                             | 173.1 lb cannot be entered. The saved value carries a hidden .32 from 70 kg.                                                                                    | Seen (starts at 154 beside a current 173.1), code                    | **Done.** Typed or stepped by 0.1, starting at the latest reading.                                                                                                                                                                                                    |
| D4  | The weigh-in form has a Time field, but save writes midnight (`localDayStartMs`) and never reads the time.                                                                                                     | A control that does nothing. History shows "12:00 AM".                                                                                                          | Code, seen in history                                                | **Done.** The Time field is gone, history shows a time only for entries that have one, and of two entries on one day the one saved last is listed first.                                                                                                              |
| D5  | A live session can add exercises and warm-ups but not one more set. No service method exists for it.                                                                                                           | A 4th set cannot be logged. The past-workout editor does have "Add new set".                                                                                    | Seen (Inline and Guided), code                                       | **Done.** "Add set" in both views; an added set that is not done can be removed.                                                                                                                                                                                      |
| D6  | The "More" chip on an exercise card opens the workout-wide menu (Add exercise, Preview, Settings, End workout).                                                                                                | The label promises options for that exercise.                                                                                                                   | Seen                                                                 | **Done.** The chip is gone; the header ⋮ holds the workout menu.                                                                                                                                                                                                      |
| D7  | "Create exercise" opens only from Settings → Data → Exercise data → ⋮ (`DataLogModal.tsx:1553`). The picker's "No exercises found" offers nothing.                                                             | Dead end exactly when a custom exercise is needed.                                                                                                              | Seen (no results), code                                              | **Done** in the add, swap and exercise-goal pickers and in food search.                                                                                                                                                                                               |
| D8  | No discard check on the workout, meal, custom food, exercise and note forms. Only the meal-photo sheet has one.                                                                                                | Back or swipe loses typed work.                                                                                                                                 | Code, not run                                                        | **Done.** A changed workout, finished-workout set editor, exercise, custom food, meal or note form, and the record editors in Settings → Data, ask "Discard your changes?" before closing. An untouched form, or one holding only what was prefilled, closes at once. |
| D9  | Three exercise pickers dropped core, abdomen and full-body exercises from "All" and from search.                                                                                                               | Those exercises could not be picked.                                                                                                                            | Found while fixing; code and a test                                  | **Done.**                                                                                                                                                                                                                                                             |
| D10 | The past workout editor in pounds shows weights with every decimal (176.3698097…), cut off in the field.                                                                                                       | Hard to read and to correct.                                                                                                                                    | Seen (found while moving Save)                                       | **Done.** The weight is a stepper you can type into: one decimal in pounds, two in kilograms, and a weight you do not touch is saved as it was.                                                                                                                       |

D1: the second and third screens are titled "Add food to Breakfast" in mid-afternoon.

&#91;image: Active workout, then Add food to Breakfast, its empty search, and My meals\]

D2: tapping "Quick track meal" on the third screen returns to Home, shown fourth.

&#91;image: Home, Home lower down, the Add food sheet, and Home again\]

D7 and D5: the empty picker offers no way to create the exercise, and the session has no "Add set".

&#91;image: Add exercise list, its empty search, and two views of a live workout\]

## What works and should stay

- **Centre camera / hold-to-talk button.** One thumb-reach capture action from every main screen. Apple says tab bars are for navigation, not actions, so this is a deliberate deviation worth keeping.
- **Dashed "Add food to {meal}"** under each diary section. It sits where the item will appear and carries the meal with it.
- **"Complete set" pinned above the rest bar** in Guided view. The best-placed action in the app.
- **Cycle logging.** A full-width "My period started today" and one-tap quick-log chips. Use it as the model for fast logging.
- **Inline mood, water and supplement prompts** on Home: one tap, no screen change.
- **Weekly Review's "Log food for {date}" / "Log weight for {date}"**, which open on the right day.
- **Today card "Preview and start"**, with plain "Start" buttons in the library.
- **Sticky footer save** on most forms.
- **"How do you want to build your routine?"** is a clear chooser with one line per method.
- **Context-aware cards** (Same as yesterday, Copy day, Fasting day) and hiding camera or AI options that cannot work.

## Inventory and ratings

Ratings: **Good** (keep), **OK** (acceptable), **Fix** (needs improvement), **Poor**. Paths are under `components/` unless they start with `app/`. Ratings are as audited; **fixed** marks what changed since.

### Food and nutrition

| Action                             | Pattern and place                        | Source                                                       | Rating | Why                                                                                      |
| ---------------------------------- | ---------------------------------------- | ------------------------------------------------------------ | ------ | ---------------------------------------------------------------------------------------- |
| Add food to a meal                 | Dashed button under the section          | `MealSection.tsx`                                            | Good   | Contextual, pre-filled                                                                   |
| Add food (time view, compact view) | Dashed button or chips at the end        | `nutrition/TimeGroupedDiary.tsx`, `CategoryGroupedDiary.tsx` | Good   | Time view picks meal by hour                                                             |
| Diary quick actions                | 2×2 buttons under the summary card       | `nutrition/FoodQuickActions.tsx`                             | OK     | Scrolls away; Search has D1                                                              |
| Add food sheet                     | 5 meal tiles, up to 6 methods, 2 buttons | `modals/AddFoodModal.tsx`                                    | Fix    | Many choices. D2 and the differing rows **fixed**: Home and the diary share one hook     |
| Home "Track food" tile             | Action tile                              | `home/HomeActionsRow.tsx`                                    | OK     | Opens the sheet above                                                                    |
| Home recent foods "Add food"       | Dashed button                            | `home/HomeRecentFoods.tsx`                                   | OK     | Second route on the same screen                                                          |
| Scan / AI photo                    | Centre button, tiles, quick action       | `navigation/CenterNavControl.tsx`                            | Good   | Reachable, hidden when unusable                                                          |
| Pick a search result               | 32px round "+"                           | `modals/FoodSearchModal.tsx:340`                             | Fix    | **Fixed:** a larger target                                                               |
| Create custom food from search     | Text link, top right                     | `modals/FoodSearchModal.tsx:1261`                            | Fix    | **Fixed:** a real button, "Create '{query}'" on no result, and the query is carried over |
| Confirm a food                     | Sticky "Track food"                      | `modals/FoodMealTrackingDetailsModal.tsx`                    | Fix    | **Fixed:** meal choices pinned above "Add to {meal} · {day}"                             |
| Create a saved meal                | Header ⋮, then a sheet                   | `modals/MyMealsModal.tsx:537`                                | Poor   | **Fixed:** "New meal" in the header and on the empty state                               |
| Build a meal's ingredients         | Dashed button, sticky save               | `modals/CreateMealModal.tsx`                                 | Good   |                                                                                          |
| New nutrition goal                 | Header "+ New goal"                      | `modals/GoalsManagementModal.tsx`                            | OK     |                                                                                          |

### Training

| Action                      | Pattern and place                                 | Source                                                | Rating | Why                                                                                            |
| --------------------------- | ------------------------------------------------- | ----------------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------- |
| Start a planned workout     | Primary button on Today card                      | `workout/WorkoutTodayCard.tsx`                        | Good   |                                                                                                |
| Start an empty workout      | ⋮ → Create workout template → Start free training | `modals/CreateWorkoutOptionsModal.tsx`                | Poor   | **Fixed:** also on the Today card                                                              |
| Create a workout            | Dashed button at list end, and ⋮                  | `workout/WorkoutLibraryContent.tsx`                   | OK     |                                                                                                |
| Create a plan               | ⋮ only (also from the plan picker)                | `app/app/(tabs)/workout/workouts.tsx`                 | OK     | Rare action                                                                                    |
| Add exercise to a template  | Button below all settings                         | `modals/CreateWorkoutModal.tsx`                       | Fix    | **Fixed:** Exercises is directly under the description                                         |
| Add exercise in a session   | Dashed button, ⋮ menu                             | `workout/WorkoutTrainingView.tsx`                     | OK     | Guided hides the button until all sets are done                                                |
| Add a set in a session      | None                                              |                                                       | Poor   | D5. **Fixed:** dashed "Add set" in both views                                                  |
| Add warm-up sets            | Chip on the exercise                              | `workout/session/ExerciseHeader.tsx`                  | Good   |                                                                                                |
| Add a set to a past workout | Dashed button; text "Save" in header              | `modals/EditPastWorkoutDataModal.tsx`                 | Fix    | Different save placement, small target. **Fixed:** "Save changes" in the footer; D10 **fixed** |
| Create a custom exercise    | Settings → Data → ⋮                               | `modals/DataLogModal.tsx`                             | Poor   | D7. **Fixed:** the exercise pickers offer it too                                               |
| Log a walk or run           | ⋮ menu, optional Home tile                        | `modals/LogCardioModal.tsx`                           | OK     |                                                                                                |
| New exercise goal           | Header "+ New goal"                               | `modals/GoalsManagementModal.tsx`                     | OK     |                                                                                                |
| Add a gym / a plate         | Button at list end                                | `modals/WorkoutSettingsModal.tsx`, `EditGymModal.tsx` | Good   |                                                                                                |

### Body, notes, cycle and settings

| Action                                     | Pattern and place                         | Source                               | Rating | Why                                                                                    |
| ------------------------------------------ | ----------------------------------------- | ------------------------------------ | ------ | -------------------------------------------------------------------------------------- |
| Open a new weigh-in                        | Profile → History → "+ New metric"        | `modals/BodyMetricsHistoryModal.tsx` | Fix    | Nothing on the Weight card itself. **Fixed:** "Log weight" on the card                 |
| Enter the weigh-in                         | Steppers, sticky save                     | `modals/AddUserMetricEntryModal.tsx` | Poor   | D3 and D4 **fixed**                                                                    |
| Mood, water, supplement                    | Inline Home cards                         | `cards/Home*Prompt.tsx`              | Good   |                                                                                        |
| New note                                   | Header ⋮ with one item; button when empty | `app/app/(tabs)/notes.tsx`           | Poor   | **Fixed:** "New note" in the header                                                    |
| Home "Add note" tile                       | Opens the notes list                      | `app/app/(tabs)/index.tsx`           | Fix    | **Fixed:** opens the new-note form                                                     |
| Period start/end, quick log                | Primary button, chips                     | `app/app/(tabs)/cycle.tsx`           | Good   |                                                                                        |
| Past period                                | "+" icon on History heading               | same                                 | OK     |                                                                                        |
| AI custom prompt                           | "+" icon in header; button when empty     | `modals/AiCustomPromptsModal.tsx`    | OK     |                                                                                        |
| Supplement                                 | Header ⋮ with one item; button when empty | `modals/ManageSupplementsModal.tsx`  | Fix    | **Fixed:** "Add supplement" in the header                                              |
| Pair a sensor                              | Button at list end and empty state        | `app/app/devices/index.tsx`          | Good   |                                                                                        |
| Data-log entries                           | Header ⋮ with one item                    | `modals/DataLogModal.tsx`            | OK     | Maintenance screen                                                                     |
| Home "Start workout" under recent workouts | Text button with "+"                      | `home/HomeRecentWorkouts.tsx`        | Fix    | **Fixed:** no "+", and the link shows only while the Start workout tile is not on Home |

## Inconsistencies

| Same job                        | What differs today                                                                                                                                                                                                                            | Status                                                                                                                                                                                                                                                                                                            |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Create an item on a list screen | Filled "+ New X" in header (Body metrics, Goals, and now My meals, Notes, Supplements) · bare "+" (AI prompts) · ⋮ with one item (data logs) · button at list end (Gyms, Devices) · dashed at list end (Workouts) · text button (food search) | **Done.** `HeaderCreateButton` on long lists (My meals, Notes, Supplements, AI prompts, Goals, Body metrics, data logs); `ListAddButton` at the end of a visible list. Gyms and Devices keep their dashed add at the end of the list                                                                              |
| Add an exercise                 | Dashed button · bordered button with a different plus icon (empty template) · filled button (empty session) · "Add next exercise" (free training) · menu row                                                                                  | **Done.** One dashed `ListAddButton`. The empty session keeps its filled "Add exercise" (it is the empty state's create button) and free training keeps "Add next exercise"                                                                                                                                       |
| Choose an exercise              | Separate pickers in `AddExerciseModal`, `AddExerciseToSessionModal`, `ExerciseGoalCreationModal` and `ExercisesModal`                                                                                                                         | **Done:** Add exercise, Add exercise to a session and the goal wizard share `exercisePicker/` (search, tabs, list, "Create '{query}'"). The library keeps its accordions and gained the create row                                                                                                                |
| Default meal                    | **Fixed:** the meal button's meal, otherwise the clock (time view: by hour)                                                                                                                                                                   | **Done**                                                                                                                                                                                                                                                                                                          |
| Add food sheet contents         | **Fixed:** Home and the diary both offer Quick track, ChatGPT/Claude and Saved for later, from one hook (`useAddFoodSheet`). The unreachable camera sheet and the test fixture keep their own                                                 | **Done.** Also one row of meal chips instead of five tiles, with the two bottom buttons moved into the method list                                                                                                                                                                                                |
| Save a form                     | Sticky footer · sheet footer with Cancel. The past workout editor's header link is **fixed**                                                                                                                                                  | **Done.** Full-screen forms save from `FormFooter`; sheets pin Cancel and Save in their footer                                                                                                                                                                                                                    |
| Save label and icon             | "Save", "Save entry", "Save note", "Save meal", "Track food" · check on the left, check-circle on the right, plus-circle, or none                                                                                                             | **Done.** Verb and noun, no icon; "Track food" and other logging labels keep theirs                                                                                                                                                                                                                               |
| The "+" glyph                   | Create, add to a list, pick a result, or just navigate; also appears as PlusCircle, PlusSquare, ListPlus, CalendarPlus                                                                                                                        | **Partly.** Create buttons use one plus; `PlusCircle` stays on the tracking buttons ("Track food", "Add to meal")                                                                                                                                                                                                 |
| Empty state                     | Shared `EmptyStateCard` · hand-built variants (My meals, Supplements, AI prompts, Cycle)                                                                                                                                                      | **Done.** Every hand-built empty state found (My meals, Supplements, AI prompts, Goals, past periods, data logs) is `EmptyStateCard` with a button that creates the first item. Saved for later's button opens the food diary, where a meal is saved for later. Left: Gym restrictions, which have no create path |

## Recommendations by screen

### Food tracking

- **Done.** **Default meal (D1).** Use the meal you launched from; otherwise `mealTypeForHour`. Never remember the last choice across entries.
- **Done.** **Show the destination at the commit button**: "Add to Dinner · Today", tappable to change. This makes a wrong default visible before it is saved.
- **Done.** **Add food sheet (D2).** Build it from one hook so every entry point offers the same rows. Replace the five tiles with one row of preselected meal chips, and move the two bottom buttons into the method list.
- **Done.** **Search with no result:** add "Create '{query}'" as a button under the message and pass the query on. Make the header link a real button and the row "+" 44px.

### My meals, Notes, Supplements

- **Done.** Replace the ⋮ that only creates with a visible "+ New meal" / "+ New note" / "+ Add supplement". NN/g: users are less likely to find actions in contextual menus, which suit secondary ones.
- **Done.** Give My meals' empty state its button. Its copy already asks the user to create one.
- **Done.** Home "Add note" should open the editor, not the list.

### Weigh-in (D3, D4)

- **Done.** Use `StepperInput`, which already accepts typing, prefilled with the last weigh-in, with decimals in both unit systems.
- NN/g and Apple both say steppers fit small adjustments; large or exact values need typing.
- **Done.** Save the chosen time, or remove the field. Removed.
- **Done.** Let the Weight card on Profile open the weigh-in directly.

### Workouts

- **Done.** **Add set (D5):** a dashed "Add set" under each exercise's sets, in both views. Hevy places "+ Add Set" there.
- **Done.** **"More" chip (D6):** open actions for that exercise, or remove the chip; the header ⋮ already holds the workout menu.
- **Done.** **Empty workout:** a secondary "Start empty workout" on the Today card, especially on rest days. Hevy puts it at the top of its Workout tab.
- **Done.** **Template editor:** move Exercises directly under the name. Type, icon, insights and schedule can follow.
- **Done.** **Custom exercise (D7):** offer "Create '{query}'" in every picker and return with it selected.
- **Done.** **Past workout editor:** move Save to the sticky footer.

### All forms

- **Done.** Ask before discarding a changed form (D8), with one hook (`useDiscardGuard`) and one dialog (`DiscardChangesModal`) that the meal-photo sheet's behaviour was generalised into.
- Check on devices that the pinned Save stays reachable with the keyboard open. The full-screen footer does not use a keyboard-sticky view, and the web build cannot show this.

## Priority plan

Impact and effort are my judgment from the code; no usage data was used. Effort: S under a day, M one to three days, L more.

| Order | Change                                                                | Impact | Effort | Status                                                            |
| ----- | --------------------------------------------------------------------- | ------ | ------ | ----------------------------------------------------------------- |
| 1     | Meal default and visible destination (D1)                             | High   | S      | **Done**                                                          |
| 2     | Wire or hide "Quick track meal" (D2)                                  | High   | S      | **Done**                                                          |
| 3     | Typed weigh-in, prefilled, time honoured (D3, D4)                     | High   | S      | **Done**                                                          |
| 4     | Visible create on My meals, Notes, Supplements; My meals empty button | High   | S      | **Done**                                                          |
| 5     | "Create '{query}'" in food search and exercise pickers (D7)           | High   | M      | **Done**                                                          |
| 6     | Add set during a workout; fix "More" (D5, D6)                         | High   | M      | **Done**                                                          |
| 7     | Start empty workout on the Today card                                 | Medium | S      | **Done**                                                          |
| 8     | Discard confirmation on forms (D8)                                    | Medium | M      | **Done**                                                          |
| 9     | Exercises first in the template editor                                | Medium | S      | **Done**                                                          |
| 10    | Touch targets, button roles, labels on 29 `MenuButton` uses           | Medium | S      | **Done**                                                          |
| 11    | One save footer, save wording and icons                               | Low    | M      | **Done**                                                          |
| 12    | Rework the Add food sheet                                             | Medium | M      | **Done**                                                          |
| 13    | One exercise picker for all four places                               | Low    | L      | **Done** for the three pickers; the library shares the create row |

Ship 1–4 together: all small, all user-visible. 5–9 form a second pass; 10–13 are consistency work.

## Proposed guideline

Choose by what is being created, not by which screen you are on. Take the first row that fits.

| Situation                                                    | Use                                                | Not                              |
| ------------------------------------------------------------ | -------------------------------------------------- | -------------------------------- |
| A few fixed values logged often (mood, bleeding, effort)     | Inline chips, saved on tap                         | A form                           |
| The one next step in a state (complete set, period started)  | Full-width primary button, near the bottom         | An icon or menu                  |
| Adding into a visible container (meal, exercise, short list) | Dashed "Add {thing}" at its end, context prefilled | A header button                  |
| New item on a long or paged list screen                      | Header "+ New {thing}"                             | A dashed button at the end, or ⋮ |
| Several ways to create                                       | One visible button opening a chooser               | A menu with one item             |
| Capture from anywhere                                        | Centre button, Home tile                           | A new floating button            |

**Rules that apply to all of them**

1. ⋮ holds edit, duplicate, share and delete. It is never the only way to create.
2. Every empty state has a button that creates the first item. NN/g: give a direct pathway to populate the area.
3. A search with no result offers to create what was typed.
4. Defaults come from context, then history, then the clock. Show the destination beside the commit button.
5. Forms save from a sticky footer, with a verb and a noun ("Save note"), and confirm before discarding changes.
6. "+" means create or add. Never use it for navigation.
7. Targets are at least 44pt (Apple) and every icon-only control has a label.
8. No floating action button. Revisit only if the centre button goes away.

## Shared components and guards

| Consolidate into                             | Replaces                                                    | Prevents                                                                                                                                                                |
| -------------------------------------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `HeaderCreateButton` (plus icon and label)   | Gradient buttons, bare "+", create-only ⋮                   | New header variants                                                                                                                                                     |
| `ListAddButton`                              | Both `DashedButton` and `Button variant="dashed"`           | Two dashed styles                                                                                                                                                       |
| `EmptyStateCard` everywhere, action required | Hand-built empty states                                     | Dead-end empty screens                                                                                                                                                  |
| `FormFooter` with discard guard              | Footer, header and sheet saves                              | Lost input, mixed labels. **Done:** `FormFooter` for full-screen forms, the sheet `footer` for sheets, `useDiscardGuard` and `DiscardChangesModal` for the discard half |
| `useAddFoodSheet`                            | Three hand-wired `AddFoodModal` call sites                  | Dead or missing rows. **Done** for Home and the diary; the camera sheet cannot be opened and the fixture is a test page                                                 |
| `mealTypeForHour` as the only default        | `inferMealTypeFromTime` and the `'breakfast'` initial state | Wrong-meal logging. **Done** on every screen a person can reach; the unreachable camera sheet and the fixture-only `MealEstimationModal` keep old defaults              |
| One `ExercisePicker`                         | Four pickers                                                | Missing create path. **Done** as `useExercisePicker`, `ExercisePickerBrowse` and `ExercisePickerCreate` for three of them; the library shares the create row            |

**Guards worth adding**

- **Done.** Make `accessibilityLabel` required on `MenuButton`; 27 uses lacked it.
- **Done.** In `AddFoodModal`, draw a row only when its handler is passed, as the scan and AI rows already do.
- **Done.** A source test that fails on a bottom-sheet menu whose only item creates something (`createOnlyMenuGuard.test.ts`).
- **Done.** Add this decision table to `docs/DESIGN.md`.

## Research and sources

### Platform guidance (pages read)

- Apple [tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars.md): use them for navigation, not actions. On iOS 26 they float and may minimise on scroll.
- Apple [toolbars](https://developer.apple.com/design/human-interface-guidelines/toolbars.md): one primary action, on the trailing side. [Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons.md): one or two prominent buttons per view, 44×44pt hit region.
- Apple [steppers](https://developer.apple.com/design/human-interface-guidelines/steppers.md): "Consider pairing a stepper with a text field when large value changes are likely."
- Material [FAB](https://developer.android.com/develop/ui/compose/components/fab): a single, focused, most common action. [FAB menu](https://developer.android.com/develop/ui/compose/components/fab-menu): two to six actions. [App bars](https://developer.android.com/develop/ui/compose/components/app-bars): Expressive favours the docked toolbar over the bottom app bar.
- The m3.material.io guideline pages did not load, so Material claims come from Google's developer docs.

Liquid Glass and M3 Expressive are visual systems. Imitating either would break Musclog's flat, shadow-free language; the placement and sizing advice still applies.

### Usability research (pages read)

- NN/g [contextual menus](https://www.nngroup.com/articles/contextual-menus-guidelines/): not for actions people rely on often; hidden actions are found and used less.
- NN/g [input steppers](https://www.nngroup.com/articles/input-steppers/): "Steppers are not suitable for a large number adjustments."
- NN/g [empty states](https://www.nngroup.com/articles/empty-state-interface-design/): provide direct pathways to populate the area.
- NN/g [icon usability](https://www.nngroup.com/articles/icon-usability/): most icons are ambiguous without a visible label. It does not name "+" as universal.
- Hoober, [Design for Fingers, Touch, and People](https://www.uxmatters.com/mt/archives/2017/07/design-for-fingers-touch-and-people-part-3.php): people prefer the screen centre; accuracy needs about 7mm there and 12mm in corners.

A top-right create button is therefore a reach compromise. It is acceptable for occasional creation, and wrong for frequent logging.

### Other apps

- Hevy: [Add Set](https://www.hevyapp.com/features/workout-set-types/) under each exercise; [Start Empty Workout](https://www.hevyapp.com/features/start-empty-workout/) at the top of the Workout tab (pages read).
- From search summaries only, not opened: [MacroFactor](https://help.macrofactorapp.com/en/articles/215-how-to-log-food-in-macrofactor) and [MyFitnessPal](https://support.myfitnesspal.com/hc/en-us/articles/45246617814669) log through a central "+"; [Cronometer](https://cronometer.com/blog/log-food-fast) adds a "+" per diary group.

## Method and limits

- Source reading plus a web build in headless Chrome at 390×844, light theme, English, imperial demo data. The build was from 10 December, a few commits behind; the later changes were mostly camera and portion flows.
- **Not checked:** iOS or Android devices (keyboard, safe areas, back and swipe gestures, screen readers), large text, other languages, dark themes, widgets, camera and voice screens, onboarding, and sharing or import flows.
- The inventory was done by hand after parallel research agents hit a usage limit. Rarely used creation points may be missing.
- No user testing or analytics informed this. Frequency and priority are judgment calls.
- The fixes were made in the repository on 11 December 2026; the Feature Map pages and `docs/DESIGN.md` were updated with them. The Home "Start workout" link under recent workouts shows only while the Start workout tile is not on Home. The past workouts history offers `Create "{name}"` on a search with no result (not from a single template's history), and the saved-for-later empty state opens the food diary. The meal form compares its ingredient list by content from the state it loaded in, so removing a food and adding it back is no change. A form's discard check still treats a value that was only prefilled as no change.
