# Tachles for Android

The Android part of the Tachles app, the work tool of Tachles IT Services. It holds no data and no business code: it opens the web app at https://tachles-app.web.app and adds what a browser cannot do.

- **Location during a shift**, also with the screen off, with a notice that stays visible.
- **Messages** about a new job or a change, also when the app is closed. The web app decides what to send, Firebase delivers it.
- **Updates itself.** The web app updates like every website. When this Android part changes, the web app offers "Update now", and the app downloads the new APK and opens the install window.
- **Works without internet** after the first time, because the web app keeps itself on the phone.

Install it from https://tachles-app.web.app/android

## Release a new version

1. Raise `versionCode` in `android/app/build.gradle` and push to `main`.
2. The workflow installs an older version on a virtual phone, checks that it opens with and without internet and that it updates itself, then signs the APK and releases it as `v<number>`.
3. When the release is out, raise `ANDROID` in `src/update.js` of the web app. Every phone then offers the update.

The signing key is the repository secret `TACHLES_KEY`: the password, a space, and the PKCS12 file in base64. Without this key nobody can update the installed apps, so keep a copy in a safe place. `signature.txt` is the public fingerprint of it.

## Work on it

Needs Node 24, Java 21, the Android SDK and `npm i -g playwright@1`. `npm ci`, then `test/apks.sh` builds two test versions, and `NODE_PATH=$(npm root -g) npm run test:phone` tests them on a running emulator.
