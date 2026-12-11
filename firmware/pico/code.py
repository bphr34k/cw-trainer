# WCARC / K5NCO - Pico CW keyer with local sidetone  (v4)
# Board: Raspberry Pi Pico / Pico H / RP2040 Pico-compatible, CircuitPython 10.x
# Needs: /lib/adafruit_hid  (Adafruit CircuitPython 10.x library bundle)
#
# What changed from v1 (W5EKC-style paddle passthrough):
#   - The Pico IS the keyer: iambic A/B or straight key, timing done on the board
#   - Sidetone from a piezo/speaker on GP22, zero app or Bluetooth lag
#   - Sends the KEYED signal to the phone/PC as one held key (straight-key
#     style), so the app just records timing. Set the app to STRAIGHT KEY and
#     mute its own sidetone.
#   - Optional speed pot on GP26 (A0)
#
# What changed from v2:
#   - Serial timing port for the CW Trainer's Timing lab. When boot.py has enabled
#     the USB data port, every keyed element edge and every paddle contact edge is
#     reported with the Pico's own microsecond timestamp. Keying is unchanged.
#
# What changed from v3:
#   - Loop-time report: once a second the Pico sends its longest pause between loop
#     passes and how many passes took over 2 ms. CircuitPython garbage collection or
#     a slow USB write shows up here, so it can be told apart from operator timing.
#
# Serial protocol (data port, one line per message, \n terminated):
#   H CWT fw=4 out=<keyed|paddles|none> mode=<keyer mode> wpm=<n>   hello on port open
#   L <max_gap_us> <passes_over_2ms> <wpm>                         loop report, every second
#   E <seq> <pico_us> <ch> <1|0>
#       ch: K = keyed output (tone/HID key), D = dit paddle, A = dah paddle
#       1 = on/closed, 0 = off/open
#
# Wiring (Pico pin numbers):
#   Paddle tip   -> pin 26 (GP20)      Paddle ring -> pin 27 (GP21)
#   Paddle sleeve-> pin 28 (GND)
#   Buzzer module: I/O -> pin 29 (GP22), VCC -> pin 36 (3V3 OUT), GND -> pin 28
#   (or bare piezo: + -> pin 29 via 100 ohm, - -> pin 28; set BUZZER_ACTIVE_LOW False)
#   Speed pot (optional, 10k): ends to pin 36 (3V3) and pin 33 (AGND),
#                              wiper to pin 31 (GP26/A0)

import time
import board
import digitalio
import pwmio
import usb_cdc
import usb_hid
from adafruit_hid.keyboard import Keyboard
from adafruit_hid.keycode import Keycode

# ======================= settings =======================
KEYER_MODE = "iambic_b"   # "iambic_b", "iambic_a", or "straight"
WPM = 25                  # used when USE_SPEED_POT is False
USE_SPEED_POT = False     # True once a pot is wired to GP26
WPM_MIN, WPM_MAX = 10, 35 # pot range
SWAP_PADDLES = True      # True if dit/dah are reversed

SIDETONE = True
TONE_HZ = 700
VOLUME = 0.02              # 0.0-1.0 (PWM duty; piezo is loudest near 0.5)
BUZZER_ACTIVE_LOW = True  # True for 3-pin buzzer modules (PNP, "low trigger");
                          # False for a bare piezo or NPN-driven speaker

# What the phone/PC receives:
#   "keyed"   - OUTPUT_KEY held while the tone is on (set app to straight key)
#   "paddles" - raw paddle presses as before (v1 behavior; app does the keying,
#               Pico sidetone is turned off in this mode to avoid mismatch)
#   "none"    - practice oscillator only, nothing sent over USB
OUTPUT = "keyed"
OUTPUT_KEY = Keycode.LEFT_CONTROL       # Morse Mania, VBand, Vail all accept L-Ctrl
DIT_KEY = Keycode.LEFT_CONTROL          # used only in "paddles" mode
DAH_KEY = Keycode.RIGHT_CONTROL         # used only in "paddles" mode

DEBOUNCE_MS = 5           # straight-key / paddles modes
# ========================================================

DIT, DAH = 1, 2
FW = "4"


# ---------------- hardware ----------------
def make_input(pin):
    p = digitalio.DigitalInOut(pin)
    p.direction = digitalio.Direction.INPUT
    p.pull = digitalio.Pull.UP
    return p


tip = make_input(board.GP20)
ring = make_input(board.GP21)
if SWAP_PADDLES:
    tip, ring = ring, tip

led = digitalio.DigitalInOut(board.LED)
led.direction = digitalio.Direction.OUTPUT

TONE_DUTY = int(65535 * max(0.0, min(VOLUME, 1.0)))
IDLE_DUTY = 65535 if BUZZER_ACTIVE_LOW else 0   # pin level when silent
if BUZZER_ACTIVE_LOW:
    TONE_DUTY = 65535 - TONE_DUTY
buzzer = pwmio.PWMOut(board.GP22, frequency=TONE_HZ, duty_cycle=IDLE_DUTY)

speed_pot = None
if USE_SPEED_POT:
    import analogio
    speed_pot = analogio.AnalogIn(board.GP26)

kbd = None


def dit_pressed():
    return not tip.value      # active low


def dah_pressed():
    return not ring.value


def now_ms():
    return time.monotonic_ns() // 1_000_000


def now_us():
    return time.monotonic_ns() // 1000


# ---------------- serial timing port ----------------
ser = usb_cdc.data  # None unless boot.py enabled the data port
if ser is not None:
    ser.write_timeout = 0.01  # never stall keying if the host stops reading
ser_seq = 0
ser_open = False
pad = {DIT: [False, 0], DAH: [False, 0]}  # debounced paddle state, last change (us)
loop_last = 0   # time of the previous loop pass (us)
loop_max = 0    # longest gap between passes in this 1 s window (us)
loop_slow = 0   # passes over 2 ms in this window
loop_win = 0    # start of the window (us)


def report(ch, on, t_us):
    global ser_seq, ser_open
    if ser is None:
        return
    is_open = ser.connected
    if is_open and not ser_open:
        out("H CWT fw=%s out=%s mode=%s wpm=%d" % (FW, OUTPUT, KEYER_MODE, current_wpm()))
    ser_open = is_open
    ser_seq += 1
    if is_open:
        out("E %d %d %s %d" % (ser_seq, t_us, ch, 1 if on else 0))


def out(line):
    try:
        ser.write((line + "\n").encode())
    except Exception:
        pass


def loop_tick(t):
    """Track the longest pause between loop passes; report it once a second."""
    global loop_last, loop_max, loop_slow, loop_win
    if loop_last:
        d = t - loop_last
        if d > loop_max:
            loop_max = d
        if d > 2000:
            loop_slow += 1
    loop_last = t
    if t - loop_win >= 1_000_000:
        if ser.connected:
            out("L %d %d %d" % (loop_max, loop_slow, current_wpm()))
        loop_max = 0
        loop_slow = 0
        loop_win = t
        loop_last = now_us()  # don't count the report's own write


def poll_paddles():
    """Report debounced paddle contact edges (human timing). Cheap; call often."""
    if ser is None:
        return
    t = now_us()
    loop_tick(t)
    for el, closed, ch in ((DIT, dit_pressed(), "D"), (DAH, dah_pressed(), "A")):
        st = pad[el]
        if closed != st[0] and t - st[1] >= DEBOUNCE_MS * 1000:
            st[0], st[1] = closed, t
            report(ch, closed, t)


def current_wpm():
    if speed_pot is None:
        return WPM
    frac = speed_pot.value / 65535
    return int(WPM_MIN + frac * (WPM_MAX - WPM_MIN) + 0.5)


def get_keyboard():
    global kbd
    if kbd is None:
        try:
            kbd = Keyboard(usb_hid.devices)
        except Exception:  # host not ready yet; retry on next event
            kbd = None
    return kbd


def hid(action, key):
    global kbd
    k = get_keyboard()
    if k is None:
        return
    try:
        if action == "press":
            k.press(key)
        else:
            k.release(key)
    except OSError:
        kbd = None  # phone asleep / cable pulled; reconnect on next event


def key_down():
    t = now_us()
    if SIDETONE and OUTPUT != "paddles":
        buzzer.duty_cycle = TONE_DUTY
    led.value = True
    if OUTPUT == "keyed":
        hid("press", OUTPUT_KEY)
    report("K", True, t)


def key_up():
    t = now_us()
    buzzer.duty_cycle = IDLE_DUTY
    led.value = False
    if OUTPUT == "keyed":
        hid("release", OUTPUT_KEY)
    report("K", False, t)


# ---------------- iambic keyer ----------------
def wait(ms, memory, sending):
    """Wait ms while latching the opposite paddle (Mode B memory)."""
    end = now_ms() + ms
    while now_ms() < end:
        poll_paddles()
        if KEYER_MODE == "iambic_b":
            if sending == DIT and dah_pressed():
                memory[DAH] = True
            elif sending == DAH and dit_pressed():
                memory[DIT] = True


def send(element, memory):
    unit = 1200 // current_wpm()
    key_down()
    wait(unit * (3 if element == DAH else 1), memory, element)
    key_up()
    wait(unit, memory, element)   # inter-element space


def iambic_step(last):
    """Return the element to send next, or None when idle."""
    d, a = dit_pressed(), dah_pressed()
    if d and a:                      # squeeze: alternate
        return DAH if last == DIT else DIT
    if d:
        return DIT
    if a:
        return DAH
    return None


def run_iambic():
    last = None
    memory = {DIT: False, DAH: False}
    while True:
        nxt = iambic_step(last)
        if last is not None:
            # memory from the element just sent (Mode B) wins over idle
            opposite = DAH if last == DIT else DIT
            if memory[opposite]:
                nxt = opposite
        memory[DIT] = memory[DAH] = False
        if nxt is None:
            last = None
            poll_paddles()
            if ser is None:
                time.sleep(0.001)
            continue
        send(nxt, memory)
        last = nxt


# ---------------- straight key ----------------
def run_straight():
    down = False
    changed = 0
    while True:
        closed = dit_pressed() or dah_pressed()
        t = now_ms()
        if closed != down and t - changed >= DEBOUNCE_MS:
            down, changed = closed, t
            key_down() if down else key_up()
        poll_paddles()
        time.sleep(0.0005)


# ---------------- paddle passthrough (v1) ----------------
def run_paddles():
    state = {DIT: False, DAH: False}
    changed = {DIT: 0, DAH: 0}
    keys = {DIT: DIT_KEY, DAH: DAH_KEY}
    while True:
        t = now_ms()
        if ser is not None:
            loop_tick(now_us())
        for el, closed in ((DIT, dit_pressed()), (DAH, dah_pressed())):
            if closed != state[el] and t - changed[el] >= DEBOUNCE_MS:
                state[el], changed[el] = closed, t
                tu = now_us()
                hid("press" if closed else "release", keys[el])
                report("D" if el == DIT else "A", closed, tu)
        led.value = state[DIT] or state[DAH]
        time.sleep(0.0005)


if OUTPUT == "paddles":
    run_paddles()
elif KEYER_MODE == "straight":
    run_straight()
else:
    run_iambic()
