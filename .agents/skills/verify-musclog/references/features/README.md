# Musclog feature map

User-perspective inventory of Musclog: what exists, how a person reaches it, how an agent drives it, how to prove it works, and which source files implement it. Read this index (cheap), open only the feature pages your task touches, and update them in the same change as the code.

- Writing or editing a page: [feature file format](../feature-file-format.md).
- Driving the app: [SKILL.md](../../SKILL.md) and the files in [verification](../verification/).
- Cross-feature flows: [multi-feature journeys](multi-feature-journeys.md).
- Keeping the map true: `npm run check-feature-map`, `npm run feature-map:impact`, and the `maintain-feature-map` skill.

## Index

The block between the markers is generated from page frontmatter by `npm run feature-map:index`; never edit it by hand.

<!-- feature-index:start -->
### Shell, navigation and first run

- [home](home.md): The first screen after onboarding: today's summary card, quick actions, recent activity, heatmaps and reminders that can appear at the top. Also: dashboard, today, summary, quick actions, heatmap, streak.
- [navigation](navigation.md): The bottom bar, its user-chosen shortcuts, the center button, the account menu and how every main screen is reached and left. Also: bottom bar, tabs, menu, back, center button, shortcuts.
- [onboarding](onboarding.md): First-run setup on the landing screen: quick or personalized setup, AI-assisted setup, skipping it, or importing a backup or another phone's data. Also: setup, first run, welcome, get started, import, quick setup, personalized setup.
- [tracking-focus](tracking-focus.md): Pick whether to focus on Workouts, Nutrition, or both so Home, bottom-bar shortcuts, onboarding, and reminders adapt without deleting any history. Also: tracking focus, workouts only, nutrition only, soft hide, presets.
- [whats-new](whats-new.md): A short tour of changes that opens once after an upgrade, can be replayed from Settings, and is driven by version-named release files. Also: changelog, release notes, tour, upgrade, announcement.

### Food and nutrition

- [external-food-log](external-food-log.md): Ask ChatGPT or Claude what you ate, one meal or a whole day, then open the link in Musclog and review it before logging. Also: chatgpt food, claude food, track my day, import meals, food json, open in musclog.
- [food-database](food-database.md): Where foods come from (Open Food Facts, USDA, Musclog, your own) and how each is described: portions, quality badges, fiber-aware carbs, translated built-ins. Also: food search, food library, custom food, portion, serving, barcode, nutri-score, nova, eco-score, usda, open food facts, canadian nutrient file, cnf, health canada.
- [food-diary](food-diary.md): The daily list of everything eaten, grouped by meal or by time, with bulk select, copy and move, and fasting days. Also: calories, macros, log, meals, diary, fasting, copy day, increase portion, add more.
- [food-logging](food-logging.md): Every way to put a food or meal into the diary, from search, barcode, AI photo, a custom food or a ChatGPT/Claude hand-off. Also: track food, add food, log meal, search food, barcode, ai photo, chatgpt food.
- [label-scan](label-scan.md): Read a nutrition label with the camera, live on the phone or with AI, check what was read, and save it as a food. Also: nutrition label, label scan, ai label, ocr, text reader, label reader.
- [meal-prep](meal-prep.md): Track servings from cooked batches, plan cooks and groceries, reserve meals, and review external meal plans without logging them as eaten. Also: meal prep, batch, cook plan, grocery list, meal budget, meal plan, chatgpt, claude.
- [meals](meals.md): Saved meals you build from named sets of foods, logged to the diary in one tap, plus meal groups, save-for-later and AI-estimated meals. Also: meal, saved meal, my meals, combine, save for later, meal group, ai meal.
- [nutrition-goals](nutrition-goals.md): Set daily calorie and macro targets (manual, daily or dynamic from your weight trend), with safety warnings, check-ins and optional intuitive tracking. Also: calorie goal, macros, tdee, targets, deficit, surplus, maintenance, check-in, minimum calories, dynamic goal.
- [smart-camera](smart-camera.md): One camera sheet for barcodes, nutrition labels and AI meal photos, with an opt-in Auto mode that tells them apart, and a gallery pick. Also: camera, barcode, scan, meal photo, ai photo, label scan, gallery, auto, all-in-one.

### Workouts and training

- [cardio](cardio.md): Log a walk or run by distance and time without starting a workout, and see it in history. Also: walk, run, cardio, distance, pace, calories, treadmill.
- [exercise-library](exercise-library.md): Browse, search and open the built-in and custom exercises, with per-exercise units, notes, restrictions and rep ceilings. Also: exercises, catalogue, search, custom exercise, muscles, restrictions.
- [gyms-and-plates](gyms-and-plates.md): Describe the equipment and plate sets of each gym, then use them for the plate calculator and weight steps. Also: gym, equipment, plates, bar weight, plate calculator, weight step.
- [workout-history](workout-history.md): Browse, filter, open, edit and delete finished workouts, and import past training from Strong, Hevy or FitNotes CSV files or pasted text. Also: past workouts, history, past session, import workouts, strong, hevy, fitnotes, csv, undo import, edit workout.
- [workout-library](workout-library.md): Browse, create, edit, archive and schedule saved workouts and workout plans, and start one from the Workouts tab. Also: workouts, templates, routine, plan, weekly plan, rotating plan, schedule, browse templates, chatgpt, claude, export, json.
- [workout-session](workout-session.md): Log sets during a live workout with rest and work timers, automatic starting targets, swaps, warm-ups, and a summary when you finish. Also: log set, live workout, rest timer, reps, weight, finish workout, guided, inline, progression.

### Body, progress and cycle

- [body-metrics](body-metrics.md): Logging and reviewing weight, body fat, height, circumferences and other body measurements, plus the daily mood entry. Also: weight, body fat, measurements, weigh-in, history, mood.
- [comeback-mode](comeback-mode.md): An attendance-based restart after a break from training or food logging, with eased loads, optional short workouts, and weekly check-ins. Also: comeback, restart, break, back after a break, return to training, ease back in, lapse.
- [cycle-tracking](cycle-tracking.md): Private, encrypted record of period dates, daily observations and life context, with optional predictions, reminders, a widget and exports. Also: period, menstrual, cycle, period tracker, ovulation, fertile window, pill reminder.
- [fresh-start](fresh-start.md): A seasonal Home card, from 26 December to the first Monday of January, for picking a weekly workout and food-logging rhythm you can keep. Also: new year, fresh start, resolution, weekly plan, habit, workouts per week, food days, reminder.
- [goals](goals.md): Nutrition targets and exercise goals (a lift's 1RM target or weekly workout consistency), managed in one Goals management sheet. Also: goal, target, 1rm, one rep max, consistency, calories, macros, weight goal, goal wizard.
- [notes](notes.md): Free-text scratchpad for jotting down meals or thoughts, with an optional hand-off to the coach to log the food. Also: scratchpad, jot, memo, track this.
- [profile](profile.md): The Profile tab: name and avatar, current weight, height, body fat and BMI, and the entry points to edit personal info and fitness details. Also: profile, avatar, name, birthday, age, units, fitness details, bmi, account.
- [progress-analytics](progress-analytics.md): One Progress screen of charts and cards for weight, nutrition, workouts, training balance, muscle load and strength over a chosen range. Also: progress, charts, trends, analytics, weight trend, muscle load, strength levels, training balance, training score.
- [weekly-review](weekly-review.md): Once a week, a look back at training and nutrition with a decision for next week's workouts and an apply or keep choice for nutrition targets. Also: weekly review, check-in, recap, training week, next week, targets, lighter week, repeat week.
- [year-in-review](year-in-review.md): A swipeable yearly story of training, food and weight, with an optional share image, offered in December and January. Also: year review, yearly recap, wrapped, year in review, share.

### AI, coach and voice

- [ai-coach](ai-coach.md): Chat with the coach, which answers questions, tracks meals, checks nutrition and analyzes progress through whichever AI provider you set up. Also: coach, chat, loggy, assistant, ask, persona, track meal, memories.
- [ai-providers](ai-providers.md): Choose which AI answers your requests (Musclog Iron, free tier, your own Gemini, OpenAI or Claude key, a local server, or the phone) and tune how it thinks. Also: api key, gemini, openai, claude, provider, thinking, tokenmaxxing, photo quality, ocr, consent, free tier.
- [on-device-ai](on-device-ai.md): Run the coach and meal photo reading on the phone, with Apple Intelligence on iPhone or a model you download, and no data sent out. (android + ios only) Also: offline, private, apple intelligence, download model, smart routing, no internet, local ai.
- [premium](premium.md): Musclog Iron is paid hosted AI with no key to set up, Musclog Cloud the smaller plan without AI; Support Musclog is a one-time badge purchase. (android + ios only; gated) Also: musclog iron, musclog cloud, premium, subscription, plan, upgrade, downgrade, hosted ai, restore purchases, supporter, support musclog, badge.
- [voice-commands](voice-commands.md): Hold the centre button, say what you want, and Musclog turns it into a note, a meal, a weigh-in or a screen to open. Nothing is saved without a tap. Also: voice, speak, dictate, microphone, hold to talk, voice command, voice input.

### Devices, health and sharing

- [devices-bluetooth](devices-bluetooth.md): Pair a WitMotion motion sensor that records how a set moves, and read smart scale weigh-ins over Bluetooth LE. (android + ios only; experimental) Also: bluetooth, sensor, witmotion, motion sensor, smart scale, ble, devices.
- [health-integrations](health-integrations.md): Sync weight, body measurements, steps and nutrition between Musclog and Health Connect (Android) or HealthKit (iOS), with local logs kept as the authority. (android + ios only) Also: health connect, healthkit, apple health, steps, sync, permissions.
- [musclog-cloud](musclog-cloud.md): Opt-in, with Musclog Iron or its own smaller plan: sign in, keep up to three phones in sync, and let an AI app read and log what you allow. (android + ios only; gated) Also: cloud, sync, account, sign in, google, apple, second phone, mcp, chatgpt, claude, open webui, ai app, connector, assistant, delete account.
- [widgets](widgets.md): Seven home screen widgets for nutrition in two widths, camera and food log shortcuts, an activity heatmap, the cycle day and the balance scores. (android + ios only) Also: widget, home screen, launcher, nutrition widget, log food widget, cycle widget, heatmap, balance score widget, shortcut.

### Settings, data and system

- [app-lock](app-lock.md): Asks for fingerprint, face or device PIN before showing the whole app or chosen areas (cycle, workouts, nutrition, progress); native only. (android + ios only) Also: passcode, biometrics, fingerprint, face id, pin, privacy, lock, cycle privacy.
- [appearance](appearance.md): Nine colour themes plus System, plated and background toggles for any theme, Loggy, language and units; theme changes can switch the launcher icon. Also: theme, dark mode, light mode, colours, palette, icon, Loggy, language, units.
- [data-management](data-management.md): Export and restore a full backup, manage local safety backups, import workout history, check storage and clear app data. Also: backup, export, restore, import, csv, strong, hevy, fitnotes, clear data, storage, encryption.
- [notifications](notifications.md): Local reminders for workouts, rest alerts, nutrition, weekly review, cycle and comeback, with quiet hours and a pause. (android + ios only) Also: reminder, alert, rest timer, quiet hours, pause, weekly review reminder.
- [settings](settings.md): The Settings tab: one list that opens units, appearance, notifications, privacy, workouts, food, health, AI, voice, data and help. Also: settings, preferences, options, configuration, units, language, theme.
- [sharing-and-transfer](sharing-and-transfer.md): Share a workout, meal or food day to another phone, send a meal or food as a link, send data with light (Optical Transfer), and open Musclog links. Also: share, send to phone, share link, optical transfer, qr, open link, musclog.app open, game boy.

### Public website

- [website](website.md): The musclog.app site with calculators, exercise library, programs, a settings guide, blog, legal pages and an open-link bridge, in ten languages. (web only) Also: website, musclog.app, seo, calculators, tools, blog, programs, exercise library, guide, settings help, privacy, terms, language.
<!-- feature-index:end -->
