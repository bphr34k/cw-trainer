# MCT v3 rev1 — bench wiring

Matched to the actual modules: RP2040-Zero, KY-040 knob, 3-pin buzzer ("低电平触发" = low-level trigger),
TRRS jack breakout, 0.96" I2C OLED. 15 wires total. **Do all wiring with USB unplugged.**

## 1. Board orientation

Hold the RP2040-Zero **USB-C on the left, buttons facing up** (as in your photo):

```
            GP0 GP1 GP2 GP3 GP4 GP5 GP6 GP7 GP8
             o   o   o   o   o   o   o   o   o
          +--------------------------------------+
   USB-C  |  [RESET]                              o GP9   (reserved: future rig key-out)
   ====   |              RP2040                   o GP10
          |  [BOOT]                               o GP11
          |                                       o GP12
          +--------------------------------------+o GP13
             o   o   o   o   o   o   o   o   o
            5V  GND 3V3 GP29 GP28 GP27 GP26 GP15 GP14
```

The silkscreen on the bottom row prints "29" twice. The second one is GP28. Nothing connects to that pad anyway.

**Solder headers first:** solder straight pins on the top row (GP0–GP8) and the bottom row (5V … GP14). Put the long side toward the side you will plug wires onto. The right edge (GP9–13) can stay bare for now.

Pins in use: **top row** GP3, GP4, GP5, GP6, GP7, GP8. **Bottom row** GND, 3V3, GP14, GP15.

## 2. Power: one 3V3 pad, one GND pad, four modules

The Zero has a single 3V3 pad and a single GND pad. They have to feed:

| Rail | Feeds | Count |
|---|---|---|
| 3V3 | OLED VCC, knob +, buzzer VCC | 3 |
| GND | OLED GND, knob GND, buzzer GND, jack SLEEVE | 4 |

Choose one way to split them:
- **1-to-4 Dupont splitters** (the final build design): one splitter on 3V3, one on GND.
- **Breadboard rails** (bench only): run 3V3 to the red rail and GND to the blue rail, then take each module's power from the rails. This needs M-F jumpers.

> **Never use the 5V pad.** The knob's pull-up resistors and the buzzer's transistor connect straight to the GPIO pins. At 5V they would push 5V into a 3.3V-only pin and can kill it. Everything in this build runs from **3V3**.

## 3. Module by module

### Paddle jack (TRRS breakout). Pins top to bottom: SLEEVE, RING2, RING1, TIP
| Jack pin | Goes to | Board position |
|---|---|---|
| TIP | **GP14** | bottom row, far right |
| RING1 | **GP15** | bottom row, 2nd from right |
| RING2 | *leave empty* | — |
| SLEEVE | **GND** (splitter) | — |

A normal 3-conductor paddle plug works in this jack, because its sleeve touches both RING2 and SLEEVE. If dit and dah come out reversed, don't rewire: change **Swap pad** with the knob.

### Buzzer module. Pins top to bottom: GND, I/O, VCC
| Buzzer pin | Goes to | Board position |
|---|---|---|
| GND | GND (splitter) | — |
| I/O | **GP7** | top row, 2nd from right |
| VCC | **3V3** (splitter) | — |

This is a low-trigger module, so the firmware ships set to **Buzzer ActLow**. If it whines whenever it's idle, the polarity setting is wrong. Flip it in the menu.

### Rotary encoder (KY-040). Pins top to bottom: CLK, DT, SW, +, GND
| Knob pin | Goes to | Board position |
|---|---|---|
| CLK | **GP8** | top row, far right |
| DT | **GP3** | top row, 4th from left |
| SW | **GP6** | top row, 3rd from right |
| + | **3V3** (splitter) | — |
| GND | GND (splitter) | — |

If turning right lowers the value, swap the CLK and DT wires.

### OLED (0.96", I2C, 4 pins)
**Read the labels on your OLED before wiring.** These boards come in two pin orders, GND-VCC-SCL-SDA and VCC-GND-SCL-SDA. Swapping VCC and GND kills the screen.

| OLED pin | Goes to | Board position |
|---|---|---|
| GND | GND (splitter) | — |
| VCC | **3V3** (splitter) | — |
| SCL | **GP5** | top row, 6th from left |
| SDA | **GP4** | top row, 5th from left |

The top 16 pixel rows show in yellow, and the firmware puts the status line there.

## 4. Wire list (check off as you go)

```
[ ] TIP    -> GP14        [ ] CLK  -> GP8         [ ] OLED SCL -> GP5
[ ] RING1  -> GP15        [ ] DT   -> GP3         [ ] OLED SDA -> GP4
[ ] SLEEVE -> GND         [ ] SW   -> GP6         [ ] OLED VCC -> 3V3
[ ] BUZ I/O-> GP7         [ ] KNOB + -> 3V3       [ ] OLED GND -> GND
[ ] BUZ VCC-> 3V3         [ ] KNOB GND -> GND
[ ] BUZ GND-> GND         [ ] 3V3 pad -> 3V3 splitter   [ ] GND pad -> GND splitter
```

## 5. First power-up

1. **Flash before wiring.** With nothing connected, flash `mct3.uf2` (see README). The PC should show a new keyboard and a COM port.
2. **Check before powering:** no wire on the 5V pad, and the OLED VCC/GND match its labels.
3. Plug in USB. The screen shows `MCT3 25wpm IamB` in the yellow band. If the screen is blank, swap SDA and SCL. The firmware runs fine with no screen attached.
4. Squeeze the paddle: you should hear sidetone, see letters decoded at the bottom, and see the `D`/`A` indicators light on row 2.
5. Turn the knob to change speed. Click to step through the settings. Hold for 1 second to go back to Speed. Settings save themselves 3 seconds after your last change.

## 6. Ribbon color plan (one 10-color set per build)

The 40-wire ribbon repeats ten colors (black, white, grey, purple, blue, green, yellow, orange, red, brown), which is enough for four builds at one set each. A set covers a build because the ribbon carries **signals only**. All power and ground go through the two 1-to-4 splitters, plugged straight onto the module pins:

- **3V3 splitter:** input on the board's 3V3 pin; outputs to OLED VCC, encoder +, and buzzer VCC (one output spare).
- **GND splitter:** input on the board's GND pin; outputs to OLED GND, encoder GND, buzzer GND, and jack SLEEVE.

| Group | Colors | Color → pin |
|---|---|---|
| Jack | black, white, grey, purple | white → TIP (GP14) · grey → RING1 (GP15) · black and purple unused (fold back) |
| OLED | blue, green | blue → SDA (GP4) · green → SCL (GP5) |
| Encoder | yellow, orange, red | yellow → CLK (GP8) · orange → DT (GP3) · red → SW (GP6) |
| Buzzer | brown | brown → I/O (GP7) |

Board top row, left to right: GP3 orange · GP4 blue · GP5 green · GP6 red · GP7 brown · GP8 yellow.
Red is a signal here, not power: the power runs only on the splitter leads.
Blue for SDA matches the Qwiic/STEMMA QT I2C color.
