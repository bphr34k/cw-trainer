# MCT v3 firmware (rev1, bench)

All-in-one keyer + trainer on an RP2040-Zero, in C++. This branch (`mct3`) is a fork of the
Pico keyer (`firmware/pico`, CircuitPython v5.1), which stays on `main` as the reference build.

**rev1 scope:** keyer (Iambic B / A, straight), sidetone, USB keyboard output (Keyed = L-Ctrl;
Paddles = L/R-Ctrl; None), serial timing for the web trainer's Timing lab, OLED status, knob menu,
decoded text, and settings saved to flash. No rig key-out (GP9 is reserved for it).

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

## Knob menu

Speed 10–40 wpm · Mode · Tone 400–1000 Hz · Volume 1–50% · Sidetone · Swap pad · USB out · Buzzer polarity.
Turn to change the value, click for the next setting, and hold 1 s to return to Speed.
