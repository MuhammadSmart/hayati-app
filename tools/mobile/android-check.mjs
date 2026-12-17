#!/usr/bin/env node
// Checks the generated Android project against the pinned toolchain in docs/mobile/ANDROID_TOOLCHAIN.md.
//
//   node tools/mobile/android-check.mjs
//
// What it holds: the application identity is one value in three places, the app asks for no permission it has not
// justified, nothing in the tree can sign a release, and the versions the document claims are the versions in the files.
// It reads files only; it never runs Gradle, because a check that needs a network and an SDK cannot run on every push.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const exists = p => fs.existsSync(path.join(ROOT, p));

let failed = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  ok  ' : '  FAIL'} ${msg}`); if (!cond) failed++; };

const config = JSON.parse(read('capacitor.config.json'));
const manifest = read('android/app/src/main/AndroidManifest.xml');
const appGradle = read('android/app/build.gradle');
const rootGradle = read('android/build.gradle');
const variables = read('android/variables.gradle');
const wrapper = read('android/gradle/wrapper/gradle-wrapper.properties');
const pkg = JSON.parse(read('package.json'));
const doc = read('docs/mobile/ANDROID_TOOLCHAIN.md');

// 1. one application identity, three places
const ns = /namespace\s*=\s*"([^"]+)"/.exec(appGradle)?.[1];
const appId = /applicationId\s+"([^"]+)"/.exec(appGradle)?.[1];
ok(config.appId === 'com.muhammadsmart.hayati', `capacitor.config.json appId is ${config.appId}`);
ok(ns === config.appId, `android namespace matches the appId (${ns})`);
ok(appId === config.appId, `android applicationId matches the appId (${appId})`);
ok(exists(`android/app/src/main/java/${config.appId.split('.').join('/')}/MainActivity.java`), 'MainActivity sits in the appId package');

// 2. permissions: only what Capacitor itself adds
const perms = [...manifest.matchAll(/<uses-permission[^>]*android:name="([^"]+)"/g)].map(m => m[1]);
ok(perms.length === 1 && perms[0] === 'android.permission.INTERNET', `declared permissions are exactly INTERNET (${perms.join(', ') || 'none'})`);
ok(!/usesCleartextTraffic="true"/.test(manifest), 'cleartext traffic is not enabled');
ok(!/android:debuggable="true"/.test(manifest), 'the manifest does not force debuggable');
// the owner's decision of 2026-12-17: app data never leaves the phone through Android backup or device transfer
ok(/android:allowBackup="false"/.test(manifest), 'Android backup is off (allowBackup="false")');
ok(/android:dataExtractionRules="@xml\/data_extraction_rules"/.test(manifest) && /<cloud-backup>[\s\S]*<exclude domain="root"[\s\S]*<device-transfer>[\s\S]*<exclude domain="root"/.test(read('android/app/src/main/res/xml/data_extraction_rules.xml')), 'Android 12+ extraction rules exclude every domain from cloud backup and device transfer');

// 3. nothing in the tree can sign a release
const tracked = (list) => list.split('\n').filter(Boolean);
ok(!tracked(execSync('git ls-files', { cwd: ROOT }).toString()).some(f => /\.(jks|keystore)$/i.test(f)), 'no keystore or jks is tracked');
ok(!/signingConfigs\s*\{/.test(appGradle), 'no signingConfigs block in the app module');
ok(!/storePassword|keyPassword|keyAlias/.test(appGradle), 'no signing secrets in the app module');

// 4. the pinned versions in the files are the ones the document claims
const agp = /com\.android\.tools\.build:gradle:([0-9.]+)/.exec(rootGradle)?.[1];
const gradle = /gradle-([0-9.]+)-all\.zip/.exec(wrapper)?.[1];
const compileSdk = /compileSdkVersion\s*=\s*(\d+)/.exec(variables)?.[1];
const minSdk = /minSdkVersion\s*=\s*(\d+)/.exec(variables)?.[1];
const targetSdk = /targetSdkVersion\s*=\s*(\d+)/.exec(variables)?.[1];
for (const [label, value] of [['Android Gradle Plugin', agp], ['Gradle', gradle], ['compileSdk', compileSdk], ['targetSdk', targetSdk], ['minSdk', minSdk]]) {
  ok(Boolean(value) && doc.includes(value), `document names ${label} ${value}`);
}
for (const name of ['@capacitor/core', '@capacitor/cli', '@capacitor/android']) {
  const v = pkg.dependencies?.[name] || pkg.devDependencies?.[name];
  ok(v === '9.1.1', `${name} is pinned at 9.1.1 (${v})`);
  ok(!/[~^*]/.test(v || ''), `${name} has no range operator (${v})`);
}
ok(pkg.engines?.node === '>=24.0.0', `engines.node is >=24.0.0 (${pkg.engines?.node})`);
ok(exists('package-lock.json'), 'the lockfile is present');
ok(tracked(execSync('git ls-files package-lock.json', { cwd: ROOT }).toString()).length === 1, 'the lockfile is tracked');

console.log(failed ? `\n${failed} failed` : '\nandroid OK');
process.exit(failed ? 1 : 0);
