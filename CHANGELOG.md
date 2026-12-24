# Changelog

## Unreleased

### Docs
- `firmware/pico/BUILD.md`: hardware build guide for the Pico H keyer: parts list, pin map and wiring diagrams by physical pin number, passive buzzer selection and settings, paddle jack identification, optional speed pot, flashing, bench test and troubleshooting.

## v0.10.2 (2026-12-24)

### Copy drills: answer by typing or by sending
- Character, group, word and number copy drills (including the session tests) have an **Answer by: Typing / Sending it (paddle)** switch, remembered between sessions. Sent answers are graded when complete or on the first wrong character, the same as the keyer.
- Guided steps say what they want: listen only, copy (type or send), or send.
- Session 0's digit test reports against its own 80% pass mark (it said "need 90%").
- Number-group sends now count toward session 0's sending readiness.

### Lesson tiles
- Every tile has the same structure: title and badge on one line, the characters on one line (long sets like session 0's digits and session 8's prosigns scale to fit the tile), the copy line, then sending readiness.

## v0.10.1 (2026-12-24)

### Keyer connection (front and center)
- On load, a subdued prompt offers **Connect keyer** or **Continue without it** (with "don't ask when I open the page"). The port list is filtered to keyers only (Arduino RP2040 / MCT3 and CircuitPython Pico USB IDs); if none is plugged in it says **Keyer not found**.
- A keyer approved once reconnects by itself when the page opens or when it's plugged in, with no picker.
- Header chip shows the keyer state (Connect keyer / Keyer ✓ fw) and connects or disconnects on click.
- When a keyer reports keyed output, the page switches to External keyer so drills grade from the keyer's timing.
- Settings has a Hardware keyer card (connect, auto-ask toggle, link to the Timing lab).

### Timing lab
- Moved out of the tab bar into Settings (still at `#timing`).

## v0.10.0 (2026-12-24)

Matches the learning order and rules of the MCT3 keyer (firmware/mct3).

### Lessons
- New **Session 0: Numbers**: numbers listen, send each digit 5 times, digit test (20, pass 80%), whole-number groups (copy and send back). Decimals and punctuation wait for their lessons (. in 3, ? in 4, / in 5, comma in 7).
- Every guided session opens with a **numbers listen**: 1→0→1, each digit 10 times, 30 wpm characters / 22 wpm spacing, the digit shown large; skippable. It replaces the "do today's warm-up first" step and banner.
- All sessions are open. Mastery is still tracked and shown.
- The page opens on Lessons instead of Warm-ups.

### Listen and send back
- Same rules as the keyer: pauses never grade; a group is graded when it's complete or on the first wrong character. The answer stays hidden; a first miss replays it, after a second miss it shows and you send it correctly to move on. Only first tries score. The 3-second "missed" timer is gone. New characters (the intro) stay visible.

### Warm-up
- One warm-up with a level picker: Up to session 0-8 (1 to 0, a 5-group of each learned letter, a mixed line) or Full CW Academy. The level is remembered; Full is always available.
- Forgiving sending: no clock, no word spaces, the expected character shown large; repeated groups (11111) reset the count on a wrong character, mixed groups hold your place; HH restarts the group; finished groups move on by themselves.
- Moved after Practice in the tab order.

### Timing lab
- Setup text covers both keyers: the MCT3 (C++) has one serial port; the CircuitPython Pico uses its second (data) port.

## v0.9.1 (2026-12-11)

### Fix: key click
- With page sidetone off, every key release still jumped the sidetone to full volume and faded it out over 5 ms, which made an audible click on every element whenever the page had focus. The sidetone now glides smoothly from its current level (no jumps, with sidetone on or off) and stays silent when sidetone is off.

## v0.9.0 (2026-12-11)

### Home-screen app and offline
- Published on GitHub Pages: https://bphr34k.github.io/cw-trainer/
- Web app manifest, app icons and a service worker: Add to Home Screen on iPhone/Android opens full screen and works offline after the first load. New versions are offered with a Reload notice rather than swapped in mid-drill.
- Fonts (IBM Plex Sans/Mono, SIL OFL 1.1) are self-hosted. The page makes no third-party requests.

### Timing lab
- Hidden where Web Serial can't work: plain-http servers (the NAS), phones, Safari and Firefox, and frames that block it.

## v0.8.0 (2026-12-11)

### Flow
- Finishing today's warm-up shows a "Continue to Session N" banner (and the same link next to the warm-up badge). It opens the current session and starts its guided session.
- `#lesson-N-run` opens a session and starts the guided session (used by the link).

### Send drills: instant feedback
- Each group flashes green when echoed correctly and red when it goes wrong (on the first wrong character), when skipped, or when missed. The live box flashes with it. First-try scoring is unchanged.
- Listen and send back (and other mimic drills): if nothing is keyed within about 3 s (plus 0.6 s per character) after the cue, the group counts as missed and the drill moves on.

### Firmware v5.1
- USB key write time (HID press/release) is measured, reported as the longest write per second, and left out of the loop-pause count. With deadline timing those writes don't change element length, so the pause count now shows only real stalls. The Timing lab shows the longest USB key write.

## v0.7.0 (2026-12-10)

### Firmware v5 (timing accuracy; keying behavior and settings unchanged)
- Based on v4 measurements at 25 wpm: elements ran a steady 1-2 ms long (worst 3.8 ms), with 30-130 loop passes a minute over 2 ms.
- Elements and spaces end on microsecond deadlines measured from their start; continuous sending chains from the previous deadline so errors can't accumulate. On a simulated Pico, dits and dahs land at 48.0 / 144.0 ms at 25 wpm, squeezes included.
- Garbage collection runs in quiet time (about 1 unit after the key goes quiet, and every 2 s idle). Its duration is reported, not counted as a loop pause.
- The once-a-second loop report is held until the keyer is between elements; one clock read per loop pass; hello re-sent whenever the data port opens.

### Page
- Timing lab: sets DTR on connect (CircuitPython only writes to the data port while DTR is set); shows lines received and the last raw line; warns if the REPL console port was picked.
- Shows the last memory-cleanup time from firmware v5; header shows the Pico's WPM while grading from Pico timing; clears the waiting message once data arrives.

## v0.6.0 (2026-12-10)

### Sending readiness (lesson grid)
- Each open session card shows a Sending status from its last 5 graded sends: On track (timing 80%+), Needs work, or Lagging copy (mastered but timing under 80%). Also shows average character gap (flagged tight or loose) and any spacing weak spots among that session's characters. Advisory only; nothing is gated.
- Graded sends from lesson pages and the guided session are tagged with their session number (`ss` in the timing history). Only sends made after this version count.

### Grading from Pico timing (suggested by KF5JEX)
- With the Timing lab connected, keyed output, External keyer mode and at least 10 paired edges (to learn the clock offset), the decoder takes key-down and key-up times from the Pico's own timestamps. Keyboard key events stop adding marks. Every drill, warm-up and timing-history score is then graded from ground truth.
- "Grade from Pico timing" switch in the Timing lab (on by default) and a "Pico timing" tag in the header while active. Timing-history entries record whether Pico timing was used.

### Fix: external keyer decoding could get stuck
- In straight/external keyer mode the decoder learned dit and dah length with a running average, so one odd first press (a key held during page load, a stray Left Ctrl) could leave it calling everything a dit until the mode was changed in Settings. It now re-fits the dit length from the last 24 marks on every mark, with each mark's influence capped so outliers can't skew it, and recovers within a few elements. A Pico hello seeds the exact speed.

### Firmware v4 and stall visibility (suggested by KF5JEX)
- Firmware v4 sends a once-a-second loop report: longest pause between loop passes, passes over 2 ms, and current WPM.
- The Timing lab shows the longest loop pause (last 10 s) and pauses over 2 ms (last minute), and in iambic mode the keyer element error against ideal length at the current speed. Any error there comes from the firmware, not the operator.

## v0.5.0 (2026-12-10)

### Learning flow (same curriculum)
- **Run today's session** on each lesson page runs warm-up check, new characters (listen and send back), grouped copy, words 3×, words 1×, sending the words, and a readiness check. Each step can be skipped. The readiness check suggests the test once today's grouped copy reaches the character pass mark.
- **Response time:** single-character copy measures time from the end of the sound to the keypress (under 0.7 s is instant). Slow-but-correct answers feed a new "speed" weak spot using the two-strike rule. Results show average response time and the slow count. Test scores and gates are unchanged.

### Games (new tab, completed sessions only)
- **Duck Blind:** each duck sounds a character; type it before it gets away. The window starts at 1.5 s and shrinks with your streak; faster answers score more; 3 lives.
- **Decoy Words:** copy behind. Typing is locked while the word plays, then there's a short window to type it. The window shrinks with your streak; 3 lives.
- Both record hits and misses into the weak-spot stats and keep a best score.

### Practice time
- Active practice time per day and a day streak (5+ minutes a day) shown in the header; a one-time nudge after 30 minutes in a day.

### Fixes
- Drills no longer keep playing or scoring after you leave them: a `GEN` counter bumps on teardown and every drill timer checks it.

## v0.4.0 (2026-12-10)

### Timing history and spacing weak spots
- Every graded send (warm-ups, lesson sending, free sending) with at least 5 character gaps is logged: timing score, average character and word gap, accuracy, and dah:dit ratio for straight key.
- The Send tab shows a Timing history card with the last-10 average, the change vs the 10 sessions before, and trend charts for timing score and character gap.
- Each send report shows how that session compares to the last 10.
- Spacing feeds the weak spots: the gap before each sent character is checked (2.5 to 4.2 units is good). Characters with repeatedly bad spacing are flagged as "spacing" weak spots, using the same two-misses rule.
- Import, export and reset include the timing history.

### Generated QSOs and contest exchanges (`js/qso.js`)
- Ragchews are built from common patterns: optional CQ, greeting by time of day, RST, QTH and name with optional repeats, optional rig/antenna/WX/age, sign-off variations.
- Contest and activation exchanges: CWT (name + number or state), SST (name + state), POTA (5NN + state), Field Day (class + ARRL section), three QSOs per set.
- Missends (off / occasional / frequent): the operator slips one character to a near neighbor (one element off), sends HH (8 dits) and resends the word. The copier is graded on the corrected text.
- New error prosign `^` = HH (8 dits). The decoder still treats 6+ dits as erase.
- `itemCopy` accepts `{play, ans}` items when what's sent differs from what should be copied.
- The call sign generator moved from the Next steps view into `qso.js`.

## v0.3.0 (2026-12-10)

### Timing lab (new tab)
- Connects to the Pico over Web Serial and pairs each Pico-timestamped keyed edge with the browser's keyboard event.
- Two views: **Keyed elements** (what USB and the browser do to the Pico's timing) and **Paddle contacts** (the operator's hand timing).
- Shows edges matched, median / 95th percentile / worst added delay (jitter), and the error in contact length between browser and Pico, plus a per-contact table and CSV export.
- `KHOOK` in keyer.js lets plugins observe raw key events.

### Firmware v3 (`firmware/pico`, now in source control)
- Built on the v2 keyer (the Pico is the keyer, local sidetone, keyed output as one held key). Keying behavior is unchanged.
- Adds a serial timing port: keyed element edges (`K`) and dit/dah paddle contact edges (`D`/`A`), each with the Pico's microsecond timestamp, plus a hello line with output mode, keyer mode and WPM.
- `boot.py` enables the USB data port alongside the normal drive and console. Nothing is locked down.

### Repo
- `.gitattributes` normalizes line endings to LF.
- README: deploy notes (what to serve; Web Serial needs https/localhost).

## v0.2.0 (2026-12-10)

### Structure
- Split the single page into `css/app.css` and ordered scripts under `js/`: core, data, audio, decoder, keyer, report, stats, drills, one file per tab, and app.
- Nav is now built from a tab registry (`tab(id,label,order)`), so a new tab is one file plus one script tag.
- Added CONTRIBUTING.md (how to add a tab or drill, key globals, conventions).
- No behavior changes.

## v0.1.0 (2026-12-10)

First commit to source control. Earlier versions lived as a Claude artifact.

### Grading fixes
- Split the keyer mode into **Straight key** and **External keyer**. In External keyer mode the dah:dit ratio is no longer scored, because the keyer forms the elements.
- Copy scoring lines up what was sent and what was typed by edit distance, so a dropped or extra character doesn't shift the rest and log false mix-ups.
- A character is listed as a weak spot only after repeated misses in its recent attempts (two or more). A single slip doesn't count. Mix-up pairs show only once they repeat.
- Key timing uses the browser's event timestamps (`e.timeStamp`) instead of the time the handler ran, which removes handler delay from straight/external-keyer timing.

### Features already in place
- Koch lessons with mastery gating, CWA warm-ups, decoder with spacing grading, weak-spot drills, practice modes, Call Sign Sprint, and the Next steps tab.
