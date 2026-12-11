# Changelog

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
