# Eloq as a native app

The iOS app is a Capacitor shell (`ios/`, `capacitor.config.ts`) that loads the
live site, so every web deploy reaches the app without a new App Store
release. A new release is only needed when native code or plugins change.

## What the app does differently from the website

The site detects the shell before first paint (`nativeInitScript` in
`src/lib/native.ts`) and adds `html.native-app`:

- The marketing landing is skipped; the app opens on its own home screen
  (`/home`) and has its own tab bar. It starts dark; Settings → Appearance
  switches to light or to the device's setting (`ThemeProvider`; the
  StatusBar plugin keeps the clock readable on either).
- The website and the app share the same screens (home, Challenges,
  Progress, Profile, results); a Settings screen (`/settings`: appearance,
  language, daily reminder, vibration, AI permission, legal, help, sign
  out, delete account) holds everything that can be changed. Results open as a summary (`AppResult`) with the full report on
  demand, and recording takes the whole screen (the tab bar hides, see
  `useImmersive`). Shared pieces live in `src/components/app/`.
- A loading screen (`AppIntro`: the logo breathing over the tagline) plays
  once per launch. It takes over from the native launch image, which the
  SplashScreen plugin keeps up until the site has painted it, and it
  carries on across the launch redirect (`/` → `/home`) without restarting.
  The first launch ever goes to `/welcome`: three questions,
  optional account creation and a plan summary. The answers live on the
  device (`src/lib/onboarding.ts`), travel with the sign-up, personalise the
  home screen and can be edited from the profile.
- `.web-only` elements are hidden: web header, Google sign-in and the web
  billing links. Premium is bought through Apple instead (see below).
- No rubber-band scrolling, no text-selection bubbles on the interface, no
  zoom when a field is focused. Add the `selectable` class to text users
  should be able to copy.
- Native features: daily reminder (local notification), haptics, share sheet,
  account deletion from Profile → Settings, and the screen kept on while
  recording (KeepAwake plugin; the browser's Wake Lock where it is missing).
- Recording does not use MediaRecorder for the audio that is transcribed:
  iOS 26's MediaRecorder can truncate or corrupt files. The microphone's
  samples are captured with the Web Audio API and written as 16 kHz WAV
  segments of about a minute (`src/lib/pcm-capture.ts`), transcribed one by
  one (`src/services/transcription.service.ts`). If a transcript comes back
  too short for the speech measured in it, the server retries with the next
  model and keeps the fuller one (`src/services/ai/transcription.ts`).

## Run it on an iPhone (on a Mac with Xcode)

```bash
git pull
npm install
npx cap sync ios
npx cap open ios
```

In Xcode: select the **App** target → *Signing & Capabilities* → choose your
team, plug in the iPhone, press ▶.

## What is in place for App Review

| Guideline | How the app meets it |
|---|---|
| 3.1.1 In-app purchase | Eloq Premium is sold in the app only through Apple in-app purchase (StoreKit, `src/lib/purchases.ts`). The website's Lemon Squeezy checkout is never opened from the app. |
| 3.1.2 Subscriptions | The Premium screen (`/premium`) shows each plan's name, length and price, the auto-renewal note, "Restore purchases" and links to the Terms and the Privacy Policy. |
| 4.2 Minimum functionality | Daily reminder notifications, haptics, native share sheet, offline screen; works without an account. |
| 4.8 Sign in with Apple | Not needed: the app only offers e-mail sign-in (Google is hidden). |
| 5.1.1 Privacy policy | Linked from Profile → Settings, and from sign-up. |
| 5.1.1(v) Account deletion | Profile → Settings → Delete account, with a confirmation step. |
| 5.1.2(i) Third-party AI | Before the first recording the app names OpenAI, says what is sent and asks for permission (`AiConsentSheet`); it can be withdrawn in Profile → Settings. |
| 5.1.1 Purpose strings | Microphone and camera prompts explain why, in English, Spanish and French (`*.lproj/InfoPlist.strings`). |
| Privacy manifest | `ios/App/App/PrivacyInfo.xcprivacy`. |
| Export compliance | `ITSAppUsesNonExemptEncryption = false` in Info.plist. |

## Eloq Premium (in-app purchase)

Three auto-renewable subscriptions, defined in `src/lib/plans.ts`. Their
prices are set only in App Store Connect / Play Console (never in the code):

| Plan | Product ID | Google Play base plan |
|---|---|---|
| Weekly | `com.eloqoral.app.premium.weekly` | `semanal` |
| Monthly | `com.eloqoral.app.premium.monthly` | `mensual` |
| Yearly | `com.eloqoral.app.premium.yearly` | `anual` |

The app asks StoreKit for those three ids (`@capgo/native-purchases`), shows
the prices the App Store returns and keeps the active subscription on the
device (`eloq-premium` in localStorage, refreshed at every launch). It
follows the Apple ID, not the Eloq account, so guests can subscribe and
"Restore purchases" brings it back. A subscription bought on the website
(Lemon Squeezy) is tied to the account and also counts in the app; one
bought in the app does not carry over to the website yet.

Free plan (app and website, guests included): the challenge of the day,
every day, plus 2 more practices of any kind per week
(`FREE_WEEKLY_PRACTICES`). Past that, starting a practice opens the Premium
screen.

**To sell it for real** (needs the paid Apple Developer Program):

1. App Store Connect → *Agreements, Tax, and Banking* → accept the Paid
   Apps agreement and fill in tax and bank details.
2. Your app → *Subscriptions* → create one group, "Eloq Premium", with the
   three products above (exact product ids), each with its price, a display
   name and a description in every language of the app.
3. `npm install && npx cap sync ios`, then build and upload. Submit the
   subscriptions for review together with the app version.

**To try the purchase flow today, without that** (Xcode's local StoreKit
testing, nothing is charged): in Xcode, *File → Add Files to "App"…* →
`ios/App/Eloq.storekit` (no target), then *Product → Scheme → Edit Scheme →
Run → Options → StoreKit Configuration* → `Eloq.storekit`, and run the app
from Xcode. That file was written by hand and has not been opened in Xcode
yet; if Xcode rejects it, create one with *File → New → File → StoreKit
Configuration File* and add the three products above.

## Before submitting to the App Store

- [ ] Apple Developer Program membership (99 $/year).
- [ ] Tested on a real iPhone: sign up, record with the microphone, results,
      "voice + camera" mode, reminder notification, delete account.
- [ ] App Store Connect record for bundle id `com.eloqoral.app` (iPhone only).
- [ ] Screenshots (6.9" iPhone), description, keywords.
- [ ] Privacy Policy URL `https://eloq-oral.com/privacy`, Support URL
      `https://eloq-oral.com/support`.
- [ ] App Privacy answers and review notes below; a demo account.
- [ ] Archive in Xcode (*Product → Archive*) and upload.

### App Privacy answers ("nutrition label")

Tracking: **No**. Data collected:

| Data type | Linked to the user | Purpose |
|---|---|---|
| Contact info → Email address | Yes | App functionality |
| Identifiers → User ID | Yes | App functionality |
| User content → Audio data | No | App functionality |
| User content → Photos or videos (camera frames) | No | App functionality |
| User content → Other user content (transcripts, feedback) | Yes | App functionality |
| Usage data → Product interaction | No | Analytics |
| Diagnostics → Other diagnostic data | No | App functionality |

Keep these, `PrivacyInfo.xcprivacy` and `src/content/legal/privacy.ts` in step.

### Notes for the reviewer (paste into App Review Information)

> Eloq is a speaking coach: you record yourself and get feedback on clarity,
> pace, filler words and structure.
>
> No account is needed to try it: open the app, choose "Communication
> challenges" or "Practice a presentation", allow the microphone and speak
> for 30 seconds. A demo account is provided above if you prefer.
>
> Before the first recording the app asks for permission to send the
> recording to our AI provider (OpenAI) for transcription and analysis; this
> can be withdrawn in Profile → Settings. Recordings are not stored.
>
> Native features: daily practice reminders (local notifications, set in
> Profile → Settings), haptic feedback, the system share sheet and an
> offline screen. Accounts can be deleted in Profile → Settings → Delete
> account.
>
> Eloq Premium (weekly, monthly or yearly auto-renewable subscription) removes
> the free plan's limit of 2 practices per week. It is offered from
> Profile → Go Premium (and when that limit is reached) and bought through
> in-app purchase; no account is needed to subscribe. The challenge of the
> day is always free.

## Not done yet

- Android: no shell yet (`npm i @capacitor/android && npx cap add android`).
- Premium bought in the app is not synced to the Eloq account (it does not
  unlock the website); that needs server-side validation of Apple's signed
  transactions.
- Sign in with Apple: required by Apple if Google sign-in is ever shown in
  the app.
- Push notifications from the server (reminders today are local only).
