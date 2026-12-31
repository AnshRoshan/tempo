# Tempo native Android preview
**This branch's default APK is offline-only**: isolated package app.tempo.journal.preview, no INTERNET permission, no Firebase initialization, and no Google login. It is a debug UI demonstration, not a production release. It adds a full 2027 month/date picker, locally saved habits, daily tasks and notes, resolutions with due dates, and the original 90-day training journal. Workspace data and appearance are saved using an atomic, versioned file in private app storage; no cloud backup or account sync exists. Native calendar parity remains limited to these functions (no web focus timer, schedule blocks, wellness metrics or Health Connect).

Build with Java 17, Android SDK 35 and Gradle 8.9: gradle -p android-tempo :app:testDebugUnitTest :app:assembleDebug. GitHub Actions builds the same package and retains a downloadable APK artifact for 14 days. Install only on a test phone, not over any real app. CI-generated debug signing is ephemeral; do not use as an update channel. Use fictional data only.

Cloud source remains present as a prototype. To build it separately requires explicit -PtempoNativeCloud=true, an Android Firebase configuration for the registered production package, signing SHA registration, real account-isolation tests and separate approval before connecting to production. This branch does not change the deployed web app.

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
