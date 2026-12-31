# Tempo native Android preview

Tempo's deployed web app is the primary React/Vite PWA. For Android, Kotlin and Jetpack Compose can reuse the existing prototype and provide direct access to native capabilities such as Health Connect. Flutter would require a new UI implementation and is worth considering only if iOS becomes an equal priority.

## What this test APK supports

- Separate debug package: app.tempo.journal.preview (does not overwrite a real application).
- No INTERNET permission, Firebase initialization, account credentials, or health data access.
- Full 2027 calendar: 365 days, month and date selection, daily habit tracking, tasks, notes and resolutions with due date.
- Existing 90-day training journal, progress, guide and dashboard switcher.
- Light, Graphite and AMOLED themes; a single appearance menu.
- Private device storage via versioned AtomicFile writes. Existing data is retained if writes fail or the schema cannot be opened. No cloud sync, no cross-device backup and no guarantee across uninstall/reinstall. Use fictional data for preview testing.

This is not production-ready or Play Store ready. The native preview does not yet implement web focus/schedule blocks, wellness metrics, GPS tracking, Health Connect, full web export/restore, or Firebase sync.

## Build and install

You do not need Android Studio installed on your laptop to download the APK. The GitHub Actions **Android offline preview** workflow on the Android preview branch builds with Java 17, Android SDK 35 and Gradle 8.9, runs unit tests, checks the isolated application ID and absence of INTERNET permission, verifies the debug signature, and uploads APK plus SHA-256. A separate emulator smoke checks the real app entry point and saves a fictional calendar task.

Download the tempo-android-offline-preview artifact from the successful workflow, unzip it, and install tempo-offline-preview.apk on a test Android phone (Android 7.0/API 24 minimum). Do not install it over another app. Depending on your device, you may have to allow installs from the specific file manager or browser; disable that permission afterward. Debug keys in hosted CI can change between runs, so updates may require reinstall and lose preview state. Do not use this as a durable production update channel.

For an optional local toolchain: Java 17, Android SDK 35 and Gradle 8.9.

    gradle -p android-tempo :app:testDebugUnitTest :app:assembleDebug

## Future native cloud release

Keep the current named Firestore database and owner-only security rules only after native account isolation has been tested. Do not implicitly upload guest data or load one account's cached data into another. The cloud source remains a prototype; an explicitly configured cloud build requires registering the stable signed package and certificate in Firebase, a matching local android-tempo/app/google-services.json (ignored), and separate validation of Google Credential Manager sign-in across app restart and sign-out. Do not set -PtempoNativeCloud=true for preview tests; that setting is not an authorization or a production readiness claim. Keep signing keys private.

Add opt-in Health Connect with minimum permissions and a manual fallback only after the real local-data and cloud boundaries have been verified.

Before release: test on a physical Android phone, check layout/contrast, send and receive native records with isolated test accounts, verify data migration and backup, and establish stable private release signing. No new Firebase app registrations, billing changes or production data are needed for the offline preview.
