# Signing: one owner-controlled identity, nothing secret in the tree

Mobile 0 decision, 2026-12-09. The rule in one line: the owner signs, the repository never can.

## What exists in the repository

- No keystore, no `.jks`, no `.keystore`, no `signingConfigs` block, no store or key password anywhere. `npm run
  mobile:android` fails if any of that appears, and it also fails if a keystore becomes tracked.
- `android/.gitignore` ignores `*.jks` and `*.keystore` by default.
- The `release` build type in `android/app/build.gradle` sets `minifyEnabled true` and carries no signing config, so
  Gradle produces `app-release-unsigned.apk`. That is the artifact CI is allowed to make.

## The identity

One keystore, generated once, held by the owner, used for every build that goes on a device he keeps. A second keystore
means a second application identity, and Android refuses to update an installed app signed by a different key: the only
way forward is uninstalling, which destroys the user's data. So the identity is created once and backed up.

Generate it somewhere outside the repository, for example `~/keys/hayati-release.jks`:

    keytool -genkeypair -v \
      -keystore ~/keys/hayati-release.jks \
      -alias hayati \
      -keyalg RSA -keysize 4096 -validity 10000 \
      -dname "CN=Muhammad Sayed, O=Hayati, C=EG"

Then, once, write the certificate fingerprint down somewhere safe outside the repository:

    keytool -list -v -keystore ~/keys/hayati-release.jks -alias hayati | grep -E 'SHA256|SHA1'

Back up the keystore file and its passwords together, offline. Losing them means the app can never be updated on a
device that has it installed.

## The procedure for a build he installs

1. Build unsigned: `cd android && ./gradlew assembleRelease`. Output: `android/app/build/outputs/apk/release/app-release-unsigned.apk`.
2. Sign it locally:

       ~/Android/Sdk/build-tools/<version>/apksigner sign \
         --ks ~/keys/hayati-release.jks --ks-key-alias hayati \
         --out hayati-release.apk app-release-unsigned.apk

3. Verify the certificate before installing:

       apksigner verify --print-certs hayati-release.apk

4. Install over the previous build with `adb install -r hayati-release.apk`. Same applicationId
   (`com.muhammadsmart.hayati`) plus the same signing key is what lets an update keep the user's data. A different key
   or a different applicationId forces an uninstall first, and an uninstall deletes the app's storage.

## What CI may produce

An unsigned artifact only, and only from the internal profile, which stamps `incomplete: true` in the manifest. A signed
APK must never come out of CI, because that would put the key in CI. If a future release pipeline needs to sign, that is a
new decision for the owner, taken with the key held in a secret store he controls, not before.

## What is not proven yet

No APK has been built or installed from this repository. There is no Android SDK or JDK in the environment this work was
done in, so the first real build is a CI job or a local Android Studio build by the owner. Until one exists, everything
above is a procedure, not a tested one.
