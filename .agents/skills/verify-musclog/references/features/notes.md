---
id: notes
title: Notes
summary: Free-text scratchpad for jotting down meals or thoughts, with an optional hand-off to the coach to log the food.
area: body
platforms: [android, ios, web]
status: shipped
keywords: [scratchpad, jot, memo, track this]
routes:
  - /app/notes
sources:
  - app/app/(tabs)/notes.tsx
  - components/cards/NoteCard.tsx
  - components/cards/NoteRow.tsx
  - components/cards/noteListItem.ts
  - database/models/Note.ts
  - database/services/NoteService.ts
  - hooks/useNotes.ts
  - utils/noteText.ts
tests:
  - components/__tests__/notesScreenCreateParam.dom.test.tsx
  - database/services/__tests__/NoteService.test.ts
  - hooks/__tests__/useNotes.test.ts
  - utils/__tests__/noteText.test.ts
  - components/modals/__tests__/GenericEditModal.dom.test.tsx
tables: [notes]
related: [ai-coach, voice-commands, navigation]
runtime: [web]
---

# Notes

## Overview

A place to write something down now and decide what to do with it later: "70 g broccoli, 120 g chicken" before you have time to log it, or any other text. Each note has an optional title and a required body. A note can be edited, duplicated, deleted, or sent to the AI coach as a pre-filled "track this meal" message.

## Availability

- Platforms: Android, iOS and web, the same screen on all three.
- No permission, flag or subscription is needed to write notes.
- "Track this" appears only while an AI provider is configured (`isAiConfigured`); the rest works without AI.
- Notes are stored in plaintext in the local database (table `notes`), on purpose, so the list can page in SQL.

## Sub-features

- `create`: new note from the header's "New note" button, or from "Write your first note" while the list is empty.
- `edit`, `duplicate`, `delete`: per-note menu. Delete shows an Undo snackbar that restores the note.
- `latest-and-earlier`: the two newest notes are shown as large cards under "Latest", the rest as rows under "Earlier", with a "Load more" window of 10.
- `track-this`: opens the coach with the note text in the composer and the "track meal" intention armed. Nothing is logged until the person sends the message.
- `voice-add-note`: the voice command `addNote` opens the create form with the spoken text prefilled; nothing is saved until the person taps "Save note" (see [voice-commands](voice-commands.md)).

## User navigation

- Account menu (the user menu sheet opened from the navigation bar) → "Notes". `notes` is one of the destinations a person can also pin to the bottom bar in Settings → Appearance and home → Navigation bar.
- Home → "Add note" quick action opens the screen with the new-note form already open.
- Route: `/app/notes`. `/app/notes?create=1` opens it with the new-note form; closing or saving the form removes the parameter.
- Back leaves to Home (tab back behavior); on web use the browser back button or open another tab.
- Screen readers get a "More options" action on each note, the same as its ⋮ menu button.
- Screen header "New note" button (shown once there is a note) or the empty state's "Write your first note" opens the form. Tapping a note opens its edit form. Each note also has a ⋮ menu button → Edit, Duplicate, Track this, Delete.

## User journeys

1. Create a note. Open Notes → "Write your first note" (empty list) or "New note" → type a body (title optional) → "Save note". The note appears first under "Latest".
2. Empty body. In the form leave the body blank and press "Save note": the form shows "Write something before saving" and nothing is saved.
3. Edit. Note menu → Edit → change text → "Save note". The note keeps its position by creation time. Closing the form (X, Android back, Cancel or Close) after something was changed opens "Discard your changes?" ("What you typed here has not been saved."): "Keep editing" stays, "Discard" closes. An untouched form, or one holding only what was prefilled, closes at once, and saving never asks.
4. Duplicate. Note menu → Duplicate: a copy appears at the top of the list.
5. Delete. Note menu → Delete: the note disappears and a "Note deleted" snackbar with an Undo action shows. Undo brings the note back in its old position. Saving, editing and duplicating show no success snackbar; only failures do.
6. Track this (AI configured). Note menu → Track this: the coach opens with the text prefilled and the track-meal chip armed; the person reviews and sends.
7. Persistence. Create a note, restart the app (or reload on web after about 1 s): the note is still listed.
8. Many notes. With more than 12 notes a "Load more" control extends the list by 10.

## Programmatic interaction

- Route: `/app/notes`. On web the exported page is `dist/app/notes.html`; a fresh browser profile with no data redirects to onboarding, so seed first (see [test data](../verification/test-data.md)).
- There are no `testID` attributes in this screen. Locate controls by accessible name or visible text from `lang/locales/en-us/notes.json`: the create button is named "New note" ("Write your first note" while the list is empty); the form's button is "Save note" and the note menu items are "Edit", "Duplicate", "Track this", "Delete". A note's own ⋮ button is named "More options".
- Read the stored notes from the web database with the `notes` table rows (`readLokiChunks` in `tests/layoutAudit/flowKit.ts`, or `rows notes` in the verification helper).
- Existing automation: `.agents/skills/verify-musclog/scripts/checks/notes.mjs` drives create, empty body, edit, duplicate, delete with Undo and reload against the seeded web build, reading the `notes` table after each step. `tests/layoutAudit/routes.ts` lists the route for the layout audit.

## Verification

- After saving, a card or row with the typed text is visible and the `notes` table has one more live row (`deleted_at` empty) with that body.
- After delete, the row is gone from the screen and the table row has `deleted_at` set (soft delete). After Undo the row is live again (`deleted_at` empty).
- After reload the notes are unchanged.
- With AI not configured, the note menu has no "Track this" item. With AI configured it does, and choosing it opens the coach modal with the note text in the composer.
- Imperial or metric units and language only change labels; the note text is never translated.

## Implementation references

- Screen: `app/app/(tabs)/notes.tsx`.
- Cards: `components/cards/NoteCard.tsx`, `components/cards/NoteRow.tsx`.
- Data: `database/services/NoteService.ts` (`notesQuery` is the one list query), `database/models/Note.ts`, `hooks/useNotes.ts` (uses `observeWithColumns` so in-place edits refresh).
- Text rules: `utils/noteText.ts`.
- Coach hand-off: `useCoach().openCoach({ composerText, intention })` in the screen, intention registry in `components/coach/coachIntentions.ts`.

## Gotchas

- `useNotes` must keep `observeWithColumns`; with `observe` an edited note stays stale (pinned by `hooks/__tests__/useNotes.test.ts`).
- Intended: the note form is `GenericEditModal`, so closing it after typing asks "Discard your changes?"; an untouched form closes at once.
- Never pass `openCoach` directly as an `onPress`: React Native hands it the press event as options.
- Web writes reach IndexedDB about 500 ms later (LokiJS autosave). Wait before reloading or reading the store.
- Notes are not part of any widget and are not mirrored to Health Connect or HealthKit.

## Verification status

- Source: inspected for the screen, service and hook.
- Tests: `NoteService` and `useNotes` unit tests exist; `components/__tests__/notesScreenCreateParam.dom.test.tsx` covers the `create` parameter.
- Runtime: exercised 2026-12-07 on web (the screenshot-mode export with the demo seed): empty-body refusal, create, edit by tapping, Duplicate, Delete with the "Note deleted" snackbar and Undo, and persistence across a reload, each proved from the `notes` table by `.agents/skills/verify-musclog/scripts/checks/notes.mjs`. Not exercised: Track this (needs an AI provider), Load more past 12 notes, Android, iOS.
