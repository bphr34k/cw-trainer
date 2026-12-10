# Changelog

## v0.1.0 (2026-12-10)

First commit to source control. Earlier versions lived as a Claude artifact.

### Grading fixes
- Split the keyer mode into **Straight key** and **External keyer**. In External keyer mode the dah:dit ratio is no longer scored, because the keyer forms the elements.
- Copy scoring lines up what was sent and what was typed by edit distance, so a dropped or extra character doesn't shift the rest and log false mix-ups.
- A character is listed as a weak spot only after repeated misses in its recent attempts (two or more). A single slip doesn't count. Mix-up pairs show only once they repeat.
- Key timing uses the browser's event timestamps (`e.timeStamp`) instead of the time the handler ran, which removes handler delay from straight/external-keyer timing.

### Features already in place
- Koch lessons with mastery gating, CWA warm-ups, decoder with spacing grading, weak-spot drills, practice modes, Call Sign Sprint, and the Next steps tab.
