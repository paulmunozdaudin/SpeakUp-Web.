# Eloq as a native app

The iOS app is a Capacitor shell (`ios/`, `capacitor.config.ts`) that loads the
live site, so every web deploy reaches the app without a new App Store
release. A new release is only needed when native code or plugins change.

## What the app does differently from the website

The site detects the shell before first paint (`nativeInitScript` in
`src/lib/native.ts`) and adds `html.native-app`:

- The marketing landing is skipped; the app opens on its own home screen
  (`/home`), has its own tab bar with a record button, and is always dark.
- The main tabs have their own app components, chosen with `useNativeApp()`:
  home, Challenges (`AppChallenges`), Progress (`AppProgress`), Profile
  (`AppProfile`) plus a Settings screen (`/settings`: language, daily
  reminder, vibration, AI permission, legal, help, sign out, delete
  account). Results open as a summary (`AppResult`) with the full report on
  demand, and recording takes the whole screen (the tab bar hides, see
  `useImmersive`). Shared pieces live in `src/components/app/`.
- A loading screen (`AppIntro`: the logo breathing over the tagline) plays
  once per launch. The first launch ever goes to `/welcome`: three questions,
  optional account creation and a plan summary. The answers live on the
  device (`src/lib/onboarding.ts`), travel with the sign-up, personalise the
  home screen and can be edited from the profile.
- `.web-only` elements are hidden: web header, Google sign-in, upgrade and
  billing links (Apple requires in-app purchase for those, so they stay out).
- No rubber-band scrolling, no text-selection bubbles on the interface, no
  zoom when a field is focused. Add the `selectable` class to text users
  should be able to copy.
- Native features: daily reminder (local notification), haptics, share sheet,
  account deletion from Profile → Settings.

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
| 3.1.1 In-app purchase | No prices, upgrade buttons or links to buy inside the app (`.web-only`). |
| 4.2 Minimum functionality | Daily reminder notifications, haptics, native share sheet, offline screen; works without an account. |
| 4.8 Sign in with Apple | Not needed: the app only offers e-mail sign-in (Google is hidden). |
| 5.1.1 Privacy policy | Linked from Profile → Settings, and from sign-up. |
| 5.1.1(v) Account deletion | Profile → Settings → Delete account, with a confirmation step. |
| 5.1.2(i) Third-party AI | Before the first recording the app names OpenAI, says what is sent and asks for permission (`AiConsentSheet`); it can be withdrawn in Profile → Settings. |
| 5.1.1 Purpose strings | Microphone and camera prompts explain why, in English, Spanish and French (`*.lproj/InfoPlist.strings`). |
| Privacy manifest | `ios/App/App/PrivacyInfo.xcprivacy`. |
| Export compliance | `ITSAppUsesNonExemptEncryption = false` in Info.plist. |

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
> The app sells nothing: there are no purchases or links to purchase.

## Not done yet

- Android: no shell yet (`npm i @capacitor/android && npx cap add android`).
- In-app purchases: Pro can't be bought inside the app.
- Sign in with Apple: required by Apple if Google sign-in is ever shown in
  the app.
- Push notifications from the server (reminders today are local only).
