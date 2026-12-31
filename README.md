# Tempo · Make 2027 yours

[Open Tempo](https://tempo-coral-eta.vercel.app/) · Free browser-local planner

A full-year personal planner for New Year resolutions, everyday habits, focused work and sustainable movement. A new year is not a streak contest: start small, plan realistically and return whenever life interrupts.

![Tempo 2027 calendar, fresh generic profile](docs/tempo-2027-preview.png)

## What's inside

- **2027 calendar:** all 365 days across 12 months, with a readable year-at-a-glance and interactive month detail.
- **Resolutions:** editable suggestions, your own goals, quarterly milestones, progress, goal deadline export and full-year schedule (.ics).
- **Daily habits:** check off existing custom habits on any elapsed day in 2027, including after the 90-day fitness plan.
- **Day planning:** tasks, time blocks, focus timer and daily check-in.
- **Fitness:** optional 90-day routine, movement journal and progress insights.
- **Profiles:** multiple local dashboards, light/dark themes, a web installable app and rolling local backup snapshots.

## Run the web application

Prerequisites: Bun and a supported Node runtime.

```sh
bun install --frozen-lockfile
bun run lint
bun run test
bun run build
bun run preview
```

For repeatable browser checks: `bun x playwright install chromium`, then `bun run test:e2e` after the build.

For the Express-backed development server, use `bun run dev`. Deploy the Vite `dist/` output on a static HTTPS host (e.g. Vercel with Vite preset or Cloudflare Pages, build command `bun run build`, output `dist`); the calendar and local journal do not require server-side storage. Optional Express API endpoints support library and backup-metadata operations only when `VITE_ENABLE_SERVER_API=true`; the static deployment uses local operations. The supplied Android project is a separate native prototype, not a verified release.

## Privacy and storage

The public launch starts in the browser-local workspace with generic empty profiles. It is not a cloud account system; local storage is not encryption or a shared-device security boundary. Export JSON for your active dashboard, its logs, daily planner and resolutions; importing creates a new profile instead of overwriting the original. Local rolling snapshots are supplementary. GPS and wellness extras are not included in this profile export; do not rely on a browser cache as your only copy.

The workspace uses one adaptive navigation (desktop rail or phone bottom bar), one Account & settings entry, and a single appearance selector. Page titles and contextual navigation share a compact desktop header; on narrow screens, tabs reflow beneath the title without duplication. Light uses neutral paper surfaces, Graphite uses matte charcoal, and AMOLED uses black backgrounds with accessible elevated panels. AMOLED is a device preference; the shared account theme remains light/dark.

Google/Firebase integration is optional: configure the Firebase project, authorize the exact production domain, deploy and verify the supplied Firestore rules, and validate authorization and account switching before setting VITE_ENABLE_CLOUD_SYNC=true at build time. No Express server is needed for Google authentication or Firestore. Guest data stays on-device unless the user explicitly copies it into their signed-in workspace. Signed-in caches and snapshots use separate per-account storage keys; these browser caches are not encrypted. Check billing before public signup.

Local emulator tests (Java 21, isolated demo project, no live accounts or documents):

    bun x firebase-tools@14.12.0 emulators:exec --project demo-tempo --config firebase.emulator.json --only auth,firestore "node tests/firebase-emulator.mjs"
    bun x firebase-tools@14.12.0 emulators:exec --project demo-tempo --config firebase.emulator.json --only auth,firestore "bun x playwright test --config playwright.cloud.config.ts"

Google Fit CSV import remains available; live fitness integration is not part of Google sign-in.

The exercise tools are for general wellness and logging, not medical diagnosis or individualized treatment. Start with a comfortable routine and seek appropriate guidance if you have symptoms, restrictions or uncertainty.

## New Year launch

[Download the share artwork](public/tempo-social.png) (1200 × 630). All calendar dates are real; no personal data is included.

Open the 2027 calendar, choose an achievable resolution, and begin with one small daily habit. No sign-in is required for the local web experience.
