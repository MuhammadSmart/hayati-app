# Quran Journey C: design prototypes

Three interactive design concepts for the Quran area, for the owner's choice before Batch C is built. **Nothing here is part
of the app.** The app's index.html and sw.js never load these files. The prototypes link the app's real tokens and fonts,
and run the real engines (`js/quran-core.js`, `js/quran-plan.js`) over synthetic fixtures.

- [REVIEW.md](REVIEW.md): the audit, the current screens and their problems, conflicts with the specs, the three concepts,
  the five refinement passes, the scores, the recommendation, the component architecture, the C/D boundary, and the risks
  and test plan.
- [BRIEF.md](BRIEF.md): the brief every concept was built against.
- `concepts/<a|b|c>-notes.md` and `concepts/<a|b|c>-passes.md`: each concept's idea and its pass log.
- `shots/current/`: the Quran screens on `main` today. `shots/<a|b|c>/pass0…pass5/`: each pass. `shots/<a|b|c>/final/`: the
  final screenshot set. `shots/compare/`: the final shots of A, B and C side by side, made with `tools/sheet.js`.

## Opening the prototypes

From the repository root:

```powershell
python -m http.server 8790 --bind 127.0.0.1
```

Then open http://127.0.0.1:8790/docs/quran-journey/c-design/

Opening index.html straight from the disk does not work: it reads `quran.json` and `hadith.json` with `fetch`, which
browsers block on `file://`.

## Using them

The grey bar at the top is the prototype's control bar. It is not part of any design.

- **Concept**: A (Editorial Quran Companion), B (Quran Journey Map), C (Personal Quran Workspace).
- **Screen**: the five destinations and their sub-screens: daily home, completion message, Zād hero gallery, confirm sheet,
  memorization, plans, plan builder, plan preview, Mushaf session, guided memorization, self-recitation, difficult-passages
  notebook, journey, Zād library.
- **Fixture**: the person's situation. These are synthetic records, never real data:
  - first use;
  - several plans;
  - a half-done session;
  - a lighter day (al-Baqarah 1–10);
  - back after two weeks;
  - day complete;
  - revision only, with new memorization paused;
  - complete hafiz;
  - beginner;
  - last five juz with no plan;
  - scattered passages.
- **Theme**, **Lang** (العربية / English), **Width**: the width resizes the app area to 320–1440 px without resizing the
  window, through container queries.
- **Motivation**: full, reduced or hidden, the Zād preference.
- **Hide bar**: hides the control bar. Alt+Shift+P brings it back.

The settings live in the URL, so a view can be shared or reopened. For example:
`index.html?c=B&s=hifz&f=scattered&t=dark&l=en&w=390`.

Inside a concept, buttons work as they would in the app: start a session, select juz, step through the builder, reveal
ayahs. The browser's Back button returns to the previous screen. Nothing is saved: each reload starts from the fixture.

## Screenshots

```sh
CHROME_PATH="/c/Program Files/Google/Chrome/Application/chrome.exe" node docs/quran-journey/c-design/tools/shot.js out "c=A&s=wird&f=multi@390x844" --axe
```

The tool waits for the fonts and quran.json, fixes the clock to the fixture day, saves a JPEG, and prints:

- horizontal overflow;
- controls under 44 px;
- page errors;
- with `--axe`, serious and critical axe-core violations.
