# Pico CW keyer firmware

CircuitPython firmware for a Raspberry Pi Pico (RP2040). The Pico is the keyer (iambic A/B or straight key) with its own sidetone buzzer. It sends the keyed signal to the phone or PC as a single held key, so the app just records timing. It started from W5EKC's Morse Mania interface design.

## Wiring (Pico pin numbers)

Full build guide with pin diagrams, buzzer selection, bench test and troubleshooting: [BUILD.md](BUILD.md).

| Connection | Pico pin |
|---|---|
| Paddle tip | pin 26 (GP20) |
| Paddle ring | pin 27 (GP21) |
| Paddle sleeve | pin 28 (GND) |
| Buzzer module I/O | pin 29 (GP22) |
| Buzzer VCC / GND | pin 36 (3V3 OUT) / pin 38 (any GND; pin 28 works too) |
| Speed pot wiper (optional, 10k) | pin 31 (GP26/A0); ends to pin 36 and pin 33 (AGND) |

## Install

1. Flash CircuitPython 10.x for the Pico.
2. Copy `adafruit_hid` from the CircuitPython 10.x library bundle into `CIRCUITPY/lib/`.
3. Copy `code.py` and `boot.py` to `CIRCUITPY/`, then unplug and replug (boot.py only runs at power-up).

Settings are at the top of `code.py`: keyer mode, WPM, paddle swap, sidetone tone and volume, and the USB output (`keyed`, `paddles` or `none`).

In the CW Trainer, set **Settings → Keyer → External keyer** and turn off the page sidetone.

## Timing lab (serial data port)

`boot.py` adds a second USB serial port, the data port, next to the normal REPL console. The CIRCUITPY drive and console stay available. Set `SERIAL_DATA = False` in `boot.py` to go back to stock USB devices.

When the trainer's **Timing lab** has the data port open, firmware v3 reports, with the Pico's own microsecond timestamps:

- every **keyed element** edge (`K`): what the Pico actually sent, to compare with what the browser saw
- every **paddle contact** edge (`D` / `A`): your hand timing

```
H CWT fw=4 out=keyed mode=iambic_b wpm=25         hello, sent when the port opens
E <seq> <pico_us> <K|D|A> <1|0>                   1 = on/closed, 0 = off/open
L <max_gap_us> <passes_over_2ms> <wpm> <gc_us> <hid_us>   loop report, once a second (v4; gc_us v5; hid_us v5.1)
```

Keying is unchanged. Serial writes have a 10 ms timeout, so a stalled host can't hold up the keyer.

The loop report (v4) shows whether CircuitPython itself stalls: garbage collection or a slow USB write pauses the loop, and an edge during a pause gets a late timestamp that looks like operator timing. The Timing lab shows the longest pause and how many passes ran over 2 ms. In iambic mode it also compares each keyed element to its ideal length at the current speed. The Pico forms those elements, so any error there comes from the firmware.

v4 measurements at 25 wpm showed elements running a steady 1-2 ms long (worst 3.8 ms) and about 30-130 loop passes a minute over 2 ms. v5 addresses this:

- **Microsecond deadlines:** each element and space ends on an absolute deadline measured from its start, and back-to-back elements chain from the previous deadline, so timing errors can't accumulate.
- **Quiet-time garbage collection:** `gc.collect()` runs about one unit after the key goes quiet (inside the character gap) and every 2 s while idle, so automatic collection rarely lands inside an element. Its duration is reported and not counted as a loop pause. A paddle press that arrives during a collection is seen up to that many ms late, but only at the start of a character, never inside one.
- **Reports never interrupt timing:** the once-a-second loop report waits until the keyer is between elements.

If stalls still show up after v5, the next steps are a preallocated buffer for serial lines and then interrupt-timestamped edges (C or MicroPython).

## Versions

- **v5.1**: USB key write time measured, reported (longest per second) and left out of the loop-pause count, so the pause count shows only real stalls.
- **v5**: microsecond element deadlines (chained), quiet-time garbage collection, loop report deferred while keying, hello re-sent on every port open, GC time in the loop report. Keying and settings unchanged.
- **v4**: once-a-second loop-time report (longest pause, passes over 2 ms, current WPM). Keying unchanged.
- **v3**: serial timing port (keyed and paddle edges, µs timestamps); `boot.py` enables the data port without locking anything down.
- **v2**: the Pico is the keyer (iambic A/B or straight), local sidetone on GP22, keyed output as one held key (Left Ctrl), optional speed pot.
- **v1**: W5EKC-style paddle passthrough (`[` / `]` keys), debounce, reconnect after the host sleeps.
