---
id: musclog-cloud
title: Musclog Cloud
summary: "Opt-in, with Musclog Iron or its own smaller plan: sign in, keep up to three phones in sync, and let an AI app read and log what you allow."
area: integrations
platforms: [android, ios]
status: gated
keywords: [cloud, sync, account, sign in, google, apple, second phone, mcp, chatgpt, claude, open webui, ai app, connector, assistant, delete account]
gates: [EXPO_PUBLIC_CLOUD_BASE_URL, isPremiumUiEnabled]
sources:
  - components/modals/CloudSettingsModal.tsx
  - components/cloud/
  - hooks/useCloudAccount.ts
  - hooks/useConnectWindow.ts
  - hooks/useCloudDates.ts
  - hooks/useCloudLink.ts
  - hooks/useCloudState.ts
  - hooks/useCloudSummary.ts
  - hooks/boot/useCloudSync.ts
  - services/cloud/
  - utils/cloud/
  - utils/cloudConnections.ts
  - utils/rows/
  - database/portableRows.ts
  - database/quietWrites.ts
  - public/cloud-link.html
tests:
  - components/modals/__tests__/CloudSettingsModal.dom.test.tsx
  - hooks/__tests__/useCloudLink.test.ts
  - hooks/__tests__/useConnectWindow.test.ts
  - services/cloud/__tests__/
  - utils/cloud/__tests__/
  - utils/rows/__tests__/
  - components/website/__tests__/cloudDisclosure.test.ts
tables: [cloud_rows]
related: [premium, settings, data-management, sharing-and-transfer, external-food-log, health-integrations, whats-new, website]
runtime: []
---

# Musclog Cloud

## Overview

Musclog keeps everything on the phone. Musclog Cloud is the opt-in exception, included in Musclog Iron and also sold on its own as a smaller plan: a person signs in with Google or Apple, a copy of their data is kept on Musclog's server, up to three phones stay in step, and they can connect an AI app that supports MCP, such as Claude, ChatGPT or Open WebUI. They can then write "I had two eggs" there and find it in the diary, or ask how their week went. Nobody who leaves it off sends anything.

## Availability

- Platforms: Android and iOS. The web versions (`services/cloud/cloudAccount.web.ts`, `cloudSync.web.ts`) only answer a made-up account for development.
- **Dark until launch.** `isCloudAvailable()` (`services/cloud/cloudAvailability.ts`) is true only when the build has `EXPO_PUBLIC_CLOUD_BASE_URL` and the Iron UI is on. Without it there is no Settings row, no paywall benefit, no What's new page, no website section and no request.
- Subscription: making an account takes an active Musclog Iron or Musclog Cloud subscription, and one covers all of its phones. A phone without its own sees "See plans" ("See Musclog Iron" while the Cloud plan is not sold) and, under it, "I already use Musclog Cloud", which only signs in to an account that exists. When the account's last subscription ends, syncing and assistants stop, and the server copy is deleted 30 days later. Moving between the two plans keeps the account.
- Age: 18 or older (`useCloudAiBlockedForAge`), like all cloud AI. The consent asks for it too.
- Room: the server takes a limited number of accounts. When it is full, the screen says so before anything is sent.
- Never copied: cycle records, photos, AI keys, app lock and notification settings, how the app looks on this phone.

## Sub-features

- `row`: Settings → "Musclog Cloud", with "Sync your phones, and log from your AI app", "Syncing…", "Synced {{date}}" or "Paused, because your subscription has ended".
- `intro`: what goes to the server, what stays, who can read it, what happens when you stop, which plan it comes with, and "Turn on Musclog Cloud" (without a subscription: "See plans" or "See Musclog Iron", and "I already use Musclog Cloud").
- `consent`: "Keep a copy on our server?" with "I agree" and "Not now". Its version is stored with each phone.
- `consent-update`: when the notice changes, a connected phone stops syncing and shows "Review" in the account panel (the Settings row says it too) until the person agrees again. The server refuses an older agreement as well, and pauses assistants.
- `update-needed`: a phone whose app is too old to know the new notice shows "Update Musclog" and stops syncing; it asks the server again once each launch.
- `sign-in`: the phone's browser sheet opens Musclog's own page with Google and Apple.
- `phone-limit`: with three phones connected, choose the one this phone replaces.
- `status`: "Combining your data…", "Up to date", "The rest follows tomorrow", "Your cloud storage is full" or "Your subscription has ended", and "Sync now".
- `assistants` ("AI apps"): "Connect an app", then the address to paste into the AI app; what is connected, each with its name and web address, and "Disconnect".
- `phones`, `sign-in-methods`: remove a phone; add the other sign-in after confirming with the current one; remove an added one (not the one the account was made with).
- `new-access`: a notice in the modal and on the Settings row after another phone added a sign-in method or an assistant.
- `turn-off`, `delete`: stop on this phone and keep the copy, or delete the copy and the account.
- `delete-on-the-web`: `/delete-account` on the Cloud Worker, for somebody without the app.
- `assistant-tools`: `find_food`, `log_food`, `log_weight`, `get_day`, `get_summary`, `get_workouts`, `update_entry`, `delete_entry`.

## User navigation

- Settings → "Musclog Cloud", the first row of the Data group, above Backups and data. Also from the What's new page of its release ("See Musclog Cloud") and named as a benefit on the Musclog Iron paywall.
- Leave with the header's back button. A sync goes on in the background.
- An AI app is connected in two steps. In Musclog, "Connect an app" opens ten minutes for one app and shows the address. A web app other than Claude or ChatGPT needs its own web address typed in the field above that button first; without it Musclog's page names the address and refuses. In the AI app the person adds it as a custom connector, signs in on Musclog's page and ticks food, body weight or workouts.
- No route of its own. The sign-in ends on a page with a link to `https://musclog.app/cloud-link`, which the browser sheet hands back to the app (iOS 17.4 or newer). `public/cloud-link.html` is what shows if the system opens it in a browser instead.

## User journeys

1. Turn it on. Settings → "Musclog Cloud" → "Turn on Musclog Cloud" → read → "I agree" → sign in. "Connecting this phone…", then "Combining your data…", then "Up to date".
2. Change your mind. "Not now", or closing the browser sheet, sends nothing and leaves the screen as it was.
3. Second phone. The same steps with the same sign-in; without its own subscription, start from "I already use Musclog Cloud". Both histories are combined; for the profile and preferences the account's version wins. A sign-in with no account says so and creates nothing.
4. Fourth phone. "You have 3 phones connected" → "Replace" next to one. That phone stops syncing and keeps its data.
5. Wrong sign-in. "Your subscription already has a Musclog Cloud account. Sign in with Apple instead."
6. Connect an AI app. Settings → "Musclog Cloud" → "Connect an app" → "Copy address" → add it in the AI app → sign in → tick → "Connect". The app appears in the list and the address is put away. Without the tap, or after ten minutes, Musclog's page says to start in Musclog first.
7. Log from an assistant. "I had two eggs" there; with the app open a message says "Your assistant added 1 food." with Undo. A closed app has it the next time it opens.
8. Offline. Logging works as always. Changes are sent once there is a connection.
9. Disconnect an assistant, remove a phone or turn it off: each asks first and says what stays.
10. Delete. "Delete my cloud data" → "Delete" → "Your cloud data was deleted." Phones keep everything. The subscription goes on.
11. Restoring a backup, importing a 1.x backup or clearing app data turns Musclog Cloud off on that phone, so old data cannot overwrite newer data.

## Programmatic interaction

- No `testID` values. Use the visible text above.
- Without a server or an account: on the web, set localStorage `musclog_cloud_simulation` to `off`, `on`, `lapsed`, `paused`, `outdated`, `phoneLimit`, `otherSignIn` or `noAccount` before loading, in a development or screenshot build. The Settings row and the whole modal then work against made-up answers.
- `/app/test/modals` has "Open Cloud Modal (Off)" and buttons for the other states, "No Iron" among them. The layout audit covers them (`tests/layoutAudit/routes.ts`).
- The Worker runs locally with `npm --prefix ../musclog-backend/services/cloud-worker run dev` (`../musclog-backend/docs/CLOUD_WORKER.md`). Never drive a real account, store or provider.

- Intended: the assistant tools `get_day`, `get_summary`, `log_food` and `update_entry` use the same food day as the app (`day_start_minutes`, see [food diary](food-diary.md)): food before the day start belongs to the previous day.

## Verification

- In a normal build without the address the Settings row is absent and no request goes out.
- With the simulation `off`: intro → consent → about a second later the account panel. `phoneLimit` and `otherSignIn` show their two answers after consent.
- In the app's database, `cloud_rows` has one row for each entry that has been synced; it is empty while Cloud is off.
- Two phones against the real Worker code, with offline edits, deletes, moved entries and duplicate weigh-ins: `../musclog-backend/tests/with-app/twoPhones.integration.test.ts` (`npm run backend -- test:with-app`). The same file checks that no cycle data, key or photo is in any request.
- What an assistant logs gives the same totals as the app: `../musclog-backend/tests/with-app/assistantEntries.integration.test.ts`.
- The Worker (sign-in, limits, deletion, consent page, tools): `../musclog-backend/services/cloud-worker/test/`.

## Implementation references

- Screen: `components/modals/CloudSettingsModal.tsx`, `components/cloud/`, `hooks/useCloudLink.ts`, entry `app/app/(tabs)/settings.tsx`.
- Engine: `services/cloud/cloudSync.ts` (when), `syncRun.ts` (one run), `inbox.ts` (what arrives), `outbox.ts` (what is sent), `ledger.ts` (what was sent before), `settle.ts` (things there may be only one of), `leaveCloud.ts`.
- What syncs: `utils/cloud/syncedTables.ts` and `utils/cloud/syncedSettings.ts` classify every table and setting. A new one without an answer fails a test.
- Server: `../musclog-backend/services/cloud-worker/src/`, with `sync/`, `identity/`, `assistants/` and `maintenance.ts`.
- Documents: `../musclog-backend/docs/CLOUD_PLAN.md` (decisions, launch checklist), `../musclog-backend/docs/CLOUD_WORKER.md` (runbook).

## Gotchas

- Intended: the copy is encrypted with a key Musclog holds. It is not end-to-end encrypted, and the copy says so everywhere.
- Intended: what an assistant logs is saved without a review in the app, because the person confirmed it in the chat. It is the one exception to the rule that imported data is reviewed first.
- Intended: an entry with a value that cannot be right (too long, nested too deep, a negative number, a date before 1900) stays on the phone, together with what it belongs to: one wrong set keeps the whole workout home, and everything else goes on syncing. It is sent again as soon as any part of that workout or meal changes. A food or exercise is sent without the wrong detail instead. The same goes for what arrives.
- Intended: the server checks once more with the same rules. It stores the rest of the upload and names what it refused, so the phone never repeats one upload forever.
- Intended: a workout is sent once it is finished, so another phone never shows half a session.
- Intended: calories a watch or phone counted stay on that phone. With Cloud on, the steps of a finished day never go down.
- Intended: only one phone copies assistant entries to Apple Health or Health Connect, so they are not counted twice. The server picks it.
- Intended: notes, coach chats and AI memories are copied as written, also when they mention the cycle. The consent says so.
- Intended: there is no list of allowed apps. The tap in Musclog is what lets one in, and the name an app gives itself is shown beside the address it uses, which it cannot make up.
- Intended: the address of an app on another computer must be https.
- Observed: some AI apps allow custom connectors only on paid plans.

## Verification status

- Source: inspected while it was built (2026-12-31): modal, engine, Worker, website and store texts.
- Tests: Worker, engine with two simulated phones, modal, sign-in flow and legal copy. Not covered: real phones, the system browser sheet, Google and Apple themselves, Apple Health and Health Connect with two phones.
- Runtime: not exercised.
