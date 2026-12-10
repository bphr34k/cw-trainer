# CW Trainer

A browser-based Morse code (CW) trainer: Koch-style lessons with mastery gating, CW Academy daily sending warm-ups, and a paddle decoder that grades both *what* you send and *how* you send it.

**Live:** https://bphr34k.github.io/cw-trainer/

## Features

- **Lessons**: eight sessions following K5LN's Koch-method manual. Pass the character test and word assessment to unlock the next session.
- **Daily warm-ups**: CW Academy "Everyday Send Code" (WR7Q) numbers, warm-up, exercise and drill lines, sent and graded.
- **Send / decoder**: built-in iambic A/B keyer, straight-key and external-keyer modes, live decode, and spacing/timing grading with a keying timeline.
- **Weak spots**: per-character copy and send error tracking that weights every drill. A character needs repeated misses to be flagged, and a mix-up pair needs to repeat.
- **Practice**: words, phrases, Koch groups, call signs, numbers and QSO exchanges.
- **Call Sign Sprint**: RufzXP-style adaptive-speed call sign copy.
- **Next steps**: pointers to LCWO, RufzXP, Morse Runner CE and Morse Walker.

## Keyer input

| Input | Dit | Dah |
|---|---|---|
| Morse Mania-style | `[` | `]` |
| Vail-style | Left Ctrl | Right Ctrl |

Custom keys can be learned under **Settings → Key test & mapping**. Use **External keyer** mode for a Pico or other hardware keyer that forms the elements itself. Use **Straight key** for a hand key; only Straight key mode grades the dah:dit ratio.

## Data

Progress lives in the browser's `localStorage` (`cwtrainer.v1`). Use **Settings → Progress** to export or import it. Nothing is sent to a server.

## Running locally

It's a single static page with no build step. Open `index.html` in Chrome or Edge, or serve the folder with any static server.

## Roadmap

1. ~~Grading fixes~~ (v0.1.0)
2. ~~Source control and GitHub Pages~~ (v0.1.0)
3. Modular layout (audio, keyer, decoder, scoring, drills, views) plus a short contributor guide
4. Web Serial debug port: timestamped paddle events from the Pico for ground-truth timing
5. Timing history, with spacing errors feeding the weak spots
6. Pattern-based QSO generator (ragchew and contest exchanges) with realistic missends and corrections

## Credits

- K5LN Koch-method manual (lesson order and word lists)
- CW Academy / CWops: "Everyday Send Code" by WR7Q
- Feedback: Dave V., KF5JEX

## License

MIT. See [LICENSE](LICENSE).
