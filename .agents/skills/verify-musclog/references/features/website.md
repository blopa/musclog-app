---
id: website
title: Public website
summary: The musclog.app site with calculators, exercise library, programs, a settings guide, blog, legal pages and an open-link bridge, in ten languages.
area: website
platforms: [web]
status: shipped
keywords: [website, musclog.app, seo, calculators, tools, blog, programs, exercise library, guide, settings help, privacy, terms, language]
gates: []
routes:
  - /
  - /faq
  - /guide
  - /guide/find-your-way
  - /guide/general-settings
  - /guide/training-settings
  - /guide/food-and-health-settings
  - /guide/ai-and-voice-settings
  - /guide/data-settings
  - /download
  - /exercises
  - /tools
  - /tools/one-rep-max
  - /tools/workout-builder
  - /programs
  - /alternatives
  - /blog
  - /privacy
  - /terms
  - /contact
  - /open
  - /premium
sources:
  - app/app/open.tsx
  - components/website/websiteRoutes.json
  - components/website/localeRoutes.js
  - components/website/tools/toolsRegistry.ts
  - components/website/programRoutes.js
  - components/website/programs/programsModel.ts
  - components/website/blogRoutes.js
  - utils/blogPosts.server.ts
  - utils/blogMarkdownLinks.ts
  - components/website/alternatives/competitors.ts
  - components/website/WebsiteWrapper.web.tsx
  - components/website/WebsitePreferences.tsx
  - components/website/retroSkinCss.ts
  - components/website/SiteBackground.tsx
  - components/website/siteBackground.ts
  - utils/webDisplayFont.ts
  - public/images/themes/*.webp
  - components/website/useWebsiteHref.ts
  - components/website/websiteMetadata.ts
  - components/website/exerciseSearchParam.ts
  - scripts/generate-web-seo-files.js
  - scripts/generate-program-pdfs.js
  - scripts/stamp-sitemap-lastmod.js
  - app/(website)/_layout.web.tsx
  - app/(website)/[locale]/index.web.tsx
  - app/(website)/[locale]/tools/index.web.tsx
  - app/(website)/en/tools/workout-builder.web.tsx
  - components/website/WorkoutBuilderEditor.tsx
  - components/website/WorkoutBuilderHandoff.tsx
  - components/website/workoutBuilder/
  - components/website/tools/workoutBuilderModel.ts
  - utils/workoutBuilder/
  - app/(website)/[locale]/programs/index.web.tsx
  - app/(website)/[locale]/programs/[slug].web.tsx
  - app/(website)/[locale]/exercises.web.tsx
  - app/(website)/[locale]/faq.web.tsx
  - app/(website)/[locale]/guide/
  - components/website/guide/
  - constants/settingsMenu.ts
  - scripts/generate-guide-images.js
  - app/(website)/[locale]/premium.web.tsx
  - app/(website)/open.web.tsx
  - app/(website)/en/blog/index.web.tsx
  - app/(website)/[locale]/progress.web.tsx
  - utils/websiteAnalytics.web.ts
  - scripts/blog-posts-due.js
  - .github/workflows/deploy-website.yml
  - scripts/rename-node-modules-assets.js
  - scripts/split-large-web-chunks.js
  - scripts/check-pages-deploy.js
  - public/_headers
  - public/_redirects
  - public/404.html
tests:
  - components/website/__tests__/
  - components/website/guide/__tests__/
  - utils/workoutBuilder/__tests__/
  - components/website/tools/__tests__/
  - components/website/programs/__tests__/
  - components/website/alternatives/__tests__/
  - components/__tests__/deslopGuards.test.ts
  - scripts/__tests__/stampSitemapLastmod.test.ts
  - scripts/__tests__/generateProgramPdfs.test.ts
  - utils/__tests__/blogRoutes.test.ts
  - utils/__tests__/blogPosts.server.test.ts
  - utils/__tests__/blogMarkdownLinks.test.ts
  - scripts/__tests__/generate-web-seo-files.test.ts
  - scripts/__tests__/blogPostsDue.test.ts
  - utils/__tests__/websiteAnalyticsGtag.test.ts
related: [premium, sharing-and-transfer, exercise-library, workout-library, appearance, settings, notes, musclog-cloud]
runtime: [web]
---

# Public website

## Overview

The Musclog website is a static, free-to-read site for people who are looking for a workout or food tracker, a lifting calculator or a training program. It explains the app, offers free calculators and printable logs, lists exercises and programs, publishes a blog and gives the legal pages (privacy, terms, contact). It shares one Expo Router project with the app, but its pages live under `app/(website)/` and render on web only. Visitors use it to decide whether to download Musclog, and to get something useful without installing anything.

## Availability

- Platforms: web only. Files under `app/(website)/` with a `.web.tsx` sibling are the real pages; the unsuffixed `.tsx` files are native stubs or redirects and are never shown.
- No account, permission or subscription is needed to read the site.
- Every public page lives under a language prefix (`/en/…`, `/es/…`, `/nl/…`, `/pt-br/…`, `/ru/…`, `/de/…`, `/fr/…`, `/it/…`, `/pl/…`, `/tr/…`). Home is `/en`. Exceptions: `/open` and `/test` are never prefixed (`locales: "none"`), and `/blog` and `/tools/workout-builder` are English only (`locales: "en"`).
- The `/premium` page is unlisted and `noindex` until launch (`robots` in `websiteRoutes.json`).
- Analytics only run after the visitor accepts the cookie banner (`AnalyticsConsent`).
- Dev server: `npm run web:site` or `web:site:fast` (one up-front bundle; static rendering stays on, since SPA mode breaks the blog's loaders) (website only, `/app` routes absent) or `npm run web` (app and website together). For app routes always use `npm run web:app:fast` instead (one up-front bundle; the lazy `web` and `web:app` servers ran out of heap).

## Sub-features

- `home`: hero, screenshot showcase, feature grid (`#features`), a paragraph about Loggy, themes and a call to action.
- `features`: the homepage feature grid and the header link to it.
- `download`: Google Play and TestFlight store buttons.
- `faq`, `contact`, `privacy`, `terms`: static copy pages. The FAQ's General category explains that Musclog is pronounced “Muscle Log” and tells the story behind the name. The privacy policy and the terms each have a Musclog Cloud section in every build, because they must be published before the feature is; the FAQ answer and the `/premium` section about it appear only when the site is built with `EXPO_PUBLIC_CLOUD_BASE_URL` (see [musclog-cloud](musclog-cloud.md)).
- `exercises`: the exercise library. `/exercises?q=<name>` opens already searching.
- `guide`: `/guide` with a search box and the Settings screen as a list, `/guide/find-your-way` (common tasks and two numbered pictures of Home and Food) and five pages that explain each setting. Its text is `lang/locales/*/websiteGuide.json`; which screens each page holds and their order come from `constants/settingsMenu.ts`, and their rows from `components/website/guide/pages/`.
- `programs`: fifteen bundled workout programs, one page each at `/programs/<slug>`. Push Pull Legs and Upper/Lower 4-day end with a link to their English blog guide (`PROGRAM_GUIDE_POSTS` in `programRoutes.js`). Bro Split, PHUL and Arnold Split also carry a who-it-is-for, week, progression and FAQ section (with FAQ structured data) and a list of related programs (`about` in `websitePrograms.json`, `PROGRAM_RELATED`). Push Pull Legs also has a "Print it" section with two download links, the program as a PDF in A4 and US Letter (`PROGRAM_PDF_SLUGS`): one page per workout and four blank weight columns, drawn per language by `scripts/generate-program-pdfs.js` into the git-ignored `public/downloads/programs/` on every `npm run web` and `npm run build-android-web`.
- `tools`: calculators and printable logs under `/tools/<slug>`.
- `workout-builder`: a public English editor for single workouts, weekly plans or rotating plans. It is a `tools` page (the standard tool layout, with the store buttons under it) whose route is English only. Drafts auto-save to the current browser and transfer by QR, a downloadable looping QR GIF or a compatible workout file without a Musclog account. Loads are typed in the kg or lb choice shared with the calculators.
- `alternatives`: comparison pages for Strong, Hevy and MyFitnessPal, each with dated source links.
- `blog`: English-only articles, with category, tag and pagination listings.
- `open`: the bridge page that forwards an `open#…` link to the app.
- `progress`: a browser-only import of a Musclog JSON export.
- `gameboy`, `rep-marker`, `calculator`: standalone pages with their own registry entries.

## User navigation

- Header: Features, Progress, Calculator, Exercises, Game Boy, Alternatives, Blog, Download, and Language (the `WebsitePreferences` control). Below the large breakpoint these collapse into a `Menu` button (`MobileMenu`), with full-width icon-and-chevron rows of at least 48 CSS pixels, a current-page highlight, a separate Preferences button, and a vertically scrollable panel with store downloads.
- Guide: the `Guide` link is in the mobile menu and the footer (not in the wide desktop header), and the FAQ header links to it.
- Footer: Guide, Privacy Policy, Terms, Github, Contact, License. The footer carries only secondary and legal links.
- Home hero: a link labelled "Open web demo" (`website.landing.demoButton`) goes to `/app`, the in-browser app preview, and runs the demo-start analytics tag.
- Language: `WebsitePreferences` lists the ten languages as real links to the same page in each language and remembers the choice in `musclog_lang`.
- Tools index: `/tools` lists the tools that exist in the page's language, grouped as strength, training and nutrition. Only the English training list includes the Workout Builder.

## User journeys

1. Read about the app: open `/en` (or the language link), scroll the feature grid and the screenshots, press Download.
2. Use a calculator: `/en/tools`, pick a tool such as "One-Rep Max Calculator", type numbers. Weights can be typed in kg or lb; the choice is kept in the browser only.
3. Print a log: `/en/tools/workout-log-template` or `/en/tools/nutrition-log-template` links to the generated PDFs and spreadsheets in `public/downloads/`.
4. Search an exercise: `/en/exercises?q=squat` opens the library with "squat" already in the search box.
5. Read a program: `/en/programs`, pick one, read its exercises; each exercise name links back into the library search. "Open in Musclog" shows the workout plan review without AI attribution; nothing is saved until you confirm. On `/en/programs/push-pull-legs`, "Print it" links to the PDF in A4 and US Letter.
6. Compare apps: `/en/alternatives` then one competitor page. Each fact row links to its source and carries a checked-on date.
7. Read the blog: `/en/blog`, then a category at `/en/blog/category/<key>`, a tag at `/en/blog/tag/<slug>`, or page 2 at `/en/blog/page/2`. Posts are English only, with no translated copy. A post dated after today (UTC) does not exist yet: it has no page, listing, tag, category or sitemap entry until the first build on or after its date.
8. Switch language: open the language picker and choose another language. The page reloads in that language at its own URL. On the blog, the switch changes only the chrome and shows a short English-only notice.
9. Open a shared plan: a link such as `https://musclog.app/open#workout=…` is handed to the bridge page, which counts down and then opens the app (or shows a button when the browser refuses the launch). The same page offers "Open in the web app", which opens the payload in the web app at `/app/open#…`.
10. Accept or reject cookies: the banner appears once; Reject keeps analytics off.
11. Turn the site Retro style on: press Preferences in the header (inside the menu on a narrow screen), open the Theme tab and pick "Retro Dark" or "Retro Light". Outlines, hard shadows, cut corners and the italic headings appear at once, with the app's faint background pattern (grain, zigzags, triangles, arcs and dots, repeating across wide windows) behind the page, and `<html>` carries `data-skin="memphis"`; both themes share that skin, and the browser tab icon changes to the chosen theme's (see [appearance](appearance.md)). A first visit with no stored theme shows Scope with Plated style and the background pattern on (`data-skin="plated"`); any other theme draws `plated` with Plated style on and `flat`, the plain site, with it off. The home hero screenshot and the themes section's preview follow the current theme, including Retro Light; a theme picked in the preview stays until the site theme changes. Scope with Plated style shows the plated Home capture from the phone slides; every other combination shows the theme's capture in its own default style. The two side phones of the hero are grayscale under any theme but Scope.
12. Find a setting: open `/en/guide`, type a word such as "quiet hours" and follow the result to the entry on its page.

## Programmatic interaction

- Routes resolve against `components/website/websiteRoutes.json`. Paths are literal, for example `/en/tools/one-rep-max`. The website has no `testID` attributes in the pages listed here; locate controls by visible text from `lang/locales/en-us/website.json` (for example "Open web demo", "Download now", "Menu").
- Automation: none drives the website end to end in this repository.
- Static export for inspection: `npm run build-android-web` writes `dist/`, including `dist/en/…` and the unprefixed copies (`dist/tools/…`).

## Verification

- Structure: `npm run build-android-web` must finish. It runs the export, then `localize-web-exports` (which fails when a language home page is missing), then `write-unprefixed-pages`, `flatten-web-indexes`, `rename-node-modules-assets` (which moves `assets/node_modules` to `assets/vendor`, because Cloudflare Pages does not upload node_modules paths) and `split-large-web-chunks`, which cuts any script over 20 MiB into parts (Cloudflare Pages allows 25 MiB per file) and adds their script tags to every page.
- SEO files: `public/robots.txt`, `public/sitemap.xml` and `public/llms.txt` are generated on every `npm run web` and `npm run build-android-web`. Never edit them. The sitemap lists only prefixed URLs, one `<url>` per language with `xhtml:link` alternates.
- `<lastmod>` exists only on the deployed sitemap, never in `public/sitemap.xml`. After the export, `deploy-website.yml` runs `scripts/stamp-sitemap-lastmod.js`, which fingerprints each built page (title, meta description and `<main>` text; header, footer, markup, scripts and asset names do not count) and compares it with `https://musclog.app/sitemap-lastmod.json`, the manifest of the published build. A changed or new page gets the deploy date, an unchanged one keeps its date, and a page whose change date is unknown gets none, so the first deploy dates nothing. If the manifest cannot be read the deploy goes on without dates and starts over next time. Changing what is fingerprinted needs a new `FINGERPRINT_VERSION`, or every page would be dated at once.
- Locale copy: `npm run check-translations` lists missing or unused keys. Website `*Key` strings in JSON are read by the scanner.
- Guards: `components/website/__tests__/` (for example `websiteHrefs.test.ts` fails on a hard-coded internal link, `localeRoutes.test.ts` fails when a `[locale]` page lacks `generateStaticParams`, `WebsitePreferences.test.ts` pins the language picker), `components/website/tools/__tests__/toolPages.test.ts` (every tool has a route, SEO strings and copy in all ten locales) and `components/__tests__/deslopGuards.test.ts` ("Website: no decorative layers").
- Visible result: a page loads with its own language's text; the `<html lang>` matches the prefix after the export.
- Calculators: a tool's number changes when an input changes and matches the app's own formula, because each model imports the app's function (see the Implementation references).
- Print logs: the committed files in `public/downloads/` must match `npm run generate-workout-log` and `npm run generate-nutrition-log` output.

## Implementation references

- Route registry: `components/website/websiteRoutes.json` (fixed routes, `locales`, `robots`, `llms`). Locale rules: `components/website/localeRoutes.js`.
- Tools: `components/website/tools/toolsRegistry.ts` lists twelve tools: `one-rep-max`, `plate-calculator`, `strength-level`, `warm-up-calculator`, `rpe-chart`, `protein-calculator`, `calorie-deficit`, `net-carbs`, `progressive-overload-calculator`, `deload-calculator`, `workout-log-template`, `nutrition-log-template`. Models are `components/website/tools/*Model.ts`; shared layout is `ToolLayout.tsx`.
- Programs: `components/website/programRoutes.js` maps the fifteen bundled templates to URL slugs; `programsModel.ts` joins them with the catalogue.
- Competitors: `components/website/alternatives/competitors.ts` (Strong, Hevy, MyFitnessPal).
- Blog routing: `components/website/blogRoutes.js`, with `components/website/blogConfig.json` for the page size.
- Links: `components/website/useWebsiteHref.ts` turns `href('/tools')` into the public URL in the current language.
- Language picker and header: `components/website/WebsitePreferences.tsx`, `components/website/WebsiteWrapper.web.tsx`.
- Metadata: `components/website/websiteMetadata.ts` (`metadataForPage`, canonical and `hreflang`).
- Exercise search: `components/website/exerciseSearchParam.ts`.
- Layout shell: `app/(website)/_layout.web.tsx` (language read from the address, forwarding of old addresses in development).
- Plated and Retro skins on the website: `components/website/retroSkinCss.ts` (inlined by `app/+html.tsx`) styles the `site-*` classes; `data-skin` is set before paint by the script `utils/themePrepaint.ts` configures, and then by `context/ThemeContext.tsx`. The background pattern (`SiteBackground`, coloured by per-theme CSS variables from `siteBackgroundCss`) and the Rubik heading face (a static `@font-face` from `utils/webDisplayFont.ts`, file in `public/fonts/`) are in the static HTML: `data-background` is set before paint the same way, and the pre-paint script preloads the font for skins that use it, so neither waits for the bundle. To prove it, block the `.bundle` request in the browser and reload: the pattern and the italic headings are still there.
- Open bridge: `app/(website)/open.web.tsx`.

## Gotchas

- Intended: an unprefixed address such as `/tools/one-rep-max` serves the English page and rewrites its own URL to `/en/…` (`scripts/write-unprefixed-pages.js`). Never link to an unprefixed address or list one in the sitemap.
- Intended: the blog is the exception on the live site: `public/_redirects` answers `/blog…` with a 301 to `/en/blog…` (Cloudflare Pages only, so no local server does it), and an unprefixed link written in a post is rendered with `/en`.
- Intended: internal links must go through `useWebsiteHref()`. A hard-coded `href` fails `websiteHrefs.test.ts`.
- Intended: a stored language preference never redirects a prefixed address. Only an unprefixed address reads it.
- Intended: a post dated in the future is hidden by `isBlogPostPublished` (`components/website/blogRoutes.js`) in the loader and the sitemap generator, and the daily 00:10 UTC run of `deploy-website.yml` builds only when a post carries today's date; the development server shows scheduled posts for preview.
- Intended: the site is published to Cloudflare Pages by `deploy-website.yml`, and only from `main`; `public/404.html` is the 404 page (without one, Pages answers every unknown URL with the home page and a 200).
- Intended: package assets (the icon font, the navigation images) are served from `/assets/vendor/...`, never `/assets/node_modules/...`, which Cloudflare Pages does not upload.
- Intended: `/premium` is noindex until launch and is not linked from the navigation.
- Intended: the website's own components have no decorative backgrounds, glows or gradient surfaces; `deslopGuards.test.ts` holds that at zero. Hard shadows come from the shared skin stylesheet (the plated and Retro skins), squiggles sit only on the home hero and closing block, and the background pattern is the app's, behind every page while Background pattern is on.
- Intended: the homepage carries no invented statistics or testimonials.
- Intended: the "Print it" section renders only for a slug in `PROGRAM_PDF_SLUGS`, and `generateProgramPdfs.test.ts` fails when a registered program lacks a file for any language or size, so the page never links a PDF the build did not draw.
- Intended: a link to another website page is a plain anchor, not expo-router's `Link`, so the page paints at once.
- Intended: every setting and Settings row is described in the guide; `components/website/guide/__tests__/settingsGuide.test.ts` fails when one is missing (rule: `docs/DESIGN.md`, Where a setting goes). The guide describes the app in the same commit, so the website can run ahead of the released app.
- Intended: the guide's two pictures are copied from the Google Play captures into the git-ignored `public/images/guide/`; a language without its own capture shows the English one.
- Observed: the Home hero's "Open web demo" link goes to `/app`, but no app route file for the bare `/app` address was found; I could not confirm where it resolves. Check in a browser before relying on it.
- Observed: the blog's language switch shows an English-only notice rather than changing the post language; this is by design, but the notice is transient.
- Observed: `programRoutes.js` and `blogRoutes.js` are read by the SEO generator outside the bundle, so renaming a program slug or blog URL shape changes the sitemap and must be followed by `npm run web` to regenerate the SEO files.
- Intended: the theme picker in `WebsitePreferences.tsx` goes through `changeThemeAnimated`, which adds a `theme-transitioning` class to `<html>` for about 400 ms so colours ease rather than snap (`platework/src/transition/themeTransition.web.ts`).

## Verification status

- Source: inspected for the registries, the layout shell, the home page link, the tools, programs and competitor data.
- Tests: the guards in `components/website/__tests__/`, `components/website/tools/__tests__/` and `components/__tests__/deslopGuards.test.ts` exist, and `scripts/__tests__/generateProgramPdfs.test.ts` pins the program PDFs; no test drives the pages in a browser. The generated PDFs were rasterised and looked at (English, Russian, Turkish, German), the program page's download section was not opened in a browser.
- Runtime: 2026-12-12, selected Retro Light in website preferences on a fresh web export and verified the checked radio and `data-skin="memphis"` with the selected theme id through reload.
