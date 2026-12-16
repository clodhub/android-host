import assert from "node:assert/strict";
import test from "node:test";
import { existsSync, mkdtempSync, readFileSync, readdirSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fill, renderAndroid, renderManifest, signingPrefix, SettingsError, validateSettings, writeWrapper } from "../implementation/android/render.ts";
import { chooseLanguage, resolveLanguage } from "../implementation/android/language.ts";
import { buildProject } from "../examples/consumer.ts";

const fixture = JSON.parse(readFileSync(new URL("fixtures/application.json", import.meta.url), "utf8"));
const languages = JSON.parse(readFileSync(new URL("fixtures/languages.json", import.meta.url), "utf8"));
const { settings, options } = fixture;
const files = renderAndroid(settings, options);

test("every Gradle, manifest and icon file is written", () => {
  assert.deepEqual(Object.keys(files).sort(), [
    "app/build.gradle.kts", "app/src/main/AndroidManifest.xml", "app/src/main/res/drawable/ic_launcher_background.xml",
    "app/src/main/res/drawable/ic_launcher_foreground.xml", "app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml",
    "build.gradle.kts", "gradle.properties", "gradle/wrapper/gradle-wrapper.properties", "settings.gradle.kts"]);
  for (const text of Object.values(files)) assert.doesNotMatch(text, /\{\{|\}\}/);
});

test("application build file carries package id, name, minimum version and signing names", () => {
  const build = files["app/build.gradle.kts"];
  assert.match(build, /namespace = "app.example.demo"/);
  assert.match(build, /applicationId = "app.example.demo"/);
  assert.match(build, /manifestPlaceholders\["applicationName"\] = "Demo App"/);
  assert.match(build, /minSdk = 26/);
  assert.match(build, /compileSdk = 36/);
  assert.match(build, /System.getenv\("DEMO_KEYSTORE"\)/);
  assert.match(build, /System.getenv\("DEMO_KEY_PASSWORD"\)/);
  assert.match(build, /listOf\("\.\.\/components\/other\/android"\)/);
  assert.match(build, /implementation\("com.squareup.okhttp3:okhttp:4.12.0"\)/);
  assert.doesNotMatch(build, /livekit|serialization|ourpoker/i);
});

test("no signing value is written, only environment variable names", () => {
  for (const text of Object.values(files)) assert.doesNotMatch(text, /storePassword = "|keyPassword = "|keyAlias = "/);
});

test("build dependency patches also apply to lint's detached configuration", () => {
  const build = files["app/build.gradle.kts"];
  assert.match(build, /resolutionStrategy\.eachDependency[\s\S]*patchedBuildVersion\(requested\.group, requested\.name, requested\.version\)/);
  assert.match(build, /dependencies\.components\.all[\s\S]*allVariants[\s\S]*withDependencies[\s\S]*patchedBuildVersion\(dependency\.group, dependency\.name, dependency\.versionConstraint\.requiredVersion\)/);
  assert.match(build, /dependency\.version \{ require\(patched\) \}/);
  assert.match(build, /"org\.apache\.httpcomponents:httpclient" to "4\.5\.14"/);
  assert.match(build, /val lintTool by configurations\.creating/);
  assert.match(build, /add\(lintTool\.name, "com\.android\.tools\.lint:lint-gradle:31\.13\.2"\)/);
  assert.match(build, /tasks\.matching \{ it\.name\.startsWith\("lint"\) \}\.configureEach[\s\S]*dependsOn\(resolveBuildTools\)/);
});

test("manifest has the permissions, the activity and the label placeholder", () => {
  const manifest = files["app/src/main/AndroidManifest.xml"];
  assert.match(manifest, /<uses-permission android:name="android.permission.CAMERA" \/>/);
  assert.match(manifest, /android.hardware.camera" android:required="false"/);
  assert.match(manifest, /android:label="\$\{applicationName\}"/);
  assert.match(manifest, /android:name="\.MainActivity"/);
  assert.match(manifest, /android:screenOrientation="portrait"/);
  assert.doesNotMatch(manifest, /usesCleartextTraffic/);
  assert.match(renderManifest(validateSettings(settings), { allowCleartext: true, activityName: "app.example.demo.Start", orientation: "unspecified" }), /usesCleartextTraffic="true"[\s\S]*android:name="app.example.demo.Start"[\s\S]*unspecified/);
});

test("the Kotlin serialization plugin is applied only when asked for", () => {
  assert.match(renderAndroid(settings, { ...options, kotlinSerialization: true })["app/build.gradle.kts"], /\n    id\("org.jetbrains.kotlin.plugin.serialization"\)\n\}/);
  assert.match(files["build.gradle.kts"], /id\("org.jetbrains.kotlin.plugin.serialization"\) version "2.4.21" apply false/);
});

test("dark and light appearances set the window theme and matching system-bar icons", () => {
  for (const scheme of ["dark", "light"] as const) {
    const rendered = renderAndroid(settings, { appearance: { scheme, background: "#ABCDEF" } });
    assert.match(rendered["app/src/main/AndroidManifest.xml"], /android:theme="@style\/ClodHostTheme"/);
    const style = rendered["app/src/main/res/values/clod_host_theme.xml"];
    assert.ok(style.includes(`parent="@android:style/Theme.Material.${scheme === "light" ? "Light." : ""}NoActionBar"`));
    assert.ok(style.includes(`<item name="android:windowBackground">#abcdef</item>`));
    assert.ok(style.includes(`<item name="android:windowLightStatusBar">${scheme === "light"}</item>`));
    assert.ok(style.includes(`<item name="android:windowLightNavigationBar">${scheme === "light"}</item>`));
  }
});

test("invalid appearance values are refused", () => {
  for (const appearance of [{ scheme: "automatic", background: "#ffffff" }, { scheme: "light", background: "#ffffff00" },
    { scheme: "light", background: ["#ffffff"] }, null]) {
    assert.throws(() => renderAndroid(settings, { appearance: appearance as any }), SettingsError);
  }
});

const fontLicence = { source: "components/theme/fonts/inter/OFL.txt", destination: "fonts/inter/OFL.txt", digest: "b".repeat(64) };
const fontAsset = { source: "components/theme/fonts/inter/Inter.ttf", destination: "fonts/inter/Inter.ttf", digest: "a".repeat(64), licence: fontLicence };

test("font assets copy only declared fonts and licence files, with checked source digests", () => {
  const build = renderAndroid(settings, { fonts: [fontAsset] })["app/build.gradle.kts"];
  assert.match(build, /Triple\("\.\.\/components\/theme\/fonts\/inter\/Inter\.ttf", "fonts\/inter\/Inter\.ttf", "a{64}"\)/);
  assert.match(build, /Triple\("\.\.\/components\/theme\/fonts\/inter\/OFL\.txt", "fonts\/inter\/OFL\.txt", "b{64}"\)/);
  assert.match(build, /projectDir\.parentFile\.toPath\(\)\.resolve\("\."\)/);
  assert.match(build, /require\(digest == expected\)/);
  assert.match(build, /!Files\.isSymbolicLink\(current\) && current\.toRealPath\(\) == current/);
  assert.match(build, /path\.startsWith\(root\)/);
  assert.match(build, /projectDir\.toPath\(\)\.resolve\(source\)/);
  assert.match(build, /assets\.srcDir\(layout\.buildDirectory\.dir\("generated\/clod-theme-assets"\)\)/);
  assert.match(build, /dependsOn\(syncThemeFonts\)/);
  assert.ok(build.indexOf("\ncheckThemeFontFiles()\n") < build.indexOf("val syncThemeFonts"));
  assert.match(build, /doFirst \{ checkThemeFontFiles\(\) \}/);
  assert.doesNotMatch(build, /include\("\*\*/);
  assert.doesNotMatch(files["app/build.gradle.kts"], /syncThemeFonts/);
});

test("nested Gradle projects declare their application root rather than accepting parent-relative font sources", () => {
  const build = renderAndroid(settings, { fonts: [fontAsset], applicationRoot: ".." })["app/build.gradle.kts"];
  assert.match(build, /projectDir\.parentFile\.toPath\(\)\.resolve\("\.\."\)/);
  assert.match(build, /Triple\("\.\.\/\.\.\/components\/theme\/fonts\/inter\/Inter\.ttf"/);
  assert.match(build, /notCompatibleWithConfigurationCache/);
  for (const applicationRoot of ["/", "../elsewhere", "", "root", 1]) {
    assert.throws(() => renderAndroid(settings, { fonts: [fontAsset], applicationRoot: applicationRoot as any }), SettingsError);
  }
});

test("font licences may be shared but duplicate and aliased destinations are refused", () => {
  const build = renderAndroid(settings, { fonts: [fontAsset, { ...fontAsset, destination: "fonts/inter/Other.ttf" }] })["app/build.gradle.kts"];
  assert.equal((build.match(/Triple\(/g) ?? []).length, 3);
  for (const other of [fontAsset, { ...fontAsset, destination: "Fonts/inter/Other.ttf" },
    { ...fontAsset, destination: "fonts/Inter/Other.ttf" }, { ...fontAsset, destination: "fonts/inter/Inter.ttf/nested.ttf" }]) {
    assert.throws(() => renderAndroid(settings, { fonts: [fontAsset, other] }), SettingsError);
  }
});

test("unsafe font sources, missing licences and invalid digests or formats fail before rendering", () => {
  for (const change of [{ source: "../private.ttf" }, { source: "../../private.ttf" }, { source: "/private.ttf" }, { source: "components/../private.ttf" },
    { destination: "../font.ttf" }, { destination: "fonts/../font.ttf" }, { destination: "fonts/font.woff2" },
    { digest: "A".repeat(64) }, { digest: ["a".repeat(64)] }, { licence: undefined }]) {
    assert.throws(() => renderAndroid(settings, { fonts: [{ ...fontAsset, ...change } as any] }), SettingsError);
  }
});

test("settings.ts is rendered by clod at install from every setting", { skip: !existsSync(new URL("../component.json", import.meta.url)) && "component.json is not in this copy" }, () => {
  const manifest = JSON.parse(readFileSync(new URL("../component.json", import.meta.url), "utf8"));
  assert.deepEqual(manifest.artefacts.find((item: { source: string }) => item.source === "implementation/android/settings.ts"),
    { source: "implementation/android/settings.ts", destination: "components/android-host/android/settings.ts", template: true, executable: false });
  const text = readFileSync(new URL("../implementation/android/settings.ts", import.meta.url), "utf8");
  assert.deepEqual([...text.matchAll(/\{\{([A-Za-z]+)\}\}/g)].map((match) => match[1]), manifest.collect.map((item: { id: string }) => item.id));
});

test("repositories, test dependencies and build config strings are rendered", () => {
  const rendered = renderAndroid(settings, { repositories: ["https://jitpack.io"], testDependencies: ["junit:junit:4.13.2"],
    buildConfigStrings: [{ name: "SERVER_URL", property: "serverUrl", value: "https://play.example.app" }] });
  assert.match(rendered["settings.gradle.kts"], /mavenCentral\(\)\n        maven\("https:\/\/jitpack.io"\)\n    \}/);
  assert.match(rendered["app/build.gradle.kts"], /testImplementation\("junit:junit:4.13.2"\)/);
  assert.match(rendered["app/build.gradle.kts"], /buildConfigField\("String", "SERVER_URL", "\\"\$\{\(findProperty\("serverUrl"\) as String\?\) \?: "https:\/\/play.example.app"\}\\""\)/);
});

test("the wrapper is copied with an executable gradlew", () => {
  const directory = mkdtempSync(join(tmpdir(), "android-wrapper-"));
  writeWrapper(directory);
  for (const path of ["gradlew", "gradlew.bat", "gradle/wrapper/gradle-wrapper.jar"]) assert.ok(statSync(join(directory, path)).size > 0, path);
  for (const path of ["buildscript-gradle.lockfile", "app/buildscript-gradle.lockfile", "app/gradle.lockfile", "gradle/verification-metadata.xml"]) assert.ok(statSync(join(directory, path)).size > 0, path);
  assert.ok(statSync(join(directory, "gradlew")).mode & 0o100);
});

test("standalone dependency pins cover lint and its patched dependencies", () => {
  const directory = mkdtempSync(join(tmpdir(), "android-lint-pins-"));
  writeWrapper(directory);
  const lock = readFileSync(join(directory, "app/gradle.lockfile"), "utf8");
  const lintPins = lock.split("\n").filter(line => !line.startsWith("#") && line.split("=")[1]?.split(",").includes("lintTool"));
  for (const coordinate of [
    "com.android.tools.lint:lint-gradle:31.13.2",
    "org.bouncycastle:bcprov-jdk18on:1.87",
    "org.apache.commons:commons-compress:1.28.0",
    "org.apache.httpcomponents:httpclient:4.5.14",
  ]) assert.ok(lintPins.some(line => line.startsWith(`${coordinate}=`)), coordinate);
  assert.ok(lintPins.length > 50);
  assert.doesNotMatch(lintPins.join("\n"), /:1\.79=|commons-compress:1\.21=|httpclient:4\.5\.6=/);
});

test("optional parts are left out when not asked for", () => {
  const plain = renderAndroid(settings, {});
  assert.doesNotMatch(plain["app/build.gradle.kts"], /listOf\(|okhttp|plugin.serialization|testImplementation|buildConfigField/);
  assert.doesNotMatch(plain["settings.gradle.kts"], /maven\(/);
  assert.doesNotMatch(plain["app/src/main/AndroidManifest.xml"], /uses-permission|uses-feature/);
});

test("settings are validated", () => {
  const bad = (change: Record<string, unknown>) => assert.throws(() => renderAndroid({ ...settings, ...change }, options), SettingsError);
  bad({ packageId: "Demo" });
  bad({ packageId: "app.Example.demo" });
  bad({ packageId: "app" });
  bad({ applicationName: 'Demo"App' });
  bad({ minSdk: 20 });
  bad({ minSdk: 26.5 });
  bad({ minSdk: 99 });
  bad({ minSdk: "26" });
  assert.throws(() => renderAndroid(settings, { compileSdk: 25 }), SettingsError);
});

test("options that could inject text are refused", () => {
  const bad = (change: Record<string, unknown>) => assert.throws(() => renderAndroid(settings, change as never), SettingsError);
  bad({ componentFolders: ["/abs"] });
  bad({ componentFolders: ["a/../b"] });
  bad({ dependencies: ['x:y:1") ; evil("'] });
  bad({ permissions: ['x"/><evil'] });
  bad({ activityName: "bad name" });
  bad({ signingPrefix: "lower" });
  bad({ orientation: "sideways" });
  bad({ testDependencies: ["junit"] });
  bad({ repositories: ["http://jitpack.io"] });
  bad({ repositories: ['https://x.io") ; evil("'] });
  bad({ buildConfigStrings: [{ name: "server", property: "serverUrl", value: "x" }] });
  bad({ buildConfigStrings: [{ name: "SERVER", property: "server-url", value: "x" }] });
  bad({ buildConfigStrings: [{ name: "SERVER", property: "serverUrl", value: 'x"; evil' }] });
});

test("signing prefix defaults to the last word of the package id", () => {
  assert.equal(signingPrefix("app.ourapps.ourpoker"), "OURPOKER");
  assert.match(renderAndroid(settings, { signingPrefix: "RELEASE" })["app/build.gradle.kts"], /getenv\("RELEASE_KEYSTORE"\)/);
});

test("template filler refuses unknown and malformed tokens", () => {
  assert.equal(fill("a {{x}} b", { x: 3 }), "a 3 b");
  assert.throws(() => fill("{{nope}}", {}), SettingsError);
  assert.throws(() => fill("{{ x }}", { x: 1 }), SettingsError);
});

test("language choice agrees with the Kotlin implementation's cases", () => {
  for (const [requested, expected] of languages.cases) assert.equal(resolveLanguage(requested, languages.supported, languages.fallback), expected, requested);
  assert.equal(chooseLanguage("es", "fr-FR", languages.supported, "en"), "es");
  assert.equal(chooseLanguage(null, "fr-FR", languages.supported, "en"), "fr");
});

test("the Kotlin check covers the same cases as the fixture", () => {
  const kotlin = readFileSync(new URL("android/Main.kt", import.meta.url), "utf8");
  for (const [requested, expected] of languages.cases) if (requested) assert.ok(kotlin.includes(`resolveLanguage("${requested}", supported`) || kotlin.includes(`"${requested}"`), `Main.kt checks ${requested}`);
});

test("consumer writes the project to disk", () => {
  const directory = mkdtempSync(join(tmpdir(), "android-host-"));
  const written = buildProject(directory, settings, options);
  assert.equal(written.length, 16);
  assert.deepEqual(readdirSync(directory).sort(), ["app", "build.gradle.kts", "buildscript-gradle.lockfile", "gradle", "gradle.properties", "gradlew", "gradlew.bat", "settings.gradle.kts"]);
  assert.equal(readFileSync(join(directory, "app/build.gradle.kts"), "utf8"), files["app/build.gradle.kts"]);
});
