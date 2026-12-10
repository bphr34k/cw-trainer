# Changelog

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
