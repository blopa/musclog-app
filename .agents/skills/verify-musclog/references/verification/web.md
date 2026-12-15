# Verifying on the web build

The web export is the only target an agent can drive end to end on a laptop with no device: the real app, real services and a real (LokiJS/IndexedDB) database, headless Chromium. It is the default for any feature whose platforms include `web`.

## Setup, once per change

1. Build the export with fixtures included: `npm run screenshots:build` (sets `EXPO_PUBLIC_SCREENSHOT_MODE=1`, writes `dist/`; several minutes). A plain `npm run build-android-web` redirects every `/app/test/*` route to `/app`.
2. Check the setup is worth driving: `node .agents/skills/verify-musclog/scripts/musclog-verify.mjs doctor`. It warns when `dist/` is older than the newest app-source commit (rebuild before judging recent changes), when fixture routes are missing, and when no browser is found. A missing Playwright browser is fixed by pointing `MUSCLOG_CHROMIUM_PATH` at an installed Chrome or Chromium.
3. Serve it: `... musclog-verify.mjs serve` (127.0.0.1:8765, detached; `--port N` to change). It refuses a port it did not start.
4. Load demo data and pass the readiness gate: `... musclog-verify.mjs seed`. It lands on Home and prints the seeded row counts. See [test-data.md](test-data.md) for what is in it.

Helper commands (all from `.agents/skills/verify-musclog/scripts/musclog-verify.mjs`): `doctor`, `serve`, `stop`, `seed`, `shot <route> [name.png]`, `rows <table>`, `run <script.mjs>`, `reset`. Add `--headed` to watch. State, the browser profile and evidence live in `test-results/verify-musclog/` (git-ignored). The profile persists between commands, so the data you seeded is still there for the next one.

## Driving a feature

Use `run` with a script whose default export is `async (app) => {}`. `app` has `page` (a Playwright page, 390x844, `en-US`, reduced motion), `goto(route)`, `rows(table)` (live rows of a table, deleted ones removed), `shot(name)`, `appUrl` and `evidenceDir`.

```js
export default async (app) => {
  await app.goto('/app/notes');
  // open the screen menu, choose "Create new note", type into the form, press "Save note"
  // (labels come from lang/locales/en-us/notes.json; read notes.md for the menu entry)
  const notes = await app.rows('notes');
  await app.shot('notes-after-save.png');
  return notes.length > 0 ? 0 : 1;
};
```

Rules that keep a pass honest:

- Drive the UI the way a person would, then **read the database** for the effect. A screenshot alone does not prove a write.
- Take the visible label from the feature page, which copies it from `lang/locales/en-us/`. Most screens have no testIDs; where a page lists one it exists in source.
- Wait for the screen, not a sleep: a route's first visit bundles lazily and a "Bundling…" state or an empty page just means wait. React-native-web keeps hidden copies of tab panes and closing sheets, so `.first()` or `.last()` on a text match can hit the wrong one: prefer `.locator('visible=true')`, a role, or a coordinate for the bottom bar.
- A menu can leave a click-intercepting layer; press Escape or the overlay's Close before the next step.
- Season-gated UI needs `page.clock.setFixedTime(...)` before navigation. AI, voice and camera need the fakes in [test-data.md](test-data.md) installed before `goto`; their reference implementation is `tests/helpers/voiceFakes.ts` and `tests/screenshot-voice.spec.ts`.
- Change language and theme through Settings, not by editing storage. Russian is the best overflow test; also check 360x640 and a dark theme when the change is visual.

## Cleanup

`... musclog-verify.mjs stop` stops the server this tool started. `reset` deletes the browser profile. Evidence stays in `test-results/verify-musclog/evidence/` for the report and is not committed.

## Faster loop for code you are editing

The static export does not pick up edits. For an edit-and-look loop use the dev server instead: `NODE_OPTIONS=--max-old-space-size=20480 npm run web:app:fast -- --port 8081` as a background task (always this one for app routes: one bundle up front, so pages load in seconds, where the lazy `npm run web` and `web:app` servers compile every route on first visit and ran out of heap after about 15 minutes of page loads), then drive `http://localhost:8081/app/...` with your own Playwright script. The first load takes a minute or two. Do not set `CI=1`. Stop it with `kill $(lsof -ti tcp:8081)`, never `pkill -f "expo start --web"`. Final verification still happens against a fresh export, because dev and export differ (loader paths, the test-route guard).

## Existing suites to reuse before writing new driving code

`npm run screenshots` (main screens and every modal fixture), `npm run layout:audit` (cramped layouts in every locale), `npx playwright test --config playwright.progression.config.ts` (workout progression against `/app/test/progression-flow`), and the `screenshots:*` family. Their helpers (`tests/helpers/screenshotSession.ts`, `tests/layoutAudit/flowKit.ts`) are the supported way to seed, switch theme and navigate.

## What the web build cannot show

No Bluetooth (only the simulated sensor transport), no Health Connect or HealthKit, no widgets, no push notifications, no on-device AI model, no launcher icon switching, no native app lock prompt, and no real camera (the browser's `getUserMedia`, which a headless run fakes). Features limited to those carry `web` only if source gives them a web path; otherwise verify them on [android.md](android.md) or [ios.md](ios.md), or report them as not verified.
