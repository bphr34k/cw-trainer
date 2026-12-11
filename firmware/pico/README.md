# Pico CW keyer firmware

CircuitPython firmware for a Raspberry Pi Pico (RP2040). The Pico is the keyer (iambic A/B or straight key) with its own sidetone buzzer. It sends the keyed signal to the phone or PC as a single held key, so the app just records timing. It started from W5EKC's Morse Mania interface design.

## Wiring (Pico pin numbers)

| Connection | Pico pin |
|---|---|
| Paddle tip | pin 26 (GP20) |
| Paddle ring | pin 27 (GP21) |
| Paddle sleeve | pin 28 (GND) |
| Buzzer module I/O | pin 29 (GP22) |
| Buzzer VCC / GND | pin 36 (3V3 OUT) / pin 28 |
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
L <max_gap_us> <passes_over_2ms> <wpm>            loop report, once a second (v4)
```

Keying is unchanged. Serial writes have a 10 ms timeout, so a stalled host can't hold up the keyer.

The loop report (v4) shows whether CircuitPython itself stalls: garbage collection or a slow USB write pauses the loop, and an edge during a pause gets a late timestamp that looks like operator timing. The Timing lab shows the longest pause and how many passes ran over 2 ms. In iambic mode it also compares each keyed element to its ideal length at the current speed. The Pico forms those elements, so any error there comes from the firmware.

If pauses show up, the planned fixes in order are: run `gc.collect()` while the keyer is idle between characters, reuse a preallocated buffer for serial lines, and only then move edge timestamping to interrupts (C or MicroPython).

## Versions

- **v4**: once-a-second loop-time report (longest pause, passes over 2 ms, current WPM). Keying unchanged.
- **v3**: serial timing port (keyed and paddle edges, µs timestamps); `boot.py` enables the data port without locking anything down.
- **v2**: the Pico is the keyer (iambic A/B or straight), local sidetone on GP22, keyed output as one held key (Left Ctrl), optional speed pot.
- **v1**: W5EKC-style paddle passthrough (`[` / `]` keys), debounce, reconnect after the host sleeps.
