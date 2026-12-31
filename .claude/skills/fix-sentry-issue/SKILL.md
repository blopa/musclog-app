---
name: fix-sentry-issue
description: >-
  Pick ONE Sentry issue from sentry-issues/*/*.json, delete that JSON file as soon as it has been
  read (whatever the outcome), then work out whether it is a real bug, already fixed, or a false
  positive and deal with it, then offer to resolve it in Sentry in the release that has the fix.
  Covers the app (Sentry project "workout") and the Premium Worker ("musclog-premium-worker"). Use
  when asked to "fix a sentry issue", "work through the sentry issues", or "triage sentry-issues".
---

# Fix one Sentry issue

Handle exactly one issue per run, then stop. The user runs the skill again for the next one.

The folder `sentry-issues/` (git-ignored, may hold user data such as location and device models) is
filled by `python3 scripts/fetch_sentry_issues.py` (it needs `SENTRY_DEV_AUTH_TOKEN` in `.env`).
Layout: `sentry-issues/<project>/<SHORT-ID>.json`, each file `{"issue": ..., "latestEvent": ...}`
(issue metadata plus the newest event with stack trace, tags, release and contexts).

## Steps

1. **List and pick.** `find sentry-issues -name '*.json'`. If none, say so and stop.
   Pick any one; prefer one whose latest event has `environment` `production`, then the highest
   `issue.count` (tie: most recent `lastSeen`). Do not ask the user which. Tell them which you
   picked and why in one line.
2. **Read it** with a short `python3 -I` script rather than dumping the whole file: title, culprit,
   count, firstSeen/lastSeen, release, level, tags, exception frames (innermost last), and any
   `contexts`/`context` the code might use. `latestEvent` can be `null`. Never repeat user data (the
   `user` field, which Sentry fills with a location, or anything a message quotes) in commits, docs
   or your summary. Both projects strip events before sending, so do not expect breadcrumbs:
   - **App** (`sentry-init.ts`): of the contexts it keeps the app version and device model, and it
     runs messages through `scrubErrorText` (`[secret]`, `[email]`, `[text]`, `{…}`, cut at 300
     characters). The `context` tag is what the caller passed to `handleError`, and some reports add
     their own tags (`premium_stage`, `premium_failure`).
   - **Worker** (`../musclog-backend/services/premium-worker/src/sentry.ts`): exception messages are blank and there is
     no request. What identifies an event is the exception type, the stack and the tags `route`,
     `status`, `code`, `severity`, `upstream`. For a signal from `src/logReport.ts` the exception
     type is the log event's `code`.

   **Delete the JSON file as soon as you have read it**, before going further:
   `rm sentry-issues/<project>/<SHORT-ID>.json`, only that one file. This is unconditional: it
   happens whatever the verdict turns out to be (a fix, already fixed, a false positive, needs the
   user, or no verdict at all), so it can never be skipped by a later step or left behind by a run
   that stops early. The file is only a local copy: the issue stays open on sentry.io and re-running
   the fetch script brings it back, so nothing is lost. If you need more of its content later, you
   have it from this read; print it before deleting if the first read left something out. Print
   the issue's `shortId`, `permalink` (its subdomain is the Sentry org slug, `werules` today), the
   project slug and the event's `release` tag too: step 7 needs them after the file is gone.
3. **Locate the code** that produced the event. Grep for the `context` or `code` tag first, then the
   message text (without the variable parts and the scrub placeholders) and the function names. The
   `workout` project is the app and website (repo root); `musclog-premium-worker` is
   `../musclog-backend/services/premium-worker/`. Frames may point into a bundle (`index.bundle`, wrangler's
   `index.js`) with line numbers that match no source file.
   Check the event against the code it ran:
   - App releases look like `com.werules.logger@<version>+<build>` (native) or
     `Musclog - Lift, Log, Repeat@<version>` (web). The version may be older than HEAD: find its
     commit with `git log -S'"version": "<version>"' -- package.json` (the oldest hit added it).
   - Worker events may carry no release: compare `firstSeen`/`lastSeen` with the commit dates.
4. **Decide the verdict**, from evidence in the code and git history (`git log -S'<text>'`,
   `git log -- <file>`). `docs/FIXES.md`, `../musclog-backend/docs/PREMIUM_WORKER.md` and code comments are leads to
   check, not proof:
   - **Real bug, not fixed**: fix it (see below).
   - **Already fixed**: a commit after the event's release touches this path and the failing case can
     no longer happen. Name the commit. If you cannot show how the fix covers this exact event, it
     is not "already fixed".
   - **False positive / expected**: the report is a diagnostic or log line, a network failure
     outside our control, something the person can fix themselves (an invalid or exhausted AI key),
     an OS-initiated app end, noise from a development build, etc. Before declaring it, check the
     code to see whether it is reported at too high a level or without need; if reporting it is
     itself the defect (noise), fix the reporting (`sendToSentry: false` on `handleError`, a lower
     level, a filter) rather than just dismissing it. Say plainly when you are not sure.
   - **Needs the user** (mostly Worker signals): a real operational fault with no code fix, such as
     an upstream provider problem, funding or an open breaker. Say what they have to check or do;
     do not do it for them.
5. **If fixing:**
   - Follow `AGENTS.md`, including how to delegate. Work in this checkout on the current branch.
   - Reproduce it with a test that fails first, then fix the root cause, small and in the style of
     the surrounding code. If you cannot reproduce it, say so instead of guessing.
   - Check the platform variants (`.web`, `.ios`, `.android`, `.native` files) and fix every one
     that has the problem.
   - New or changed copy goes into every locale.
   - Keep the privacy promises on what reaches Sentry: tags only, never a reply, prompt, food name,
     path or key; the Worker stays content-free.
   - Record a non-obvious production fix in `docs/FIXES.md`.
   - Validate: the relevant Jest suites, `npm run typecheck`, `npm run lint:eslint`,
     `npx prettier --check` on changed files, and the translation checks when copy changed. For the
     Worker: `npm --prefix ../musclog-backend/services/premium-worker test` and
     `npm --prefix ../musclog-backend/services/premium-worker run typecheck`. Never `npm run lint:all` (it runs
     `git add .`). Say what you ran and what you could not run (a device, iOS).
   - Do not deploy the Worker, release or publish anything. Do not commit unless the user asks.
     Offer a commit message at the end.
6. **Report** in a few lines: issue ID and title, verdict with the evidence (file:line or commit),
   what changed (if anything), what was verified and what was not, and that the file was deleted.
   If you could not reach a verdict (cannot locate the code, need data you lack), say so and why;
   the file is deleted anyway, and the next fetch brings it back.
7. **Offer to close it in Sentry.** End the reply with one question and run nothing until the user
   says yes: resolving changes the team's Sentry project. Closing the issue and creating the Sentry
   release record below are not releasing the app. The `sentry` CLI uses the user's own login
   (`sentry auth status` checks it); read or print no token and run no `sentry auth` command that
   logs in or out. Offer by verdict:
   - **Fixed in this run, or already fixed but not in a shipped build yet**: resolve it in the
     release that will contain the fix. That release has no name until release preparation bumps
     the version, so propose one and let the user correct it: the current version and build from
     `app.json` (`expo.version`, `android.versionCode`), each raised by one, in the event's own
     release format (step 3), such as `com.werules.logger@2.19.16+383`. Say it is a proposal.
   - **Already fixed in a release that has shipped**: resolve it in the first release that contains
     the fix commit (the version bump after the commit, found as in step 3).
   - **False positive or noise with no code change**: offer `sentry issue archive <SHORT-ID>` or a
     plain `sentry issue resolve <SHORT-ID>` (it reopens at the next event) and say which fits.
   - **Worker issue**: it has no app release to name (step 3), so offer a plain resolve.
   - **Needs the user, or no verdict**: offer nothing; the issue stays open.

   After a yes, with `<org>` from the permalink and `<project>` from the issue:
   1. `sentry release view <org>/<version>`. Sentry refuses to resolve in a version it has not seen
      (`Unable to find a release with the given version`), so when it does not exist, say so and
      create it: `sentry release create <org>/<version> --project <project>`. Do not finalize it,
      add a deploy or delete any release.
   2. `sentry issue resolve <SHORT-ID> --in <version>`, and check the output says
      `Resolved in release`.
   3. Report what ran. After creating the release by hand, add that the resolution only holds if
      the shipped build reports exactly that name: when the real version or build differs, run
      step 2 again with the real name once `sentry release list` shows it.

   When a command fails, report the error and give the user the exact commands to run themselves.
   When the user says no, print the commands instead. Change no other issue.

## Notes

- The JSON is always deleted right after it is read (step 2), even when nothing is changed. Never
  keep it "for later" and never delete any other file in `sentry-issues/`.
- The Sentry issue itself stays unresolved on sentry.io until the user says yes to step 7; the fetch
  script never deletes local files, and re-running it will bring back the JSON if the issue is still
  open there.
- Do not touch `.env` or print a Sentry token.
