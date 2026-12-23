# Eloq — working notes for Claude

Eloq (eloq-oral.com) is a public-speaking coach: 1-minute speaking challenges scored 0–100, the "Mírame" hologram challenge (camera, on-device eye contact), presentation and interview practice, XP / levels / streaks, and a Premium subscription.

The founders are not developers. **Always answer in Spanish, in plain language**, without jargon. Before long work, say in one line what you are about to do.

## How the app is built

- **Next.js 16 (App Router) + Tailwind v4**, in `src/`. Supabase for accounts and saved practices; OpenAI for transcription and analysis (server routes in `src/app/api/`). Hosted on **Vercel**.
- **iPhone and Android apps are Capacitor 8 shells** (`ios/`, `android/`) that load the live site (`server.url` in `capacitor.config.ts`). So:
  - A change to the website reaches the installed apps as soon as it is deployed — no new store build.
  - A change to native things (plugins in `includePlugins`, permissions, icons, `Info.plist`, `AndroidManifest.xml`) needs `npx cap sync`, a version bump (iOS `CURRENT_PROJECT_VERSION`, Android `versionCode`) and a new upload to the stores.
- **The public website is informative only.** On eloq-oral.com in a normal browser, every app screen (`(app)`, `(auth)` except `/reset-password`, `/welcome`) sends visitors to the home page, which only invites them to download the app (`src/lib/web-mode.ts`, `src/components/web/app-only.tsx`). Share links eloq-oral.com/app and /ig send iPhones to the App Store and Android to Google Play (`src/lib/store-links.ts`, store URLs in `src/lib/store-links-public.ts`). Inside the apps, on Vercel preview links and on localhost everything works as before. The website sells nothing (no Lemon Squeezy in use).
- Texts live in three languages (es, en, fr): `src/lib/i18n/translations.ts`, `src/lib/paywall-copy.ts`, `src/content/legal/*.ts`. Change all three together.

## Checks and deploying

- Before every commit: `./node_modules/.bin/tsc --noEmit -p .` and `./node_modules/.bin/eslint src --quiet` must pass. There is no test suite; check UI changes in a browser (Playwright) when it matters.
- **Pushing to `main` deploys to production on Vercel** (eloq-oral.com). Work on your own branch, check, then merge into `main`. Pull `main` first: two people work on this repository.
- Two founders code here (Paul and Guillermo), each with their own Claude. Work on your own branch and say before merging into `main` if it touches the paywall, sign-in or purchases.
- Secrets (Supabase, OpenAI, Lemon Squeezy, RevenueCat) are Vercel environment variables. Never commit keys, passwords or the Android signing key.

## Rules that must not be broken

- **Hard paywall**: one free practice (`FREE_PRACTICES` in `src/lib/plans.ts`). After it, someone without Premium cannot use the app (`src/components/billing/paywall-gate.tsx`); only Settings stays reachable (account, restore purchases, delete account — Apple requires them).
- **Paywall order** (`src/app/(app)/premium/page.tsx`): all plans first → closing shows the yearly plan's free trial (close button after 3 s) → closing shows "Antes de irte" (weekly plan, parents, reminder tomorrow).
- **Prices are never written in the code.** Every price comes from the store (App Store Connect / Play Console); the website shows none. To change a price, change it there — never add a number to the code, the texts or the legal pages. Three plans: weekly, monthly, yearly (the yearly one has a 3-day free trial, set in the stores). Store product ids: `com.eloqoral.app.premium.weekly` / `.monthly` / `.yearly` (Google Play base plans `semanal` / `mensual` / `anual`). The only exception is `ios/App/Eloq.storekit`, Xcode's local test file, which mirrors the store prices.
- **Purchases** go straight to the stores (`@capgo/native-purchases`); RevenueCat is only used by a build without that plugin (`src/lib/purchases.ts`).
- Never invent testimonials, user counts, ratings or fake countdowns. The score must stay honest (`src/lib/evaluation-guide.ts`); the "Cómo te evalúa Eloq" page does not mention AI.
- Legal texts, the store listings and the app must say the same thing (free practice, trial, data collected, account deletion in Perfil → Ajustes).
- Admin-only tools: `src/lib/admin.ts` (founders' emails, Premium preview switch in Settings) and the store reviewers' demo account (`isReviewAccount`).

## Useful places

- Challenges and XP: `src/lib/challenges.ts`, `src/components/challenges/`
- "Mírame" characters: `src/lib/hologram-characters.ts`
- Home / Retos / Progreso / Perfil: `src/app/(app)/`
- Onboarding and first-run tutorial: `src/lib/onboarding.ts`, `src/components/app/first-run-tutorial.tsx`
