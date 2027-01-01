---
id: premium
title: Musclog Iron and Supporter
summary: Musclog Iron is paid hosted AI with no key to set up, Musclog Cloud the smaller plan without AI; Support Musclog is a one-time badge purchase.
area: ai
platforms: [android, ios]
status: gated
keywords: [musclog iron, musclog cloud, premium, subscription, plan, upgrade, downgrade, hosted ai, restore purchases, supporter, support musclog, badge]
gates: [isPremiumUiEnabled, use_hosted_ai]
sources:
  - components/modals/PremiumModal.tsx
  - components/settings/PremiumCard.tsx
  - components/premium/
  - hooks/usePremium.ts
  - hooks/useCloudAiAge.ts
  - services/premium/
  - utils/premium/
  - components/modals/SupporterModal.tsx
  - components/cards/HelpAndFeedbackCard.tsx
  - services/supporter/
  - utils/supporter/
  - constants/supporter.ts
  - constants/premiumPlans.ts
  - app/app/test/premium-harness.tsx
  - app/app/test/premium-harness.web.tsx
tests:
  - hooks/__tests__/usePremium.test.ts
  - components/modals/__tests__/PremiumModal.dom.test.tsx
  - components/settings/__tests__/PremiumCard.dom.test.tsx
  - utils/premium/__tests__/premiumUiFlag.test.ts
  - utils/premium/__tests__/premiumState.test.ts
  - utils/premium/__tests__/harnessGuard.test.ts
  - utils/premium/__tests__/premiumConsent.test.ts
  - services/premium/__tests__/premiumService.test.ts
  - services/supporter/__tests__/supporterService.test.ts
  - utils/supporter/__tests__/supporterAvailability.test.ts
  - services/__tests__/AiService.premiumOff.test.ts
settings: [use_hosted_ai, premium_consent_version]
related: [ai-providers, ai-coach, voice-commands, on-device-ai, whats-new, website, settings, data-management, musclog-cloud]
runtime: []
---

# Musclog Iron and Supporter

## Overview

Musclog Iron is the paid plan for hosted AI. You subscribe in the store, and Musclog runs the AI for you on a monthly allowance, with no API key and no account to set up. The coach, meal logging by text or photo, and workout plans then work without your own key. Iron also includes [Musclog Cloud](musclog-cloud.md), which is the person's choice to turn on. Where the service sells it, Musclog Cloud is also a smaller plan of its own: the sync and the AI app connectors, with no hosted AI. Support Musclog is a separate, optional one-time purchase in three sizes. It only shows a supporter badge and unlocks nothing. The code calls both paid plans "premium"; every word a person reads says "Musclog Iron" or "Musclog Cloud".

## Availability

- Platforms: Musclog Iron is native only (Android and iOS). On web the Iron UI is hidden in production builds: `isPremiumUiEnabledFor` returns true for web only under the development server (`__DEV__`), and the web Premium service answers "not available". The `/premium` website page is a separate, unlisted page (noindex) and is not this feature.
- One flag decides whether the Iron UI shows: `isPremiumUiEnabled()` (`utils/premium/premiumUiFlag.ts`). It is on for native builds unless the EAS environment variable `EXPO_PUBLIC_HIDE_PREMIUM_UI` is `1`. That variable is set only in EAS, never in a build profile or app.json.
- Subscription: needed for Iron and for the Cloud plan. The store account decides it; the app only learns the answer, and the plan, from the Musclog hosted service (see Gotchas).
- The Cloud plan is offered only while the service says it sells it (`cloud_plan` in its config). Until then there is one plan and no picker.
- Age: the hosted AI is for adults 18+. `useCloudAiBlockedForAge` (`hooks/useCloudAiAge.ts`) refuses the purchase and the consent flow for a person under 18, and the modal says so: "{{age}}+" copy from `common.ageGate.cloudAi`.
- Supporter purchases: shown only on Android and iOS (`isSupporterStoreAvailable`). Selling is switched off on iOS release builds (`SUPPORTER_IOS_SELLING_IN_RELEASE` is false), so there the row says "Restore a supporter purchase" instead.
- Experimental identity harness: `app/app/test/premium-harness.tsx` is reachable only in the `premium-harness` EAS build (`EXPO_PUBLIC_PREMIUM_HARNESS=1`). It is a maintainer tool for store sandbox testing, not a feature.

## Sub-features

- `iron-card`: the "Musclog Iron" card in AI providers. Its subtitle shows the state: "Private hosted AI, no key to set up", "You have Musclog Cloud. Musclog Iron adds hosted AI.", "{{pct}}% used · shared by all your devices", "Allowance used up for this period", "Removed from this subscription", or "Musclog Iron is not active".
- `paywall`: `PremiumModal` with the headline "Log faster with AI, nothing to set up", the benefits, a comparison of the free tier and Iron, and one filled button "Subscribe for {{price}} a month" (it reads "Subscribe" when the store price is not known yet).
- `notices`: messages under the card or paywall for states the service reports: "This device was removed from this subscription because many newer devices were added. Restore purchases adds this device again.", "Musclog Iron is no longer active for this subscription.", "Musclog Iron is at capacity until tomorrow (UTC).", "Musclog Iron is unavailable right now. Try again later.", "Musclog Iron is not taking new subscribers right now.", "Musclog Iron isn't available in this store right now." and, near the limit, "You have used most of this period's Musclog Iron allowance." While a request runs the sheet may say "Musclog Iron is still working…" or "Musclog Iron is busy, retrying…".
- `cloud-benefit`: in a build with [Musclog Cloud](musclog-cloud.md), the paywall also names it as a benefit and its subhead mentions it. Without the Cloud address both are absent.
- `plan-picker`: when both plans can be bought, the sheet is titled "Musclog plans" and lists "Musclog Cloud" ("Your phones in sync, and logging from your AI app. No hosted AI.") and "Musclog Iron" ("Everything in Musclog Cloud, plus AI with no key to set up."). The choice changes the headline, the benefits and the price button. The Cloud paywall has no free-versus-Iron comparison.
- `upgrade`: a Cloud subscriber sees the status "Active · shared by all your devices" and "Upgrade to Musclog Iron", with no hosted AI switch or usage bar.
- `downgrade`: an Iron subscriber sees "Switch to Musclog Cloud", which asks first ("Switch to Musclog Cloud?": Iron stays until the paid period ends, then the hosted AI stops). The Cloud price shows when the store gives one.
- `paywall-terms`: the paywall also shows the auto-renew disclosure, Terms and Privacy links, "One subscription and one allowance, shared by all your devices." and "iOS and Android subscriptions are separate."
- `restore`: "Restore purchases" (a quiet button on the paywall) re-enrolls this device after a reinstall or on another phone.
- `use-for-ai`: the switch "Use Musclog Iron for my AI" turns the hosted provider on or off. Turning it on asks for consent first.
- `usage`: the allowance bar (`PremiumUsageBar`) reads "{{pct}}% of this period's allowance used" and "Renews {{date}}"; a warning at 80% ("You have used most of this period's Musclog Iron allowance").
- `manage`: "Manage subscription" opens the store's own subscription page (`manageSubscriptionUrl`: iOS and Android differ).
- `reset`: "Reset Musclog Iron on this device" forgets this device's enrollment and makes a new device key. It does not cancel the subscription.
- `consent`: "Send AI requests to Musclog Iron?" with "Use Musclog Iron" or "Not now". The version is `PREMIUM_CONSENT_VERSION` (6); a changed wording asks again.
- `supporter`: "Support Musclog" with three sizes ("Support with {{price}}"), "Restore purchase", and a switch "Show the badge on the app icon". The badge label is "Supporter".

## User navigation

- Musclog Iron: Settings → AI providers (the AI settings sheet) → the "Musclog Iron" card. The same paywall opens from the AI-not-configured sheet ("Get Musclog Iron" is the call to action there), from onboarding's Musclog AI step (choosing Iron opens the paywall and the step continues once the hosted AI is on), and from the What's new tour (2.17.5 page).
- Supporter: Settings → Help & feedback → "Support Musclog" (Android and iOS only). The sheet is `SupporterModal`.
- Leave the paywall or the sheet with the close control or "Not now". Leaving does not cancel anything in the store.
- Musclog Cloud plan: Settings → Musclog Cloud → "See plans" (it reads "Get Musclog Iron" while the plan is not sold) opens the same sheet on the Cloud plan.
- Route: none of its own. There is no deep link. The website page `/premium` is a pointer for the public, not the app screen.

## User journeys

1. Subscribe. Settings → AI providers → "Musclog Iron" card → "Subscribe for {{price}} a month" (price from the store). Confirm in the store sheet. The card then shows "{{pct}}% used" or "Active · shared by all your devices".
2. Turn on the hosted AI. Open the Iron card to reach the paywall sheet (`PremiumModal`), where the row "Use Musclog Iron for my AI" is; turn it on and accept the consent. The AI then uses Iron for every request until you switch it off.
3. Consent declined. "Not now" leaves the switch off; nothing is sent.
4. Purchase cancelled. The paywall says "Purchase cancelled. Nothing was charged." Nothing changes.
5. Restore after reinstall. Paywall → "Restore purchases". If nothing is found: "No active Musclog Iron subscription was found for this store account."
6. Allowance used up. "This period's Musclog Iron allowance is used up. It renews on {{date}}. Musclog keeps working, and you can use your own key or the free tier." (without a known renewal date the middle sentence is dropped).
7. Offline. "You're offline. Musclog Iron needs a connection to check your subscription."
8. Support Musclog. Settings → Help & feedback → "Support Musclog" → pick a size → purchase. The badge "Supporter" appears when the store confirms it.
9. Restore a supporter purchase. The same sheet → "Restore purchase" → "Your supporter badge is back."
10. Under 18. The paywall shows the age notice and does not offer the purchase.
11. Buy the Cloud plan. Plan picker → "Musclog Cloud" → subscribe. No consent question for the hosted AI follows, and the hosted switch stays off.
12. Change plan. A Cloud subscriber upgrades to Iron from the same sheet and is asked the hosted AI consent; an Iron subscriber switches to Cloud and keeps Iron until the paid period ends.

## Programmatic interaction

- No `testID` values are set on the Iron or Supporter screens. Locate controls by visible text: "Musclog Iron", "Subscribe", "Restore purchases", "Manage subscription", "Support Musclog", "Restore purchase".
- No real account, real RevenueCat key, real store purchase or real Musclog Iron key can be used for verification. Do not try to buy or restore in a store.
- Without an account, use the development fixtures: the modals fixture `/app/test/modals` renders `PremiumModal` and takes a `PremiumFixtureContext` state from `components/premium/premiumFixtureStates.ts`. That route is guarded in production (`app/app/test/_layout.tsx`); it is open only in development and screenshot builds.
- The `/app/test/premium-harness` route needs the premium-harness build and a store sandbox. Do not use it for ordinary verification.
- Existing automation: `tests/screenshot-premium.spec.ts` (`npm run screenshots` covers the paywall with fixtures; the sandbox matrix is in `../musclog-backend/docs/PREMIUM_WORKER.md`).

## Verification

- Iron is off on web and when `EXPO_PUBLIC_HIDE_PREMIUM_UI=1`: the card and paywall are absent, and the AI providers list has no Musclog Iron entry.
- With the fixture in the paywall state, the price button and the usage line match the fixture text. No purchase or network call is made.
- The fixtures "Cloud Plan" and "Both Plans" show the Cloud subscriber's sheet and the plan picker.
- With a Cloud subscription the hosted provider refuses a request as a missing subscription; it never sends it elsewhere.
- Turning the hosted switch on writes `use_hosted_ai` in `settings` and, after consent, `premium_consent_version`. Turning it off writes `use_hosted_ai` back to false.
- With the hosted switch on but no active subscription, a request does not silently go to another provider (`docs/PREMIUM_APP.md`). `Observed:` I did not run this path, so the exact message is not confirmed.
- Supporter: the badge changes only after the store confirms a purchase. It must not change Iron's state, and the app icon switch asks before changing.
- Unit coverage: the flag (`premiumUiFlag.test.ts`), status and failure mapping (`premiumState.test.ts`), the harness guard (`harnessGuard.test.ts`), consent versions (`premiumConsent.test.ts`), the Iron service and its store (`premiumService.test.ts`), the Supporter service (`supporterService.test.ts`), availability (`supporterAvailability.test.ts`), and the hosted-off AI path (`AiService.premiumOff.test.ts`). None of them makes a real purchase or calls the Worker.

## Implementation references

- Paywall and card: `components/modals/PremiumModal.tsx`, `components/settings/PremiumCard.tsx`, `components/premium/PremiumUsageBar.tsx`, `components/premium/PremiumPaywall.tsx`, `components/premium/premiumNotices.ts`.
- State and hook: `hooks/usePremium.ts` (`enabled` comes from `isPremiumUiEnabled()`), `utils/premium/premiumState.ts` (`derivePremiumStatus`: removed, then not enrolled, then the last status the Worker answered), `utils/premium/premiumUiState.ts`.
- Service: `services/premium/premiumService.ts` (native), `premiumActions.ts` (subscribe, restore, reset), `revenueCat.ts` (store SDK, loaded lazily), `deviceKeyStore.ts`, `premiumLocalState.ts`.
- Plans: `utils/premium/premiumState.ts` (`PremiumPlan`), `constants/premiumPlans.ts` (`PLAN_TRAITS`: store product, hosted AI, copy keys), `services/premium/revenueCat.ts` (`findPlanPackage`, the Android plan change). Rules: `docs/PREMIUM_APP.md` → Two plans.
- Consent and age: `utils/premium/premiumConsent.ts`, `hooks/useCloudAiAge.ts`, `services/aiAccess.ts`.
- Supporter: `components/modals/SupporterModal.tsx`, `services/supporter/supporterActions.ts`, `services/supporter/supporterService.ts`, `utils/supporter/supporterAvailability.ts`, `constants/supporter.ts`, entry `components/cards/HelpAndFeedbackCard.tsx`.
- Harness: `app/app/test/premium-harness.tsx`, `utils/premium/harnessGuard.ts`.
- Maintainer references: `docs/PREMIUM_APP.md`, `../musclog-backend/docs/PREMIUM_WORKER.md`, `../musclog-backend/docs/plans/musclog-premium.md`.

## Gotchas

- Intended: the status shown is what the Musclog service last answered, never the store SDK's own customer info. A purchase the service has not confirmed shows "Your purchase is still being confirmed."
- Intended: there is no silent fallback to another AI provider, because the data recipient would change. The opt-in "AI fallback" setting in AI behavior is a separate, visible choice.
- Intended: Supporter buys give a badge and nothing else. They never change Iron's state, and Iron's offering and allowlist are unaffected.
- Intended: "Reset Musclog Iron on this device" does not cancel the subscription; the store does that.
- Observed: the iOS release Supporter selling switch is off by default (`SUPPORTER_IOS_SELLING_IN_RELEASE`); until the sandbox gate in `../musclog-backend/docs/PREMIUM_WORKER.md` passes, Supporter purchases are not shippable.
- Never describe Iron as a rank, level or tier. The paywall says "Musclog Iron" in every locale.
- `Observed:` the paywall says "zero data retention" for Iron's providers. That claim depends on the Worker's request rules (`zdr: true`, documented in `AGENTS.md`); I did not verify the Worker in this page.

## Verification status

- Source: inspected for the flag, paywall, card, hook, services, consent, age gate, Supporter sheet and the harness guard.
- Tests: unit and DOM tests exist for the flag, state, consent, services and the paywall; no test performs a store purchase, and none calls the Worker or a real provider.
- Runtime: not exercised.
