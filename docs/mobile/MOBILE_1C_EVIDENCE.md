# Mobile 1C: offline startup, Android lifecycle and CSP

Started 2026-12-17 against `main` `91680ea` (`APP_VERSION` `2026-12-16.06`, `SHELL_CACHE` `hayati-shell-v193`).
Scope and acceptance criteria: `MOBILE_1_PLAN.md` §4. This file is the record the plan asks for. Everything marked
**not run** needs a phone or an emulator and has not been measured; nothing below is a device result until a row says so.

## 1. What is done without a device

### 1.1 The Content-Security-Policy (SECURITY_PRIVACY.md T2)

- `tools/mobile/csp.mjs` writes the policy into the **staged** `index.html` only, right after `<meta charset>`.
  The web page on GitHub Pages is unchanged and carries no policy (ADR 0012 keeps the `window.claude` host bridge
  working there). No file under `js/`, `css/`, `index.html` or `sw.js` changed, so no version bump.
- Scripts: `'self'` plus a SHA-256 hash of each inline `<script>` in `index.html` (the `window.HAYATI_APP` flag and the
  mixed-build guard), recomputed from the source on every stage. No `'unsafe-inline'` or `'unsafe-eval'` for scripts.
  Staging stops if `index.html` gains an inline event handler or a `javascript:` URL, which no hash can allow.
- Styles: `'self' 'unsafe-inline'`, because `js/` renders style attributes (about 190 in `app.js`, `charts.js`,
  `explore.js`), which a hash cannot cover.
- What it permits outside the package, each with the code that needs it (owner decision 8):

  | origin | directives | needed by |
  |---|---|---|
  | `https://api.open-meteo.com` | connect-src | `js/weather.js`, the weather on Today |
  | `https://everyayah.com` | connect-src, media-src | `js/app.js` `QR_BASE`, Quran recitation |
  | `https://raw.githubusercontent.com` | connect-src, media-src | `js/app.js` `ADHKAR_AUDIO_BASE`, adhkar audio |
  | `https://i.ytimg.com` | img-src | video posters in Explore and the feed |
  | `https://www.youtube-nocookie.com` | frame-src | the clip player |

  Also `data:` and `blob:` for images (photos, cached mushaf pages), `blob:` for media (cached audio), `'self'` for
  fonts, the service worker and the manifest; `object-src 'none'`, `base-uri 'self'`, `form-action 'none'`.
  Links that open outside the app (`quran.com`, `wa.me`, `youtube.com`, `github.com`, course links) are navigations,
  which a CSP does not govern.
- Checks: `validate-stage.mjs` requires the policy by name, before the first script, style or link, with no loosened
  `script-src`, and equal to the manifest's `csp` field; the staged `index.html` must equal `applyCsp(source)` byte for
  byte. `stage.test.mjs` covers the hashing, placement, refusals and a loosened or missing policy (126 pass).
  `smoke.mjs` runs the staged tree in Chromium and fails on any `securitypolicyviolation` at startup, on each of the
  11 pages and after the offline reload (126 checks pass in both profiles). A one-off probe on the staged tree showed
  the policy is live: a fetch to an unlisted origin and an injected inline script were both blocked, a listed origin was
  not, and both hashed inline scripts ran.
- Capacitor 9 injects its bridge with `addDocumentStartJavaScript` where the WebView supports `DOCUMENT_START_SCRIPT`
  (`Bridge.java:227`), which a page CSP does not block. On an older WebView it falls back to an inline `<script>` in
  the served HTML, which this policy **would** block. The app uses no plugin, so the expected effect is one console
  error and nothing else, but that is a device check (row C3).

### 1.2 `window.claude` (ADR 0012)

Every reference in `js/`, `tests/` and `tools/` at `91680ea`: one, `js/app.js:480` in `boot()`. No e2e suite sets it.
The rest are in `docs/mobile/`. `smoke.mjs` now asserts `typeof window.claude === "undefined"` in the staged package,
and passes. Nothing was deleted.

### 1.3 Offline start in a browser

`smoke.mjs` already covers a cold start from a clean package and a warm offline reload in Chromium. That is not a
WebView and says nothing about the APK; the device rows below are the evidence the plan asks for.

## 2. Findings before the device run

1. **Android backup was on** (`allowBackup="true"`, the generated default), although `MOBILE_ROADMAP.md` listed
   `allowBackup="false"` under 1B. The owner chose on 2026-12-17 to turn it off: the manifest now has
   `allowBackup="false"`, `fullBackupContent="false"` and `dataExtractionRules` (`res/xml/data_extraction_rules.xml`,
   every domain excluded from cloud backup and device transfer, for Android 12+), and `android-check.mjs` checks both.
2. `capacitor.config.json` does not set `loggingBehavior`; the default logs the WebView console to logcat in debug
   builds only, which is what the device CSP check (row C1) relies on.

## 3. The device checklist (not run)

Record for the run: device model, Android version, Android System WebView version (Settings, Apps, Android System
WebView), the commit and CI run the APK came from, and how it was signed and installed, without the key path:
`apksigner sign --ks <key> --out hayati-debug.apk app-debug-unsigned.apk`, then `adb install -r hayati-debug.apk`.

Useful commands (the debug APK is debuggable, so `run-as` works):

```sh
adb logcat -c && adb logcat -s Capacitor/Console chromium    # console and CSP errors
adb shell am start -W -n com.muhammadsmart.hayati/.MainActivity   # cold start, prints TotalTime
adb shell am force-stop com.muhammadsmart.hayati
adb shell run-as com.muhammadsmart.hayati kill -9 $(adb shell pidof com.muhammadsmart.hayati)   # SIGKILL, no pagehide
adb shell cmd connectivity airplane-mode enable              # or the quick settings tile
```

| # | case | steps | pass when | result |
|---|---|---|---|---|
| 1 | Cold start offline | open once online, add a prayer; airplane mode; force-stop; launch | Today renders with the prayer; `TotalTime` recorded | not run |
| 2a | SW active | as 1, after the shell cache filled (wait 30 s after first launch) | starts; time to first paint recorded | not run |
| 2b | SW unregistered | needs a local build with `webContentsDebuggingEnabled: true` (this one has it off): in `chrome://inspect` run `navigator.serviceWorker.getRegistrations().then(r=>r.forEach(x=>x.unregister()))`, force-stop, airplane mode, launch | starts from the packaged files | not run |
| 2c | SW install failed | first launch in airplane mode on a fresh install | starts; Today renders | not run |
| 3a | Clean background | change something, press Home, wait 2 s, `am kill`, launch | the change is there | not run |
| 3b | Kill inside the 500 ms window | change something, SIGKILL within ~200 ms (one shell line after the tap, or `input tap x y && run-as … kill -9`), launch | store intact, last committed state back; write down whether the change came back | not run |
| 3c | Kill during a large write | add a photo (IndexedDB) or import a backup, SIGKILL mid-way, launch | no partial document, `SCHEMA_VERSION` 4, the app opens | not run |
| 4 | Rotation, back, keyboard | rotate on Today and in the Mushaf; hardware back with a sheet open and in the reader; open the keyboard in a text field; Arabic and English | no reload on rotate (`configChanges` covers it), back closes the sheet first, the field stays above the keyboard, RTL correct | not run |
| 5 | Storage survives, not backed up | restart the phone, open the app; then `adb shell bmgr backupnow com.muhammadsmart.hayati` | data survives the restart; backup has nothing to copy (`bmgr` reports the package as not eligible) | not run |
| 6 | First launch, empty, offline | uninstall, airplane mode, install, launch | no blank screen (`OFFLINE_CONTENT.md` §4) | not run |
| C1 | CSP: no violation | with logcat open, visit every tab online | no `Content-Security-Policy` line in logcat | not run |
| C2 | CSP: online features | online: weather on Today, play and download a recitation, play an adhkar audio, open a video in Explore and in the feed | each works; the YouTube embed plays | not run |
| C3 | CSP: the bridge | read logcat at startup | no blocked inline script from Capacitor, or record the WebView version if there is one | not run |

For 3b, the plan's question stands: if a person would notice the lost change, the smallest fix is an immediate
`flush()` on `put()` in the packaged app (a `js/` change with a test); that is the owner's call after the measurement.

## 4. Results

None yet.
