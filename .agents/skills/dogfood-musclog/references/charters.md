# Exploratory QA charters

Use these as starting points, not a fixed script. Check the [feature map](../../verify-musclog/references/features/README.md) for the routes and platforms in the build you have. Start each charter with disposable state; say whether you used fixtures, mocks, or real device integrations.

| Journey | Normal path | Try to make it fail | What to check |
| --- | --- | --- | --- |
| First launch and settings | Finish onboarding, switch theme, relaunch. | Back out mid-step; use a narrow viewport and a longer translation; repeat in Plated and flat. | Onboarding resumes sensibly, controls stay reachable, and settings persist. |
| Workouts and Comeback | Start a saved workout, log a set, finish, and reopen history. | Background between sets; use a short Comeback session; archive and restore a separate plan. | No duplicate/lost sets, correct attendance, stable full-session targets, and preserved history. |
| Food, meal prep, and planning | Import a synthetic meal plan, preview it, save it, and adjust a meal ratio. | Cancel before saving; change ratios quickly with motion enabled; compare Plated and flat; change date, go offline, and relaunch. | The preview is readable, budget height stays steady, allocated totals are correct, and planned meals aren't logged as eaten. |
| Dates and timezone | Add a synthetic entry near midnight and reopen that date. | Compare an entry dated across a daylight-saving boundary with one dated today, using a controlled timezone such as Europe/Amsterdam. | The diary date stays correct after save, reopen, and supported import/export. Record how the timezone and clock were set. |
| Sharing and restore | Share a synthetic workout or plan and open it in a separate disposable profile. | Try cancel, repeated import, a receiver missing an exercise, or camera permission denied on a native build. | The preview matches the payload; cancel writes nothing; built-in exercises aren't duplicated. State whether the physical QR transfer ran or only payload import. |
| Native-only surfaces | Pick a supported camera, widget, notification, health, or Bluetooth flow. | Deny and regrant permission; background/relaunch; disconnect and reconnect test hardware where applicable. | Clear recovery and no duplicate writes. If the provider or hardware is missing, mark that portion blocked. |

When an older build lacks a feature, mark it not applicable to that build, rather than failed or passed.
