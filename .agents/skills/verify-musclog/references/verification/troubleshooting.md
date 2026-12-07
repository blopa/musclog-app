# Troubleshooting a verification run

Symptoms seen while driving Musclog, with the cause and the fix. When a symptom is not here, record what you saw as an `Observed:` note on the feature page and keep going; do not change product code to make a check pass.

## The helper

| Symptom | Cause | Fix |
| --- | --- | --- |
| `doctor` prints `WARN ... STALE` | `dist/` is older than the newest commit touching app source | `npm run screenshots:build`, then `serve` again. A stale build tests code that may no longer exist. |
| `doctor` prints `WARN fixture routes ... missing` | The export came from a build without screenshot mode | Rebuild with `npm run screenshots:build`, not `build-android-web` |
| `doctor` prints `FAIL browser ...` | No Playwright browser is installed | Set `MUSCLOG_CHROMIUM_PATH` to an installed Chrome or Chromium and re-run |
| `serve` says the port "already answers and this tool did not start it" | Another process owns 8765 | Pass `--port N`, or stop the other process; never kill one you did not start |
| `rows <table>` is empty right after a write | LokiJS saves about 500 ms after a change | The helper already waits 1.5 s; wait for the screen to settle first |
| `rows` says nothing for a table you expect | The table name is wrong, or the record was soft-deleted | Names are in `database/schema.ts`; deleted rows (`deleted_at`) are filtered out on purpose |
| The data from an earlier command is gone | `reset` was run, or the profile directory was removed | `seed` again |
| Seeding twice doubles nothing but changes dates | The seed is idempotent per table check, but demo dates are relative to the day of seeding | Reseed from a clean profile for a reproducible run |

## The app on web

| Symptom | Cause | Fix |
| --- | --- | --- |
| A blank page, or an unstyled landing | The route's bundle has not loaded (first visits bundle lazily) | Wait 20 to 60 s on a dev server, a few seconds on an export, then re-check |
| `/app/test/modals` redirects to `/app` | Not a screenshot-mode build | Rebuild with `npm run screenshots:build` |
| The first client-side visit to the food diary stays blank | A known web bug (`AGENTS.md`, voice screenshots): its chunk loads, the second visit draws it | Open the diary once, leave, open it again; a spec that does this carries a comment saying why |
| A text click does nothing or hits the wrong element | react-native-web keeps hidden copies of tab panes and closing sheets | Use `.locator('visible=true')`, `.last()`, a role, or a coordinate for the bottom bar |
| A click lands on nothing after a menu | A menu left a click-intercepting layer | Press Escape or the overlay's Close first |
| Data is gone after a restore test | A restore resets the database on purpose | Restore only inside the throwaway profile |
| A season-gated card is missing (year in review, a holiday offer) | The page's clock is outside the season | `page.clock.setFixedTime(...)` before `goto` |
| AI features fail with a network error | The demo seed's Gemini key is a fake | Install the AI fake from [test-data.md](test-data.md) before navigation |
| The camera shows nothing | A headless browser has no camera | Install the fake camera from [test-data.md](test-data.md) |

## Android

| Symptom | Cause | Fix |
| --- | --- | --- |
| `adb devices` lists nothing | No emulator running, or USB debugging off | Start an AVD, or enable USB debugging and accept the prompt |
| `uiautomator dump` fails | An animation is running | Retry after a second; `dumpUi` in `tests/layoutAudit/android.ts` does four attempts |
| A deep link opens the onboarding | Onboarding is not complete on that install | Finish onboarding first; deep links do not skip it |
| The launcher icon did not change | Android applies it when the app is next backgrounded | Press Home, wait, look again |
| The display looks odd after an interrupted audit | The audit changes size, density and font scale | See the restore commands in [android.md](android.md) |

## The validator and the map

| Symptom | Cause | Fix |
| --- | --- | --- |
| `invalid frontmatter YAML` | An unquoted colon in a `title` or `summary` | Wrap the value in double quotes |
| `references a path that does not exist` | A file moved or was renamed | Update the page; if the file is gone, remove the claim |
| `testId ... not found in source` | The id was invented, or a template literal builds it | List only literal ids that appear in source |
| `index is out of date` | A page's frontmatter changed | `npm run feature-map:index` |
| A changed file is "unmapped" in `feature-map:impact` | No page lists it in `sources` | If a person can see the behaviour, add it to the owning page; if it is internal, say so in the PR declaration |
| `AGENTS.md` too large | The drift test's byte cap | Move detail into `docs/FEATURE_MAP.md` and leave the rule and a pointer |
