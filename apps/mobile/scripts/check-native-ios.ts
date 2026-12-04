import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";

// Evaluate the installed Expo/config plugins, not just the app.config source.
// Introspection neither builds/signs an app nor contacts Apple/EAS/Supabase.
const projectRoot = process.cwd();
const localRequire = createRequire(resolve(projectRoot, "package.json"));
const result = spawnSync(process.execPath, [localRequire.resolve("expo/bin/cli"), "config", "--type", "introspect", "--json"], {
  cwd: projectRoot,
  env: { ...process.env, EXPO_NO_DOTENV: "1" },
  encoding: "utf8",
  timeout: 120_000,
  maxBuffer: 8 * 1024 * 1024,
});
assert.equal(result.status, 0, "Expo native introspection failed; run expo config --type introspect locally for diagnostics.");
const config = JSON.parse(result.stdout);
const plist = config._internal?.modResults?.ios?.infoPlist;
assert.ok(plist, "Expo must evaluate the native iOS Info.plist mods.");
const landscape = ["UIInterfaceOrientationLandscapeLeft", "UIInterfaceOrientationLandscapeRight"];
for (const key of ["UISupportedInterfaceOrientations", "UISupportedInterfaceOrientations~ipad"]) {
  assert.deepEqual([...plist[key]].sort(), [...landscape].sort(), key + " must allow exactly the two landscape orientations.");
}
assert.equal(plist.EXDefaultScreenOrientationMask, "UIInterfaceOrientationMaskLandscape");
assert.equal(plist.UIRequiresFullScreen, true);
assert.equal(plist.UIRequiresFullScreenIgnoredStartingWithVersion, undefined);
assert.equal(config.orientation, "landscape");
assert.equal(config.ios.supportsTablet, false);
assert.equal(config.ios.bundleIdentifier, "com.antoninkffr.kffrcontree.dev");
assert.equal(plist.NSMicrophoneUsageDescription, undefined, "Solo playback must not add a recording permission.");
assert.ok(!plist.UIBackgroundModes?.includes("audio"), "Solo audio stops when the game is backgrounded.");
// SDK 58's native template owns the scene manifest. CI verifies the generated
// Info.plist and Swift delegate because those files are absent in introspection.
assert.equal(config.sdkVersion, "58.0.0");

const eas = JSON.parse(readFileSync(resolve(projectRoot, "eas.json"), "utf8"));
const development = eas.build.development;
assert.equal(development.developmentClient, true);
assert.equal(development.distribution, "internal");
assert.equal(development.environment, "development");
assert.equal(development.ios.simulator, false);
assert.equal(development.ios.image, "macos-tahoe-26.6-xcode-27.0");
assert.equal(eas.build["development-simulator"].extends, "development");
assert.equal(eas.build["development-simulator"].ios.simulator, true);
assert.equal(eas.submit, undefined);
console.log("Native iOS configuration verified: Expo SDK 58, landscape left/right only, initial landscape, full-screen game preference, iPhone development profiles (Xcode 27).");
