# Building the Pico H CW keyer

This is the hardware build for the keyer that runs [`code.py`](code.py) (firmware v5.1). It covers the parts list, every connection by physical pin number, the passive buzzer, flashing, a bench test and troubleshooting. The board needs no soldering to the Pico itself: the Pico H ships with its headers fitted, so everything connects with jumper wires.

![Pico H pin map for the CW keyer](img/pico-h-keyer-pinmap.svg)

## Parts

| Qty | Part | Notes |
|---|---|---|
| 1 | Raspberry Pi Pico H (RP2040) | The "H" has headers already soldered. A plain Pico or Pico WH works too, but the plain Pico needs headers soldered on. |
| 1 | Passive buzzer module, 3-pin (VCC, I/O, GND) | Must be **passive**. See [Choosing the buzzer](#choosing-the-buzzer). |
| 1 | 3.5 mm stereo (TRS) jack | Panel-mount jack or a small breakout board with T, R and S pads. Must be stereo (3 contacts), not mono. |
| 6 | Female-to-female jumper wires (Dupont) | 10-20 cm. Use female-to-bare-wire jumpers if the jack has solder lugs. |
| 1 | Micro-USB **data** cable | A charge-only cable powers the Pico but the computer never sees it. |
| 1 | Iambic paddle (or straight key) with a 3.5 mm stereo plug | |
| 0-1 | 10k linear potentiometer (optional) | Speed control. Set `USE_SPEED_POT = True` in `code.py`. |
| 0-1 | Enclosure (optional) | Anything that leaves the USB port and the jack reachable. |

Tools: a multimeter with a continuity beeper (to identify the jack's contacts), and a soldering iron only if your jack has solder lugs.

## Reading the pins

Hold the Pico H **component side up with the USB port at the top**. That is the view in every diagram here.

- **Pin 1** is top left, next to the USB port. The left row counts **1 to 20 going down**.
- The right row counts **21 at the bottom to 40 at the top** (pin 40 is top right, next to USB).
- **Square pads are ground**: pins 3, 8, 13, 18, 23, 28, 33 and 38. On the Pico H you can still see the square pad shape around the header pin. Use them as landmarks when counting.
- The **GPxx names are printed on the underside** of the board. Flip it over to confirm a pin before plugging a wire on.
- The small 3-pin connector at the bottom edge is the **debug (SWD) port**. It is not used here; nothing plugs into it.

Every keyer connection is on the **right-hand row**, in two tight groups:

- **Pins 26-29** (four in a row, counting up from the bottom): paddle tip, paddle ring, ground, buzzer signal.
- **Pins 36 and 38** (near the top): 3.3 V and ground for the buzzer.

A quick way to find pin 26: start at pin 21 (bottom right), count up five. Pin 28 is the square ground pad two above it.

## Connection table

| From | To Pico pin | Pico name | Wire colour (suggested) |
|---|---|---|---|
| Jack **T** (tip) | **26** | GP20 | blue |
| Jack **R** (ring) | **27** | GP21 | green |
| Jack **S** (sleeve) | **28** | GND | black |
| Buzzer **I/O** (or **S**) | **29** | GP22 | orange |
| Buzzer **VCC** (or **+**) | **36** | 3V3 (OUT) | red |
| Buzzer **GND** (or **-**) | **38** | GND | black |
| *Optional:* pot wiper (middle lug) | **31** | GP26 / ADC0 | purple |
| *Optional:* pot end lug A | **36** | 3V3 (OUT) | red (splice with buzzer VCC) |
| *Optional:* pot end lug B | **33** | AGND | black |

Any ground pin works for the buzzer. Pin 38 is suggested because it sits two pins above 3V3 and keeps one wire per header pin (pin 28 already carries the paddle sleeve). The firmware comments list pin 28 for both, which is the same electrical connection.

> **Never connect anything to pin 40 (VBUS) or 39 (VSYS).** Those carry 5 V from USB. The buzzer and pot run from pin 36 (3.3 V) only. Feeding 5 V into a GPIO pin will damage the Pico.

![Wiring diagram: jack, buzzer and pot to the Pico H right header](img/keyer-wiring.svg)

(The header pins are drawn sticking out of both sides of the board so the wires don't cross. On the real board each wire simply plugs onto that pin.)

## Choosing the buzzer

The firmware makes the sidetone itself, as a square wave at `TONE_HZ` (700 Hz by default) on GP22. That needs a **passive** buzzer, which plays whatever frequency it is fed. An **active** buzzer has its own oscillator and only beeps at its fixed pitch, so the tone setting and the volume setting do nothing.

How to tell them apart:

| | Passive (use this) | Active (don't) |
|---|---|---|
| Underside of the buzzer can | Open: you can see a green circuit board | Sealed with black epoxy |
| Height | Usually a little shorter | Usually a little taller |
| Resistance across the two buzzer leads | About 8-16 ohms | Hundreds of ohms or open |
| Touch it to 3.3 V and GND | A click, no tone | A continuous beep |
| Sticker on top | Often none | Often "remove seal after washing" |

### Which module type, and the one setting that goes with it

**3-pin module labelled VCC / I/O / GND (default).** Most of these have a small PNP transistor on board and are "low-level trigger": the buzzer sounds when I/O is pulled low. That matches the shipped setting:

```python
BUZZER_ACTIVE_LOW = True
```

**Bare buzzer, or a module with only S and - used (for example the KY-006 style board, whose middle pin is often unconnected).** There is no transistor, so the Pico drives the buzzer directly. Wire **+ / S to pin 29 through a 100 ohm resistor**, **- to a GND pin**, leave VCC unconnected, and set:

```python
BUZZER_ACTIVE_LOW = False
```

If you get the setting backwards you'll know immediately: the buzzer hums or clicks constantly while the key is up and goes quiet (or changes tone) when you key. Flip the setting and copy `code.py` again.

### Volume

`VOLUME` is the PWM duty cycle, 0.0 to 1.0. The shipped value, `0.02`, is deliberately quiet for desk practice next to a computer. A piezo is loudest near `0.5`. Try `0.1` to `0.25` for a room, and set `SIDETONE = False` to silence it completely (keying still works).

## The paddle jack

The firmware reads two contacts against ground, with the Pico's internal pull-ups, so no resistors are needed:

- **Tip** -> pin 26 (GP20)
- **Ring** -> pin 27 (GP21)
- **Sleeve** -> pin 28 (GND)

Standard paddle wiring is tip = dit, ring = dah. The shipped `code.py` has `SWAP_PADDLES = True` because the prototype's jack came out reversed. If your dits and dahs are backwards, flip that one setting rather than rewiring.

**Finding T, R and S on an unmarked jack:** plug the paddle (or any stereo 3.5 mm plug) in, set the meter to continuity, and touch one probe to each lug in turn:

- The lug that beeps against the **plug's tip** is **T**.
- The lug that beeps against the **middle ring** is **R**.
- The lug that beeps against the **long barrel nearest the cable** is **S**.

Many panel jacks also have extra "switch" lugs that open when a plug is inserted. Leave those unconnected.

**Straight key:** wire it to tip and sleeve and set `KEYER_MODE = "straight"`. In straight mode either contact keys.

## Optional speed pot

A 10k linear pot gives live WPM control between `WPM_MIN` and `WPM_MAX` (10 to 35 by default).

1. Middle lug (wiper) -> pin 31 (GP26 / ADC0).
2. One outer lug -> pin 36 (3V3). This shares pin 36 with the buzzer VCC, so join the two wires (a short pigtail or a Y-splice) onto one jumper.
3. Other outer lug -> pin 33 (AGND).
4. Set `USE_SPEED_POT = True` in `code.py`.

If turning the knob clockwise slows it down, swap the two outer lugs.

## Assembly order

1. Unplug USB. Never move jumpers on a powered board.
2. Identify T, R and S on the jack (see above) and attach the three jack wires.
3. Plug the jack wires onto pins **26, 27, 28**. Count from pin 21 at the bottom right, and confirm against the underside labels.
4. Plug the buzzer onto pins **29 (I/O), 36 (VCC), 38 (GND)**.
5. If fitting the pot, wire pins **31, 33** and the shared **36**.
6. Check every wire against the [connection table](#connection-table) before plugging in USB. In particular, check that nothing is on pins 39 or 40.

## Flash the firmware

1. Hold the **BOOTSEL** button and plug the Pico into the computer. It appears as a drive called **RPI-RP2**.
2. Copy the CircuitPython **10.x** UF2 for the **Raspberry Pi Pico** (RP2040) onto that drive. The Pico reboots and appears as **CIRCUITPY**.
3. From the matching CircuitPython 10.x library bundle, copy the `adafruit_hid` folder into `CIRCUITPY/lib/`.
4. Copy [`boot.py`](boot.py) and [`code.py`](code.py) from this folder to the root of `CIRCUITPY`.
5. Edit the settings at the top of `code.py` for your hardware (see below), save, then **unplug and replug**. `boot.py` only runs at power-up.

Settings you are most likely to change for your build:

| Setting | Default | Change it when |
|---|---|---|
| `BUZZER_ACTIVE_LOW` | `True` | Bare buzzer or S/- module: set `False` |
| `SWAP_PADDLES` | `True` | Dits and dahs come out reversed |
| `VOLUME` | `0.02` | Sidetone too quiet or loud |
| `TONE_HZ` | `700` | Preferred sidetone pitch |
| `KEYER_MODE` | `"iambic_b"` | `"iambic_a"` or `"straight"` |
| `WPM` / `USE_SPEED_POT` | `25` / `False` | Fixed speed, or pot fitted |
| `OUTPUT` | `"keyed"` | `"none"` for a stand-alone practice oscillator |

## Bench test

1. **Power:** plug in USB. The CIRCUITPY drive appears. Nothing should sound.
2. **Dit paddle:** press it. You hear a string of short tones and the Pico's green LED flashes with each one.
3. **Dah paddle:** press it. Long tones, LED in step.
4. **Squeeze:** hold both. Alternating dit-dah.
5. **Computer side:** open the CW Trainer, go to **Settings → Key test**, and key a few characters. The log shows Left Ctrl keydown/keyup in step with the tone.
6. **Trainer setup:** set **Settings → Keyer → External keyer** and turn off the page sidetone, so you hear only the Pico's buzzer.
7. **Timing lab (optional, desktop Chrome or Edge):** connect to the Pico's data port. The hello line should report `fw=` and your WPM, and keyed elements at 25 wpm should land at 48 ms (dit) and 144 ms (dah).

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Buzzer hums or clicks with the key up, quiet when keyed | `BUZZER_ACTIVE_LOW` wrong for your module | Flip it, copy `code.py` again |
| One fixed-pitch beep, volume and tone settings ignored | Active buzzer | Swap for a passive buzzer |
| No sound, LED does flash | Buzzer wiring, or `SIDETONE = False`, or `VOLUME` too low | Check pins 29/36/38, then settings |
| No sound and no LED | Paddle not reaching the Pico | Check pins 26/27/28 and the jack's T/R/S |
| Dits and dahs reversed | Paddle or jack wiring | Flip `SWAP_PADDLES` |
| Sends dits (or dahs) nonstop with nothing touched | Tip or ring shorted to sleeve, often a mono jack or a pinched wire | Use a stereo jack; check for a short |
| Only one paddle works | Mono plug or mono jack (no ring contact) | Both must be stereo TRS |
| Pico powers but no CIRCUITPY drive, no keystrokes | Charge-only USB cable | Use a data cable |
| Speed knob works backwards | Pot outer lugs swapped | Swap lugs on pins 36 and 33 |
| Settings change in `boot.py` has no effect | `boot.py` runs only at power-up | Unplug and replug |

## Moving beyond jumpers

For a permanent build, a solderable half-size breadboard (or perfboard) under the Pico H works well. Keep the same pin assignments so `code.py` needs no changes. A future PCB or a smaller RP2350 board can reuse this pin map by keeping the paddle on GP20/GP21 and the sidetone on GP22, or by changing the three `board.GPxx` lines near the top of `code.py`.
