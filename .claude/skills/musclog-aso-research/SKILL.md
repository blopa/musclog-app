---
name: musclog-aso-research
description: >-
  App store optimization (ASO) research for Musclog on Google Play and the App Store. Collects public
  storefront data (search ranks as proxies, autocomplete, competitor listings, reviews), first-party Play and
  App Store data when configured, and the repo's own listing files through the `aso:*` scripts of `musclog-promotions`, then turns it into
  ranked, evidence-backed proposals: keywords to target, title/subtitle/short description/keyword-field
  rewrites, competitor moves, listing experiments (A/B tests, custom product pages), and a review of whether
  earlier listing changes worked. Use when the user asks "how is Musclog doing on the app stores", which
  keywords to target, what competitors changed, to optimize the Play or App Store listing, to plan an A/B
  test, or whether a previous listing change worked. For website SEO, Search Console or GA4 use
  musclog-online-presence-research instead.
---

# musclog-aso-research

This skill lives in the private `musclog-promotions` repository, next to this one. This file only hands the work over.

1. Read `../musclog-promotions/.claude/skills/musclog-aso-research/SKILL.md` and follow it. Run its commands from `../musclog-promotions`.
2. If `../musclog-promotions` is not there, tell the user and stop. Do not rebuild the skill or its tooling here: this repository is public.
