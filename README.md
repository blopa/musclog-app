<p align="center">
  <img src="screenshots/banner/en-US/banner.png" alt="Musclog: track your workouts and nutrition like a pro" width="100%">
</p>

<h1 align="center">Musclog – Lift, Log, Repeat</h1>

<p align="center">
  <strong>A free, open-source workout and nutrition tracker. No account needed, no ads, works offline.</strong>
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: GPL-3.0" src="https://img.shields.io/badge/license-GPL--3.0-blue"></a>
  <a href="https://github.com/blopa/musclog-app/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/blopa/musclog-app"></a>
  <a href="https://github.com/blopa/musclog-app/tree/musclog-v1"><img alt="In development since 2024" src="https://img.shields.io/badge/since-2024-blue"></a>
  <img alt="React Native + Expo" src="https://img.shields.io/badge/React_Native-Expo-000020">
  <img alt="Platforms: Android, iOS, web" src="https://img.shields.io/badge/platforms-Android%20%7C%20iOS%20%7C%20web-lightgrey">
</p>

<p align="center">
  <a href="https://play.google.com/store/apps/details?id=com.werules.logger"><b>Google Play</b></a> ·
  <a href="https://testflight.apple.com/join/mq3QMSHU"><b>iOS (TestFlight)</b></a> ·
  <a href="https://musclog.app/app"><b>Web demo</b></a> ·
  <a href="https://musclog.app"><b>Website</b></a> ·
  <a href="https://blopa.github.io/musclog-app/"><b>Storybook</b></a>
</p>

<p align="center">
  <img src="screenshots/phone/screenshot-1.png" width="24%" alt="Home">
  <img src="screenshots/phone/screenshot-10.png" width="24%" alt="Logging a workout">
  <img src="screenshots/phone/screenshot-2.png" width="24%" alt="Food diary">
  <img src="screenshots/phone/screenshot-5.png" width="24%" alt="Body metrics and weight trend">
</p>

Musclog logs your lifts and your food in one app. Data lives on your device (sensitive fields are encrypted), it works offline, and you can export it or move it to another phone without a cloud account.

- **Train:** plans, explained progression, plate math, rest timers, weekly review
- **Eat:** food diary, barcode and label scanning, macros, and a calorie target that follows your weight trend
- **Optional:** AI coaching and meal-photo estimates (your own key, a free tier, Musclog Iron, or entirely on your phone), cycle tracking, Health Connect and HealthKit
- **Import:** Strong, Hevy and FitNotes CSV exports
- **Support it, if you like:** three optional one-time purchases add a supporter badge and nothing else

Musclog has been in development since March 2024. The 1.x app was written by hand, and its public history, from when the code went open source in September 2024, is on the [`musclog-v1`](https://github.com/blopa/musclog-app/tree/musclog-v1) branch. 2.x, started in January 2026, is a rewrite built with the help of AI coding tools.

### What leaves your device

Nothing is uploaded to a Musclog server unless you turn on an option that says so. Some features contact third parties only when you use them:

- Food search: independently enable Open Food Facts, USDA, the Canadian Nutrient File (Health Canada, English and French, downloaded once and searched offline), and the Musclog barcode database in Settings → Basic settings. USDA requires an API key in the build (`EXPO_PUBLIC_USDA_API_KEY`); turning all sources off leaves local foods available.
- AI coach and photo analysis: nothing is sent until you choose a provider. Your own Google Gemini, OpenAI or Anthropic Claude key sends requests to that provider; a local or self-hosted server sends them to the address you give; AI on your phone (Apple Intelligence on iOS 26, or a downloaded model) answers on the device and needs the network only for the one-time model download. There is also an opt-in Musclog free tier that forwards requests through OpenRouter to Google AI Studio's free Gemma model (Google may use what is sent to improve its products); it asks for consent before it is turned on. Musclog Iron (formerly Musclog Premium), an optional monthly subscription for a hosted AI allowance (no key needed), sends requests through Musclog's own service and an AI gateway (OpenRouter or Otari) to zero-data-retention providers only, and shows by default on native builds (the `EXPO_PUBLIC_HIDE_PREMIUM_UI=1` EAS variable hides it); everything else in the app stays free.
- Musclog Cloud (built, not released yet): an opt-in part of Musclog Iron. If you turn it on, you sign in with Google or Apple and a copy of your data is kept on Musclog's server, to sync up to three phones and to let ChatGPT or Claude read and log what you allow. Cycle records, photos and API keys are never part of it. The copy is encrypted, but not end to end: the server can read it.
- Supporter purchases: opening the Support Musclog screen, or buying or restoring there, contacts RevenueCat and the app store with an identifier made on the device.
- Crash reports (Sentry): on by default and sent only if the build includes a Sentry DSN; they start with the app, so a crash right after opening it is reported too, and you can turn them off under Settings → Tracking preferences → Privacy & diagnostics ("Anonymous bug report"). A report holds the error and where it happened, the app version and the device model; no name, email, workouts, food or body data.

### Get involved

[Report a bug](https://github.com/blopa/musclog-app/issues/new/choose) · [Request a feature](https://github.com/blopa/musclog-app/issues/new/choose) · [Ask a question](https://github.com/blopa/musclog-app/discussions) · [Contributing](CONTRIBUTING.md)

Licensed under [GPL-3.0](LICENSE). Bundled exercise data is CC0 (free-exercise-db).

---

## Key Features

> See [CURRENT_FEATURES.md](docs/CURRENT_FEATURES.md) for the complete shipped feature list and
> [FUTURE_FEATURES.md](docs/FUTURE_FEATURES.md) for the roadmap.

### 🏋️ Track Workouts

- Log workouts with sets, reps, and weights
- Create and manage custom workout templates and exercises
- Group workouts into named weekly or rotating plans, with multi-plan membership and an Unplanned section
- Browse built-in workout programs, including a five-session cable superset split
- Schedule workouts on a weekly basis with reminders
- Log directly in Inline or Guided views with shared inputs, one-tap completion, and persistent rest timers
- Set per-exercise progression rules, see explained upcoming targets, and undo changes to unfinished sets
- View lifting volume stats and progression over time
- Browse 873 built-in exercises with localized names and instructions, muscle-group categorization, and two-frame technique photos
- **Superset support**: Group exercises with a shared group ID for superset tracking
- **Exercise reordering**: Drag-and-drop reordering of exercises in both active and past workouts
- **Rest timer**: Built-in rest timer with customizable duration and alerts
- **Keep-screen-awake** during active workout sessions

### 📅 Schedule & Plan

- Plan workouts on a weekly basis to ensure consistency
- Receive reminders to stay on track with your goals

### 🍎 Food Tracking & Nutrition

- **Daily Food Logging**: Track meals (breakfast, lunch, dinner, snack) with detailed macro and calorie info
- **Barcode Scanning**: Add foods instantly by scanning product barcodes with your camera
- **Food Search**: Search Open Food Facts, USDA, the Canadian Nutrient File (downloaded once, searched offline), or a local barcode database — configurable per user
- **Custom Foods & Meals**: Create your own food entries and save meal templates for quick access
- **Meal Display**: AI-generated and saved meals are shown as a single item (not individual ingredients) in the food log
- **Micronutrient Tracking**: Track 40+ vitamins and minerals beyond basic macros
- **AI Macro Estimation**: Use AI vision to estimate nutrition from up to five photos of one meal, a description, or a nutrition label; optionally run local OCR before sending to AI. Every estimate opens in a review before anything is saved, and code checks the numbers first (energy against macros, macros against grams, claimed foods against your own foods)
- **Retrospective Logging**: Log meals for past dates
- **Fasting Days**: Optionally mark a no-food day as an intentional fast so it counts as a real 0-calorie day in your TDEE, averages, and streaks — while forgotten (unflagged) empty days are skipped
- **Empirical TDEE**: Calorie needs estimated from logged intake and smoothed trend-weight changes
- **Weekly Review**: Review training and nutrition from Home, Workouts, or Food. Apply explained calorie/macronutrient targets beginning tomorrow, keep current targets, or edit the recommendation. Approved targets stay stable between reviews; Manual and Daily automatic modes remain available.
- **Comeback mode**: After a long break, ease back in with an opt-in four-week ramp: lighter loads and fewer sets for workouts, maintenance-first nutrition, a minimum day that counts, and check-ins instead of guilt.

### 🌙 Menstrual Cycle Tracking

- Track bleeding and symptoms or keep a symptom-only journal; choose your goals, custom symptoms, favorite quick actions and optional daily fields
- Log periods, bleeding, symptoms with severity, pain, energy and shared mood; period deletion has undo, and clearing a daily log explicitly clears that day’s shared mood
- Calendar, period history and cycle-day comparisons with symptom filters; recorded values, missing days and estimates remain distinct
- Next-period estimate as a range with an explained confidence level; overdue periods are stated plainly, and predictions can be hidden
- Optional, off-by-default fertile-window estimate, always labelled as not contraception
- Birth control and life stage change what is shown (for example, no predicted date on a method that suppresses ovulation)
- Patterns drawn only from your own records, with the days behind each one; no phase-based workout prescriptions
- Cycle records are encrypted on the device, with an optional lock, discreet reminders, CSV/JSON exports and an appointment PDF including shared mood
- Encrypted cycle backups and an import preview that merges records with explicit conflict choices; full-app backup and restore remain available from cycle settings
- Unknown-length setup, confirmed long-cycle correction, sparse-history uncertainty and retrospective prediction checks
- Symptoms-only trends/search, custom rating scales, daily-life impact, optional diary presets and quiet pregnancy/loss/surgery/menopause contexts
- Reminders that explain themselves: a range-based period heads-up, optional due-day and neutral "longer than usual" notes, a pack-aware pill reminder, a daily check-in, a pause, three lock-screen wording levels with a live preview, and a delivery check with a test notification
- Restore-first import, external CSV mapping, selected-field file sharing and explicit native cycle health-store imports/exports
- Manual password-protected backup files with restore preview and optional backup reminders; no automatic cloud uploads
- Pause tracking without losing history, or permanently delete all cycle data

### 📈 Progress & Insights

- Visualize fitness progress with charts and graphs
- Track body metrics with a smoothed weight trend, editable scale readings, body fat %, and custom measurements
- Daily and weekly AI-generated insights on workouts and nutrition (at higher thinking levels, code lists every figure the data does not hold and the AI corrects it)
- **Recent training load**: a body map of what you trained this week, and weekly sets per muscle
- **Training balance**: a score out of 100 for how your recent training is spread, with runs and walks counting on top
- **Strength levels** for your main lifts, compared with your body weight
- **Your year in Musclog**: a shareable look back at your year, each December
- **Mood tracking**: Log daily mood and correlate it with calories, workout volume, and days around recorded periods over time

### 🧠 AI Coach

- **Your choice of provider**: Musclog Iron (hosted, no key), the Musclog free tier, AI on your phone (Apple Intelligence, or a downloaded on-device model that can read meal photos), a local or self-hosted server, or your own Google Gemini, OpenAI or Anthropic Claude key. Only one answers at a time, in a fixed order, and Musclog Iron and on-device AI never silently fall back to another provider
- **In-App Chat**: Conversational AI coach for workout and nutrition advice, answered as it is written; it knows today's intake against your targets, your weight trend and your workout, and keeps memories shared across its chats
- **Photo Analysis**: AI-powered food photo and nutrition label analysis; optional local OCR pre-processing
- **Thinking levels**: Off, Medium, High and Tokenmaxxing set how hard the AI thinks and how many requests a job makes. Higher levels read a meal's recipe and confirm its foods against your own, review and fact-check answers, and read labels and imports several times and compare them. There are no tools and no agent loops: the app's code decides every extra request and whether a second answer replaces the first. See [THINKING_LEVELS.md](docs/THINKING_LEVELS.md) for every request each level makes
- **Workout Generation**: AI-generated workout plans tailored to your goals; exercises you restricted are swapped or dropped, and weights come from your own history
- **Bring your own assistant**: build a workout plan, convert one you already have or log food in ChatGPT or Claude and bring it into Musclog with a link, pasted JSON or a file, no AI provider needed; saved workouts and plans export as the same JSON
- **Musclog Cloud** (built, not released yet): an MCP server, so ChatGPT or Claude can log food and weight and answer questions about your diary and workouts, with sync between up to three phones. Opt-in, part of Musclog Iron
- **Custom System Prompts**: Create and toggle multiple context-specific prompts (general, nutrition, exercise)
- **Flexible Config**: Choose model, configure API keys, set insight frequency, control conversation history length and photo quality

### 📝 Notes

- Jot down what you're making ("70g of broccoli", a recipe idea) without committing to a nutrition log
- Latest two notes are highlighted; older ones load in pages, each with edit / duplicate / delete
- **Track this**: hand a note to the AI Coach to turn it into a logged meal when you're ready

### 🔗 Health Integration

- Sync with Google Health Connect (Android) for weight, nutrition, and exercise data
- Sync with Apple HealthKit (iOS) for health and fitness data
- Historical health data import

### 🔄 Import & Export

- Export your full database as an encrypted JSON file (encryption optional, configurable)
- Import data across devices or as a backup, including optical QR transfer directly from the first onboarding screen
- **Bring your history**: import workouts from Strong, Hevy and FitNotes CSV exports; importing again adds nothing, and an import can be undone
- Import the complete Musclog GB cartridge database by scanning its Share Data QR stream on Android, iOS, or web
- Support for JSON format

### 🔒 Privacy & Security

- All data stored locally on-device via WatermelonDB; a copy goes to a server only if you turn on Musclog Cloud
- Sensitive fields (nutrition logs, user metrics) encrypted at rest with AES
- AI features are fully optional — app works offline without them
- **Optical Transfer**: move your whole profile, an individual food, a saved meal, a named meal in
  the nutrition diary, an entire meal section, or a full day of eating using only the two screens —
  one shows a stream of QR codes, the other reads them with its camera. Food, meal and day shares
  preview and save without replacing existing data. Android, iOS, and web work in any combination,
  and Musclog GB can send its whole cartridge database, or one day of its food log, to any of them.
  No internet, cable, account, or third party

---

## Tech Stack

| Layer          | Technology                                                           |
| -------------- | -------------------------------------------------------------------- |
| Framework      | React Native 0.88 + Expo SDK / Router 58                             |
| Language       | TypeScript 6.0                                                       |
| Database       | WatermelonDB 0.28 (SQLite-backed, reactive)                          |
| Styling        | NativeWind 4.2 (Tailwind CSS for React Native)                       |
| Icons          | Lucide React Native                                                  |
| Charts         | Victory Native (Skia)                                                |
| Graphics       | @shopify/react-native-skia                                           |
| AI             | Gemini, OpenAI and Claude SDKs, llama.rn, Apple Intelligence         |
| Camera / OCR   | react-native-vision-camera, Quagga2, ZXing, ML Kit OCR, Tesseract.js |
| Health         | react-native-health-connect (Android)                                |
|                | @kingstinct/react-native-healthkit (iOS)                             |
| Localization   | i18next + react-i18next                                              |
| Animations     | React Native Reanimated 4                                            |
| Widgets        | expo-widgets + Expo UI (Android and iOS)                             |
| Chat UI        | react-native-gifted-chat                                             |
| Validation     | Zod                                                                  |
| Error Tracking | Sentry                                                               |
| Testing        | Jest + React Testing Library + Playwright (web E2E)                  |
| Build          | EAS (Expo Application Services)                                      |

---

## Repository Structure

```
musclog-app/
├── app/
│   ├── app/                    # Product app routes (native + web app)
│   └── (website)/              # Public website and blog routes
├── components/                 # Shared UI, modals, charts, and website components
├── context/                    # Cross-screen React providers
├── database/                   # WatermelonDB schema, models, repositories, and services
├── services/                   # AI, health, notification, and other app services
├── hooks/                      # Reusable reactive hooks
├── utils/                      # Pure and platform-specific utilities
├── data/                       # Generated exercise/food catalogues and wire contracts
├── lang/locales/               # App and website translations
├── gameboy/                    # Musclog GB ROM source and build tools
├── public/                     # Website assets and generated SEO outputs
├── scripts/                    # Build, generation, validation, and maintenance scripts
└── widgets/                    # Android/iOS Nutrition, Smart Camera, Log Food, Activity Heatmap and Cycle widgets
```

---

## Getting Started

### Prerequisites

- Node.js
- npm or yarn
- [Expo CLI](https://docs.expo.dev/get-started/installation/)
- For Android: Android Studio + emulator or physical device
- For iOS: macOS with Xcode

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/blopa/musclog-app.git
cd musclog-app

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.example .env
# Edit .env to add the optional USDA and Sentry keys (see below)

# 4. Start the development server
npm start
```

### Running on a Platform

```bash
npm run android   # Android emulator or device
npm run ios       # iOS simulator (macOS only)
npm run web       # App and website with static rendering
npm run web:app:fast  # App only, with one upfront browser bundle for faster navigation
```

### UI component catalogue

[Open the live Musclog Storybook](https://blopa.github.io/musclog-app/) to explore real components, themes, and device sizes with synthetic data, without installing anything. For local development, run `npm run storybook:web`; see the [Storybook guide](.rnstorybook/README.md) for native previews, controls, and adding stories.

### Environment Variables

Every variable is optional. `.env` holds only the USDA food-search key and the Sentry settings:

```env
# USDA API key (enables the USDA food source)
EXPO_PUBLIC_USDA_API_KEY=your_usda_key

# Sentry error tracking (optional)
EXPO_PUBLIC_SENTRY_DSN=your_sentry_dsn
SENTRY_AUTH_TOKEN=your_sentry_token
```

If you run a local release build and Sentry uploads fail with an auth token error, run:

```bash
npx sentry-cli login
```

AI features are not configured in `.env`. Add your own Gemini, OpenAI or Claude key in the app under AI settings (it is stored encrypted on the device), or turn on the Musclog free tier there.

> For production builds, use [EAS Secrets](https://docs.expo.dev/eas/environment-variables/) instead of committing keys to version control.

### Running Tests

```bash
npm test
```

### Other Scripts

```bash
npm run lint:all                  # ESLint fixes, formatting, prebuild, and typecheck
npm run lint:eslint               # ESLint without the full suite
npm run format                    # Format with Prettier
npm run typecheck                 # TypeScript type checking
npm run check:unused              # Report potentially unused files and exports
npm run check-translations        # Validate used i18n keys
npm run check-locale-consistency  # Validate key parity across locales
npm run screenshots               # Build web and capture Playwright screenshots
npm run screenshots:wrapped       # Build web and capture only "Your year in Musclog"
npm run screenshots:recipes       # Build web and capture only the recipe screens
npm run screenshots:devices       # Build web and capture only the Devices (Bluetooth sensor) screens
npm run start-clear               # Start Expo with a cleared cache
```

The unused-code report uses Knip. It reports candidates, including exported functions, not proof that code is safe to remove: check dynamic imports, platform-specific files, routes, native code, and external consumers before deleting anything. Non-exported functions are covered by ESLint's unused-variable checks. The report includes test references, and the separate services/premium-worker package is outside its scope.

Screenshot runs default to `kinetic-depth`. Select a palette with an environment variable:

```bash
MUSCLOG_SCREENSHOT_THEME=kinetic-light npm run screenshots
# Reuse an existing web build and capture only one device size:
MUSCLOG_SCREENSHOT_THEME=kinetic-shock npm run playwright-runner -- tests/screenshot-automation.spec.ts --project=portrait-6.7
```

Valid themes are `kinetic-depth`, `kinetic-light`, `kinetic-shock`, `kinetic-volt`,
`kinetic-blush`, `kinetic-varia`, `kinetic-scope`, `kinetic-retro`, and `kinetic-retro-light`.
Images are saved under
`screenshots/app-store/<theme>/<device>/` (the Wrapped story goes in its `wrapped/`
subfolder, the recipe screens in `recipes/`; `npm run screenshots:all` runs both suites and the website images). The screenshot suite enables reduced
motion, which disables web confetti for every screen and modal. Screenshot commands
run only the capture suite; SDK compatibility tests remain available separately.
They use `npm run screenshots:build` to enable the modal fixture in the web export.
Normal production builds keep test routes disabled.

---

## Building for Production

Musclog uses [EAS Build](https://docs.expo.dev/build/introduction/) for production builds.

If a local EAS Android build fails during Sentry sourcemap upload, make sure `SENTRY_AUTH_TOKEN` is set or run `npx sentry-cli login` first.

```bash
# Android
npm run build-android             # Production AAB
npm run build-android-apk         # Installable release APK
npm run build-android-preview     # Preview/internal build

# Submit to Google Play
npm run submit-android

# iOS
npm run build-ios                 # Production build
npm run build-ios-preview         # Preview/internal build
npm run submit-ios                # Submit to App Store Connect
```

## Project Documentation

- [AGENTS.md](AGENTS.md): implementation rules and repository invariants
- [CURRENT_FEATURES.md](docs/CURRENT_FEATURES.md): complete shipped feature list
- [FUTURE_FEATURES.md](docs/FUTURE_FEATURES.md): prioritized backlog and scope decisions
- [DESIGN.md](docs/DESIGN.md): visual system and interaction standards
- [FIXES.md](docs/FIXES.md): incidents, workarounds, and regression guardrails
- [RESEARCH.md](docs/RESEARCH.md): consolidated technical and product research
- [sdk-verification.md](docs/sdk-verification.md): widget bundle, web upgrade and signing checks for the Expo SDK

---

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) for setup and the checks to run before a pull request. Bugs and feature requests go through the [issue templates](https://github.com/blopa/musclog-app/issues/new/choose); questions and ideas belong in [GitHub Discussions](https://github.com/blopa/musclog-app/discussions). For larger changes, open an issue first to discuss the approach. Everyone taking part is expected to follow the [Code of Conduct](CODE_OF_CONDUCT.md); security problems go through [SECURITY.md](SECURITY.md).

---

## License

Musclog is licensed under the [GNU General Public License v3.0 or later](LICENSE); see [NOTICE](NOTICE) for the copyright notice.

The bundled exercise data and photos come from [free-exercise-db](https://github.com/yuhonas/free-exercise-db), a public-domain project released under CC0.

**Loggy**, the mascot, is public domain under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/): use him anywhere, for anything, with no attribution. The poses are in [`assets/avatars/loggy-poses`](assets/avatars/loggy-poses) (animated ones in `loggy-animated`, the parts they are built from in `loggy-parts`), and the scope and legal text are in [`assets/avatars/LOGGY_LICENSE.txt`](assets/avatars/LOGGY_LICENSE.txt). The Musclog name and logo are not part of that, and the code that draws him stays under the project's license.

The Google Play phone screenshots are composed with [Open Screenshot Generator](https://github.com/dotnetdreamer/open-screenshot-generator) (MIT).

---

## Resources

- [Musclog Blog](https://musclog.app/en/blog) — statically generated from Markdown, with paginated all-post and category listings, rich prose, and syntax-highlighted code
- [Blog post: How Musclog came to be](https://pablo.gg/en/blog/coding/musclog-leveraging-my-reactjs-experience-to-build-a-react-native-app/)
- [Expo Documentation](https://docs.expo.dev/)
- [WatermelonDB Documentation](https://watermelondb.dev/)
- [NativeWind Documentation](https://www.nativewind.dev/)

SDK verification steps: [docs/sdk-verification.md](docs/sdk-verification.md).
