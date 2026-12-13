# Hayati (حياتي)

A calm, local-first Islamic life dashboard and a worthwhile place to spend free time (Explore, Learn, Library, Play).
It is a static PWA in Arabic first, with an English toggle: no build step, no framework, no server, no accounts and no
tracking. All data stays in the browser (localStorage and IndexedDB) and moves only through backup files you download.

Live: https://muhammadsmart.github.io/hayati-app/

## Run locally

```sh
python3 -m http.server 8790 --bind 127.0.0.1
```

Then open http://127.0.0.1:8790/

## Run tests

```sh
npm install
npm test
```

The end-to-end suites drive a system Chrome through playwright-core; set `CHROME_PATH` if Chrome is not found
automatically.

## More

- [AGENTS.md](AGENTS.md): layout, script load order, commands and the rules every change must keep.
- [docs/PROJECT_OVERVIEW.md](docs/PROJECT_OVERVIEW.md): what the app does and how it is structured.
- [docs/](docs/): design system, content architecture, audits and release guides.
