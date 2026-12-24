# CW Trainer

A browser-based Morse code (CW) trainer: Koch-style lessons with mastery tracking, a scalable CW Academy sending warm-up, and a paddle decoder that grades both *what* you send and *how* you send it.

**Live:** https://bphr34k.github.io/cw-trainer/

## Features

- **Lessons**: Session 0 (numbers), then eight sessions following K5LN's Koch-method manual. All sessions are open; pass the character test and word assessment to master one. **Run today's session** walks through the drills in order (numbers listen 1→0→1, new characters, grouped copy, words, sending) and says when you're ready for the test. Same order and rules as the MCT3 keyer.
- **Warm-up**: one warm-up with a level picker: up to your current session (numbers plus the letters you know) or the full CW Academy "Everyday Send Code" (WR7Q). Forgiving sending: no clock, no word spaces.
- **Send / decoder**: built-in iambic A/B keyer, straight-key and external-keyer modes, live decode, and spacing/timing grading with a keying timeline.
- **Weak spots**: per-character copy, send and spacing tracking that weights every drill. A character needs repeated misses (or repeatedly bad spacing before it) to be flagged, and a mix-up pair needs to repeat.
- **Timing history**: every graded send is logged; the Send tab shows the trend of timing score and character spacing.
- **Response time**: single-character copy times each answer; slow-but-correct characters become "speed" weak spots (instant recognition, CW Academy style).
- **Games**: *Duck Blind* (instant characters) and *Decoy Words* (copy behind), built only from completed sessions.
- **Practice time**: today's minutes and day streak in the header, with a break nudge after 30 minutes.
- **Practice**: words, phrases, Koch groups, call signs, numbers, plus generated ragchews and CWT, SST, POTA and Field Day exchanges, with optional realistic missends (error, HH, resend).
- **Call Sign Sprint**: RufzXP-style adaptive-speed call sign copy.
- **Next steps**: pointers to LCWO, RufzXP, Morse Runner CE and Morse Walker.
- **Hardware keyer**: connect your MCT3 or Pico keyer from the prompt on load or the header chip (the port list shows only keyers; an approved keyer reconnects by itself). Drills then grade from the keyer's own timing.
- **Timing lab** (under Settings): reads keyer timestamps over Web Serial. It shows true element and paddle-contact timing, how much delay USB and the browser add, and firmware loop pauses. While connected it can grade every drill from the Pico's timestamps instead of keyboard events.
- **Sending readiness**: each session card shows whether your sending timing is keeping up with your copy (advisory only).

## Keyer input

| Input | Dit | Dah |
|---|---|---|
| Morse Mania-style | `[` | `]` |
| Vail-style | Left Ctrl | Right Ctrl |

Custom keys can be learned under **Settings → Key test & mapping**. Use **External keyer** mode for a Pico or other hardware keyer that forms the elements itself. Use **Straight key** for a hand key; only Straight key mode grades the dah:dit ratio.

## iPhone / Android (home-screen app)

Open https://bphr34k.github.io/cw-trainer/ in Safari (iPhone) or Chrome (Android), then **Share → Add to Home Screen** (Android: **Install app**). It opens full screen like an app and works offline after the first load; progress saved by a home-screen app isn't cleared by Safari's 7-day rule. When a new version is published, the app offers a **Reload**.

Phones have no Web Serial, so the Timing lab and grading from Pico timing are desktop-only (Chrome or Edge). Drills on a phone grade from keyboard events. With the Pico keyer, check **Settings → Key test** first: the Pico sends Left Ctrl, and the log should show its keydown/keyup.

## Deploying

Only `index.html`, `manifest.webmanifest`, `sw.js`, `css/`, `js/`, `fonts/` and `icons/` are served. The docs, `firmware/` and the git files stay out of the web folder. Fonts are self-hosted, so the page makes no third-party requests.

The Timing lab needs Web Serial, which only works in a secure context: `https://` (e.g. GitHub Pages), `localhost`, or a local file. On a plain `http://` LAN server, every tab works except the Timing lab's Connect button.

## Data

Progress lives in the browser's `localStorage` (`cwtrainer.v1`). Use **Settings → Progress** to export or import it. Nothing is sent to a server.

## Running locally

No build step. Open `index.html` in Chrome or Edge (it works from `file://`), or serve the folder with any static server.

## Layout

```
index.html          page shell and script load order
css/app.css         all styles
js/core.js          Morse tables, helpers, saved state (S), tab registry (V, TABS, tab())
js/data.js          lesson ladder and CWA warm-up text
js/audio.js         tone generator: play(), stopPlay()
js/decoder.js       marks to characters; spacing stats
js/keyer.js         iambic/straight/external keyer, key mapping, key log
js/report.js        timing score, spacing report, keying timeline
js/stats.js         copy/send error tracking, weak spots, mix-up alignment
js/drills.js        drill engines: groupCopy, charCopy, itemCopy, sendSess
js/qso.js           QSO and contest exchange generator, missends, call signs
js/usage.js         practice time per day, streak, break nudge
js/views/*.js       one file per tab
js/app.js           nav and routing, service worker registration (load last)
sw.js               offline cache (bump VERSION and update FILES every release)
manifest.webmanifest  home-screen app name, colors, icons
fonts/              IBM Plex Sans/Mono (SIL OFL 1.1)
icons/              app and home-screen icons
firmware/pico/      CircuitPython firmware for the Pico keyer, plus BUILD.md hardware guide (not part of the web deploy)
```

Plain classic scripts that share one global scope, loaded in order. See [CONTRIBUTING.md](CONTRIBUTING.md) to add a tab or drill.

## Roadmap

1. ~~Grading fixes~~ (v0.1.0)
2. ~~Source control and GitHub Pages~~ (v0.1.0)
3. ~~Modular layout plus contributor guide~~ (v0.2.0)
4. ~~Web Serial debug port: timestamped paddle events from the Pico~~ (v0.3.0)
5. ~~Timing history, with spacing errors feeding the weak spots~~ (v0.4.0)
6. ~~Pattern-based QSO generator with realistic missends~~ (v0.4.0)

## Credits

- K5LN Koch-method manual (lesson order and word lists)
- CW Academy / CWops: "Everyday Send Code" by WR7Q
- Feedback: Dave V., KF5JEX

## License

MIT. See [LICENSE](LICENSE).
