# MCT v3 firmware (r2: trainer)

All-in-one keyer + trainer on an RP2040-Zero, in C++. This branch (`mct3`) is a fork of the
Pico keyer (`firmware/pico`, CircuitPython v5.1), which stays on `main` as the reference build.

**r2 adds the trainer:** Koch lessons, listen and send back, and the CW Academy warm-up, using the
same content and pass marks as the web trainer (`content.h` is generated from `js/data.js`).

**rev1 scope (still the base):** keyer (Iambic B / A, straight), sidetone, USB keyboard output (Keyed = L-Ctrl;
Paddles = L/R-Ctrl; None), serial timing for the web trainer's Timing lab, OLED status, knob menu,
decoded text, and settings saved to flash. No rig key-out (GP9 is reserved for it).

Code: `main.cpp` (entry points), `keyer.cpp` (core 1: keyer + trainer playback), `link.cpp` (USB), `ui.cpp` (screen, knob, decoder), `app.cpp` (menu and trainer), `store.cpp` (flash), `morse.cpp`, `content.h`, `bigfont.h` (full-screen characters). `mct3.ino` is intentionally empty.

Wiring: see [WIRING.md](WIRING.md).

## Timing: why this matches v5.1

- **Core 1 runs only the keyer.** The keying rules are the same as v5.1: element and space ends are absolute microsecond deadlines measured from the element's start, and continuous sending chains each element from the previous deadline. Mode B memory, squeeze alternation, and 5 ms debounce are unchanged.
- **No garbage collector.** CircuitPython's pauses are gone, so the `gc` field in the `L` line always reads 0.
- **Core 0 owns USB, the screen, and the knob.** The screen redraws one character per pass (~0.3 ms), so a key report is never held behind a full-screen refresh.
- **Flash saves happen only while idle.** A save pauses core 1 for a few ms, so it waits 3 s after your last change and runs only when nothing is keyed.

## Serial protocol (unchanged)

```
H CWT fw=mct3-r1 out=keyed mode=iambic_b wpm=25
E <seq> <us> <K|D|A> <1|0>
L <max_gap_us> <passes_over_2ms> <wpm> 0 <max_hid_us>
```

The C++ build has **one** COM port: it carries serial timing and needs no boot.py. In the Timing lab, pick that port.

## Build

Arduino IDE 2: install the board package "Raspberry Pi Pico/RP2040" by Earle Philhower, plus the U8g2 library. Then select board **Waveshare RP2040 Zero** and open `mct3.ino`.

arduino-cli:
```
arduino-cli compile --fqbn rp2040:rp2040:waveshare_rp2040_zero --output-dir build .
```

## Flash

1. Hold **BOOT**, tap **RESET**, then release BOOT. A drive named `RPI-RP2` appears.
2. Copy `build/mct3.ino.uf2` onto that drive. The board reboots into the firmware.

Arduino IDE can also upload directly once the board has been flashed once.

## Timing gate (must pass before screen/trainer work continues)

Run the same test as v5.1: open the Timing lab in Chrome on the PC, click Connect, and pick the MCT3 port. Then send about 2 minutes of mixed squeezes and text at 25 wpm.

| Metric | v5.1 result | rev1 must be |
|---|---|---|
| Keyer element error, average | 0.2 ms | ≤ 0.2 ms |
| Keyer element error, worst | 1.7 ms | ≤ 1.7 ms |
| Loop pauses over 2 ms | 19/min | fewer |

If rev1 misses any of these, fix it before adding features.

## Using it

**Knob:** hold 1 s = back one level (from the keyer, hold opens the menu; from the menu, hold returns to the keyer).
In lists, turn to move (the list wraps around) and click to choose. In Settings, click a setting to edit it
(marked `>`), turn to change the value, click again to finish.

| Menu | What it does | Turn | Click |
|---|---|---|---|
| Keyer | Plain keyer; decoded text on screen | Key speed | Clear the text |
| Lessons | Session 0 (numbers), then K5LN Koch sessions 1-8, all open | Pick a session | Start |
| Listen & send | Hear a character, group or word and send it back, endless | Chars / Groups / Words | Hear it again |
| Warm-up | Pick a level, then send what's shown | Level (S0-S8, Full) | Start |
| Games | Call Sign Sprint: start speed, 25 or 50 calls | Move / change while editing | Edit / Go |
| Settings | Everything below | Move / change while editing | Edit / done |

**Every lesson opens with a numbers listen:** 1 to 0 and back to 1, each digit 10 times, at 30 wpm
characters with 22 wpm spacing (about 3.6 minutes), the digit shown large. Listen only; click skips it.

**Session 0 (numbers):** the listen, then send each digit 5 times (warm-up style, a mistake resets the
count), a 20-digit drill (pass 80 %), then whole-number groups. Decimals and punctuation wait for their
lessons (period in session 3, ? in 4, / in 5, comma in 7).

**Sessions 1-8** run: numbers listen, new characters (send each back twice), 20 characters, 5 four-character
groups, 10 words, then calls and numbers. Mastery: 90 % characters and 70 % words, first try only.
Calls and numbers get their own score and never decide mastery. All sessions stay open; mastery is
shown on the list. In a lesson, turning the knob skips to the next step (Large text adds pause and back, below).

**Lessons in Large text (Settings > Text > Large):** the instructions go away and the character fills the
blue part of the screen. The two yellow lines keep only where you are and what's happening. The knob
works like a player:

| Knob | Listening, sending digits, new characters | Scored drills (chars, groups, words, calls) |
|---|---|---|
| Click | Pause / resume | Pause / resume |
| Turn right | Next digit or character | Next step |
| Turn left | Back one | Hear it again |
| Hold | Back to the lesson list | Back to the lesson list |

Paused shows a pause symbol; resuming shows a play symbol for 0.8 s, then the character, then the sound
starts the current item over. A pause never counts against you, and sending while paused isn't graded. A
half-sent group starts over. One spin of the knob never crosses more than one step. In drills the answer
shows as `?`, then as the characters you've sent correctly. Small text keeps the original screens and knob.

**Listen and send back (and lessons):** the answer stays hidden until you've sent it. Pauses never count
against you: an answer is graded only when it's complete or a character is wrong. A first miss replays it;
after a second miss the answer shows and you send it correctly to move on. Only first-try answers count
toward the score and mastery. "OK 640ms" is your response time from the end of the playback to your first key.
Characters you miss come up more often. Press the paddle during playback to cut it short.

**Warm-up:** one warm-up, scaled to a level you pick (it remembers your choice). Level S0-S8 = 1 to 0,
then a 5-group of each letter learned up to that session, then a line of those letters mixed. Full = the
whole CW Academy Everyday Send Code, always available. No clock and no word spaces: the character it
wants shows large, the group below with a cursor. In a repeated group (11111, EEEEE) a wrong character
starts the count over; in a mixed group it holds your place. A finished group moves on by itself.

**Call Sign Sprint** (RufzXP-style, same as the web trainer's): each call plays once at the current speed and
you send it back. Right: +2 wpm. Wrong: -3 wpm, one try. Points = characters x wpm; clicking to hear it
again halves that call's points. Only full runs count toward the best score and peak speed.

**HH** (7 or more dits, the error sign) starts the current item or group over, with no penalty.

**Prosigns** show as the web trainer's stand-ins: `+` AR, `=` BT, `*` SK, `&` AS, `~` BK, `(` KN.
`_` on the keyer screen means the decoder didn't recognise the character.

## Settings

Key speed 10-40 wpm · Reset progress (click, turn to YES, click; clears lesson scores and mastery, keeps settings) · Mode (Iambic B / A, Straight) · Call (click to enter: send it with the paddle,
or turn to dial each letter, click for the next letter, click past the end or hold to save) · Top line
(Call = your callsign in double size on the keyer screen, or Status) · Text (Small 4x16 / Large 3x8
on the keyer screen; Large also gives full-screen lessons) · Auto clear (Off / 15 / 30 / 60 s) · Copy char and Copy eff (trainer playback
speed, Farnsworth; default 20/15) · Tone 400-1000 Hz · Volume 1-50 % · Sidetone · Swap pad ·
USB out (Keyed / Paddles / None) · Buzzer polarity.

Settings and lesson progress save themselves 3 s after the last change.
