# Five-part series: the everyday details of tracking food with Musclog

## Series approach

Write five standalone, connected posts in your first-person founder voice. Open the series with your experience of tracking everything you eat for the past three years, then return to that perspective where it helps explain a design choice.

Each post should start with a recognizable food-tracking problem, explain **why it matters**, and show **how Musclog handles it** with practical examples and real screenshots. Give the most distinctive workflows full walkthroughs; group smaller related features into concise sections so the series remains readable.

Use descriptive titles with a shared “Tracking food with Musclog” series label and part number. Each article should work for someone who arrives directly from search, while linking to the other four. Avoid claiming a feature is exclusive to Musclog unless that claim is independently verified; explain the specific problem it solves instead.

## The five posts

### Part 1 — Finding and logging food when life doesn’t happen in order

**Working title:** *The many ways I log food in Musclog — even when I can’t do it right now*

- Open with a shopping or eating-out scenario: photograph a barcode now, then load the saved image and track it later.
- Walk through live barcode scanning, loading a barcode image, entering a barcode manually, searching by name, and finding recent or frequently logged foods.
- Cover custom foods and the available food sources, including downloadable Canadian Nutrient File data and local foods.
- Explain the less obvious paths: quick-track a meal, jot down a note to track later, and use voice to start a search, meal estimate, copy action or camera.
- **Screenshots:** barcode camera and gallery entry, barcode lookup result, search with recent/common foods, custom-food form, and note or voice entry. Capture the saved-barcode-image workflow specifically; existing general camera screenshots do not prove it.

### Part 2 — Fixing a food diary after you’ve started eating

**Working title:** *I ate more, less, or something different: fixing a food diary without starting over*

- Lead with the cereal example: log 40 g, eat it, then add another 17 g using **Increase portion**. Show the added nutrition and before/after totals.
- Explain topping up a single ingredient within a grouped meal, editing a smaller amount, and scaling an entire meal proportionally.
- Cover splitting a food or meal across meals or days, copying and moving entries, bulk selection, merging duplicates, combining foods into a meal, and unpacking one.
- Show copying a previous day and clarify that copied entries add to the destination day.
- **Screenshots:** existing Increase portion menu and typed-amount images, ingredient-level **+**, a split or move sheet, bulk selection, and a before/after diary. Link to the existing dedicated Increase portion post for the full walkthrough.

### Part 3 — Recipes, portions and food saved for later

**Working title:** *Cook once, eat twice: recipes, portions and leftovers in Musclog*

- Start with a big homemade meal: log it, realize you won’t finish it, and save a percentage for later. Explain that the saved share is removed from the current diary and can be tracked when eaten.
- Distinguish **Saved for later** for actual leftovers from **My meals** for reusable recipes.
- Cover creating meals from searched or scanned ingredients, saving and tracking them, duplicating variations, favourites and filters, and generating meals with AI.
- Explain named portions, grams, ounces, servings and supported volume entries using practical examples. Include duplicating foods and portions.
- Cover sharing a recipe or food by link, sending a food, meal or day to another phone, and receiving shared items.
- **Screenshots:** a grouped meal, percentage saved for later with its note, remaining diary entry, saved-for-later list, My Meals, and a named portion. Capture the actual before/after states using demo data.

### Part 4 — Photos, nutrition labels and AI without giving up review

**Working title:** *From a meal photo or nutrition label to a food log I can check*

- Explain when a photo estimate is useful and what it cannot reliably see, such as oil, sauces or food hidden beneath other ingredients.
- Walk through quick and detailed meal-photo flows: gallery or camera, up to five photos, optional context, review and correction before logging. Explain that the first photo is retained with the logged meal.
- Show AI label reading, local OCR before AI where configured, label context and kcal/kJ handling.
- Explain the external ChatGPT/Claude hand-off as a separate path that does not require an in-app AI provider. Show the response being brought back and reviewed.
- Cover coach meal tracking, meal insights and nutrition checks, along with provider and image-capability limitations. Make clear that AI results are estimates and nothing is logged before confirmation.
- **Screenshots:** existing meal-photo draft and context images, label capture and review, external-chatbot instructions and review, and an estimated meal with editable ingredients. Link to the existing multi-photo post.

### Part 5 — Making the numbers useful and keeping the habit manageable

**Working title:** *When food data looks wrong — and what I do with the numbers afterward*

- Open with a packaged food whose reported calories don’t match its macros. Show the warning, inferred value and available correction; cover missing or zero nutrition data and trying another source.
- Explain fibre and total-versus-net carbohydrate handling, additional nutrients and source-provided quality badges. Describe AI plausibility checks and goal-macro mismatch warnings in their specific contexts, without implying every entry is automatically verified.
- Cover daily diary views, meal/time grouping, compact mode, date navigation and optional fasting-day marking.
- Explain manual, calculated, dynamic and weekly calorie/macro targets; safety warnings; check-ins; and optional intuitive tracking.
- Finish with progress charts, nutrition/weight comparisons, weekly review, reminders, widgets, Health Connect/Apple Health syncing, water and supplement prompts, and nutrition-area app lock. Group these as shorter sections.
- **Screenshots:** an actual calorie/macro mismatch warning, food details, diary grouping, goals or weekly review, and nutrition progress. Use existing images only if they accurately show the current interface.

## Writing and screenshot instructions for the agents

- Give each writer one post and the relevant feature-map pages as the source of truth. Have a separate editor review the complete series for coverage, overlap, consistent terminology and links.
- Use the existing English Markdown blog format under `app/(website)/posts/`, with title, date, category, description and tags. Choose publication dates and final slugs consistently when the posts are prepared.
- Use your three-year tracking history as provided. Frame meal scenarios as illustrations unless you have confirmed they actually happened; do not invent personal anecdotes, user testimonials, comparative claims or measured benefits.
- Reuse the existing blog images for portion increases, multi-photo meals and the external chatbot flow where they still match the app. Capture missing screens from the running app with representative demo data, using the repository’s verification and screenshot workflows. Never manufacture a UI screenshot or present a mock as a real capture.
- Place images close to the relevant explanation, with descriptive alt text and useful captions. Check that the values and before/after states agree with the prose.
- Make the existing articles on Increase portion, multiple photos, bringing your own AI, and net versus total carbs optional deeper reading, rather than copying them wholesale.
- Before calling the series complete, cross-check every item in the 70-feature inventory against one of the five articles, verify current labels and platform/provider restrictions, check image paths and internal links, and run the relevant blog rendering checks and formatting checks. The editor should flag any feature that cannot be demonstrated or verified rather than filling the gap with a guess.

## Assumptions

- The series is in English, matching the current blog, and is written for people who log food regularly as well as people considering Musclog.
- Each article is detailed and screenshot-led; supporting features can share a section rather than each receiving a separate walkthrough.
- The immediate deliverable for the future writing agents is five reviewable posts and their image assets in the repository. Publication timing is a separate decision.
