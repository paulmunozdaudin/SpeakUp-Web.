# Eloq as a native app

The iOS app is a Capacitor shell (`ios/`, `capacitor.config.ts`) that loads the
live site, so every web deploy reaches the app without a new App Store
release. A new release is only needed when native code or plugins change.

## What the app does differently from the website

The site detects the shell before first paint (`nativeInitScript` in
`src/lib/native.ts`) and adds `html.native-app`:

- The marketing landing is skipped; the app opens on `/practice`.
- `.web-only` elements are hidden: web header, Google sign-in, upgrade and
  billing links (Apple requires in-app purchase for those, so they stay out).
- No rubber-band scrolling, no text-selection bubbles on the interface, no
  zoom when a field is focused. Add the `selectable` class to text users
  should be able to copy.
- Native features: daily reminder (local notification), haptics, share sheet,
  account deletion from the profile.

## Run it on an iPhone (on a Mac with Xcode)

```bash
git pull
npm install
npx cap sync ios
npx cap open ios
```

In Xcode: select the **App** target → *Signing & Capabilities* → choose your
team, plug in the iPhone, press ▶.

## Before submitting to the App Store

- [ ] Apple Developer Program membership (99 $/year).
- [ ] The app-mode code is live on eloq-oral.com (it ships with the website).
- [ ] Tested on a real iPhone: sign up, record with the microphone, results,
      reminder notification, delete account.
- [ ] App Store Connect record for bundle id `com.eloqoral.app`, with
      screenshots, description, privacy answers and a demo account for review.
- [ ] Archive in Xcode (*Product → Archive*) and upload.

`ios/App/App/PrivacyInfo.xcprivacy` declares what the app collects; keep it
and the App Store privacy answers in step with `src/content/legal/privacy.ts`.

## Not done yet

- Android: no shell yet (`npm i @capacitor/android && npx cap add android`).
- In-app purchases: Pro can't be bought inside the app.
- Sign in with Apple: required by Apple if Google sign-in is ever shown in
  the app.
- Push notifications from the server (reminders today are local only).
