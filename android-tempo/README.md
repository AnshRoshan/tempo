# Tempo · Native Android (Kotlin + Jetpack Compose)

This folder contains the native **Kotlin + Jetpack Compose + Material 3** Android project for **Tempo**, an existing prototype targeting the same Firebase project and Firestore schema as the web app. Cross-device native sync is not verified yet.

> Note: This AI Studio environment runs a web (React/Vite) container without the Android SDK, Gradle, or Flutter installed, so this Kotlin project has **not** been compiled or tested inside the container. Open this folder in **Android Studio** to build and install the APK on your phone.

## Recommended path for 2027

Keep the currently deployed React/Vite PWA as the web application. For an Android-first native build, extend this existing Kotlin + Jetpack Compose prototype rather than rewriting the web app in Flutter. Native Compose provides direct access to Android APIs including Health Connect, while Firebase Auth and Firestore can share the verified existing account and named-database model. Flutter is a reasonable alternative if iOS becomes an equal priority, but would mean a second full UI implementation today.

Release gates:

1. Install the Android SDK/JDK toolchain and add a pinned Gradle wrapper; compile and test a demo-project build first. This checkout does not yet contain the wrapper or an Android Firebase config.
2. Port the current 365-day calendar, daily tasks, resolutions, wellness and three visual themes from the web app; use one adaptive navigation and one account entry point.
3. Reuse the existing named Firestore database and owner-only rules only after native mock-account sign-out and account-isolation tests. Preserve guest data; never implicitly upload it or display another account's cached records.
4. Register the Android package and its signing certificate in Firebase only when an actual test build is ready; verify Google Credential Manager sign-in on a phone. Do not publish or claim store readiness from a debug build.
5. Add Health Connect as an opt-in integration with explicit, minimal device permissions and a manual CSV fallback. Google sign-in alone doesn't grant health data access.
6. Verify permissions, backup behavior, offline/online recovery, accessibility, battery usage and release signing on a real device before distributing an APK or Play build.

## Setup in Android Studio (5 minutes)

1. **Open the project**: Launch **Android Studio** (Koala / Ladybug or newer) and choose **Open** → select the `android-tempo` folder.
2. **Add `google-services.json`**:
   - Open [Firebase Console](https://console.firebase.google.com/) → project `infinite-palisade-b61wv`.
   - Go to **Project settings** → **Your apps** → **Add app** → **Android**.
   - Package name: `app.tempo.journal`
   - Add your debug **SHA-1 fingerprint** (required for Google Sign-In):
     ```bash
     ./gradlew signingReport
     ```
     Copy the `SHA1` under `Variant: debug` and paste it into Firebase Console.
   - Download `google-services.json` and place it in `android-tempo/app/google-services.json`.
3. **Update Web Client ID for Google Sign-In**:
   - In `android-tempo/app/src/main/res/values/strings.xml`, confirm `default_web_client_id` matches the OAuth 2.0 **Web client ID** from Firebase Console (Authentication → Sign-in method → Google → Web SDK configuration). It is pre-filled with this project's web client ID (`392845892455-0p0uh7d2um7i85v550qaukl0t2c1cbef.apps.googleusercontent.com`).
4. **Sync & Run**:
   - Click **Sync Project with Gradle Files** in Android Studio.
   - Connect your Android phone (with USB debugging enabled) or pick an emulator and press **Run ▶**.
5. **Build an APK to share**:
   - In Android Studio: **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
   - Output APK location: `app/build/outputs/apk/debug/app-debug.apk`.

## Architecture & Synced Features
- **Database ID**: `ai-studio-dec4bf92-eb08-49ba-8968-b1eb5e0c5119` (Firestore offline persistence enabled automatically).
- **Schema match**: Uses `users/{uid}`, `users/{uid}/profiles/{profileId}`, `exercises/{exerciseId}`, and `logs/{dateKey}` matching `firebase-blueprint.json` and `firestore.rules`.
- **Included screens**: Today (hero banner, metrics, core + custom exercises, set logger dialog, rest timer with haptics, desk breaks, habits, check-in), 90-day Plan, Progress (stats, 7-day bar chart, 90-day clickable grid, recent history, body measurements), Field Guide (exercise library, recovery notes, protein range calculator), and Profile (Google Sign-In via Credential Manager, dashboard switcher/creator, custom exercise builder, dark/light theme).
