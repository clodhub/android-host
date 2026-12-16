# Android host component

## Purpose and facilities
The Android side of an application: one Compose activity base class (`ShellActivity`) that applies the colour palette, the chosen language and the permission request, and reports lifecycle events; a language holder (`ShellLanguage`) that remembers the pick and wraps the activity context; and the Gradle project (settings, root and application build files, wrapper properties), manifest and adaptive launcher icon rendered from typed settings. The application supplies its screens, resources and component source folders.

Facilities: `android-shell` (Android Compose application shell).

## User inputs
The installer collects `packageId` (required), the application's unique identifier on Google Play, lower-case words separated by dots such as `app.ourapps.ourpoker`; `applicationName` (required), the name shown under the icon, letters, digits, spaces and hyphens such as `OurPoker`; and `minSdk`, the oldest Android version the app installs on, as an Android API level (whole number from 21 to 36; default 26, which is Android 8.0). Render options (not collected) name component source folders, extra Gradle dependencies, permissions, orientation, the activity class and the signing variable prefix.

- `packageId` (string, qualified; required)
- `applicationName` (string, label; required)
- `minSdk` (integer; optional; default `26`)

## Artefacts and dependencies
`component.json` maps every `implementation/` source into `components/android-host/`:

- `implementation/android/language.ts` -> `components/android-host/android/language.ts`
- `implementation/android/render.ts` -> `components/android-host/android/render.ts`
- `implementation/android/settings.ts` -> `components/android-host/android/settings.ts` (template: clod renders `androidHostSettings` from the three settings)
- `implementation/android/src/main/java/com/clodhub/androidhost/LanguageChoice.kt` -> `components/android-host/android/src/main/java/com/clodhub/androidhost/LanguageChoice.kt`
- `implementation/android/src/main/java/com/clodhub/androidhost/ShellActivity.kt` -> `components/android-host/android/src/main/java/com/clodhub/androidhost/ShellActivity.kt`
- `implementation/android/src/main/java/com/clodhub/androidhost/ShellLanguage.kt` -> `components/android-host/android/src/main/java/com/clodhub/androidhost/ShellLanguage.kt`
- `implementation/android/src/main/java/com/clodhub/androidhost/ShellPalette.kt` -> `components/android-host/android/src/main/java/com/clodhub/androidhost/ShellPalette.kt`
- `implementation/android/templates/AndroidManifest.xml.template` -> `components/android-host/android/templates/AndroidManifest.xml.template`
- `implementation/android/templates/app.build.gradle.kts.template` -> `components/android-host/android/templates/app.build.gradle.kts.template`
- `implementation/android/templates/app/src/main/res/drawable/ic_launcher_background.xml.template` -> `components/android-host/android/templates/app/src/main/res/drawable/ic_launcher_background.xml.template`
- `implementation/android/templates/app/src/main/res/drawable/ic_launcher_foreground.xml.template` -> `components/android-host/android/templates/app/src/main/res/drawable/ic_launcher_foreground.xml.template`
- `implementation/android/templates/build.gradle.kts.template` -> `components/android-host/android/templates/build.gradle.kts.template`
- `implementation/android/templates/gradle.properties.template` -> `components/android-host/android/templates/gradle.properties.template`
- `implementation/android/templates/gradle/wrapper/gradle-wrapper.properties.template` -> `components/android-host/android/templates/gradle/wrapper/gradle-wrapper.properties.template`
- `implementation/android/templates/ic_launcher.xml.template` -> `components/android-host/android/templates/ic_launcher.xml.template`
- `implementation/android/templates/settings.gradle.kts.template` -> `components/android-host/android/templates/settings.gradle.kts.template`

Dependencies: none.
`tools.lock.json` pins verification tools: node 26.5, python3 3.12, kotlinc 2.4, java 26.0.

## Provided interfaces
- `interfaces/android-shell.json` defines `android-shell` (com.clodhub/android-shell) version 1.0.0 as an OpenRPC 1.3.2 document. Methods tagged `typescript` are the build-time functions of `android/render.ts` and `android/language.ts` (`renderAndroid`, `writeAndroid`, `writeWrapper`, `validateSettings`, `resolveLanguage`, `chooseLanguage`); methods tagged `kotlin` are the public Kotlin API of package `com.clodhub.androidhost` (`resolveLanguage`, `chooseLanguage`, `parseColour`, `ShellPalette.toColorScheme`, `ShellActivity`, `ShellLanguage` and its methods). Parameters and results are JSON Schema 2020-12; Android values with no JSON form (Context, composables, callbacks) are described by name. `SettingsError` is listed where a setting breaks its grammar.

## Required interfaces
- `theme` (com.clodhub/theme) version 1.0.0, supplied by the recipe or application. `interfaces/required-theme.json` is a copy of the theme component's interface document; android-host uses theme `ThemeSet.palette()` for the `ShellPalette`.

## Integration
In an installed application, `settings` is `androidHostSettings` from the rendered `android/settings.ts`; `options.kotlinSerialization` applies the Kotlin serialization compiler plugin. At build time call `renderAndroid(settings, options)` from `android/render.ts` and write the result with `writeAndroid` into the Android project folder. `options.componentFolders` lists the folders of other components (each with `src/main/java` and optionally `src/main/res`) compiled into the application. In Kotlin subclass `ShellActivity`, override `palette`, `Content()` and optionally `permissions`, `language` and the lifecycle hooks (`examples/MainActivity.kt`). Call `writeWrapper` on the same folder to add `gradlew` and the wrapper jar, then build with `./gradlew assembleDebug`. `options.repositories` adds Maven repositories, `options.testDependencies` adds unit test dependencies, and `options.buildConfigStrings` adds `BuildConfig` strings that `./gradlew -P<property>=<value>` overrides. `examples/consumer.ts` writes the project without any game.

`writeWrapper(directory, dependencyFiles)` writes the wrapper and a complete four-file dependency map. The default map is the standalone host's resolved inputs; applications with additional libraries supply their own complete map. Invalid syntax, missing files and checksum gaps fail before output creation.

## Font delivery
`options.fonts` lists `{source,destination,digest,licence:{source,destination,digest}}` records. Sources are application-relative; destinations begin `fonts/`. `options.applicationRoot` locates the application from the Gradle project, defaulting to `"."`; a project under `android/` uses `".."`. Fonts use TrueType or OpenType with a text licence. Builds check source bytes and refuse links or escaping paths before copying declared files into generated assets. Application code selects the asset path. Configuration caching is disabled for this copy task.

## Visual definition and connected examples
`visual/definition.json` maps its ports to the provided and required interfaces. `visual/examples/connected.json` connects the component to an illustrative application consumer. Both image formats and a text description are in `visual/output/`.

## Infrastructure
No service is deployed. Building needs a JDK 17, the Android SDK and network access to Google's Maven repository and Maven Central. Release signing reads a keystore path and passwords from environment variables named `<PREFIX>_KEYSTORE`, `<PREFIX>_KEYSTORE_PASSWORD`, `<PREFIX>_KEY_ALIAS` and `<PREFIX>_KEY_PASSWORD`, supplied by reference at release time; no signing material is stored here. Play Store publishing belongs to the release pipeline.

## Verification
`node --test tests/render.test.ts` checks rendered files, validation, language rules and lint dependency pins. `python3 -B tests/native.py android` compiles and runs the pure Kotlin checks with kotlinc 2.4.

From the library workspace, `python3.12 -B classes/capture_android_host.py --verify` builds the standalone Compose consumer, debug package, unsigned release package and Android App Bundle with strict dependency verification and unchanged retained pins. It does not test signed delivery or execution on a device.

- `node --test tests/render.test.ts` (render, required-local; tools: node 26.5)
- `python3 -B tests/native.py android` (android, platform; tools: python3 3.12, kotlinc 2.4, java 26.0)

## Scenarios and presentation
A portrait phone application asks for camera and microphone at start and is told whether they were granted; a language picked in the application takes effect when the activity is recreated; with no pick the phone's language is used, falling back to English.

## Updates and removal
Patch updates replace the owned files; render the project again after each update, keeping any hand-edited Gradle files out of the rendered set. Removal deletes the owned sources and the rendered project files. No application data is held.
