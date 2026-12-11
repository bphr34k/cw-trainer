# WCARC / K5NCO - Pico CW keyer with local sidetone  (v5.1)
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
# What changed from v5:
#   - Time spent in USB key writes (HID press/release) is measured, reported as the
#     longest write per second, and left out of the loop-pause count. With deadline
#     timing those writes no longer change element length, so the pause count now
#     shows only real stalls (garbage collection, serial writes).
#
# What changed from v4 (timing accuracy; keying behavior and settings unchanged):
#   - Element and space lengths run against microsecond deadlines, chained off the
#     previous deadline, instead of millisecond waits (removes the steady 1-2 ms overrun)
#   - Garbage collection runs in quiet time (about 1 unit after the key goes quiet, and
#     every 2 s idle) so it rarely lands inside an element; its duration is reported
#   - One clock read per loop pass (fewer allocations); hello re-sent whenever the port opens
#
# What changed from v3:
#   - Loop-time report: once a second the Pico sends its longest pause between loop
#     passes and how many passes took over 2 ms. CircuitPython garbage collection or
#     a slow USB write shows up here, so it can be told apart from operator timing.
#
# Serial protocol (data port, one line per message, \n terminated):
#   H CWT fw=4 out=<keyed|paddles|none> mode=<keyer mode> wpm=<n>   hello on port open
#   L <max_gap_us> <passes_over_2ms> <wpm> <last_gc_us> <max_hid_us>  loop report, every second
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

import gc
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
FW = "5.1"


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


def now_us():
    return time.monotonic_ns() // 1000


def current_wpm():
    if speed_pot is None:
        return WPM
    frac = speed_pot.value / 65535
    return int(WPM_MIN + frac * (WPM_MAX - WPM_MIN) + 0.5)


def unit_us():
    return 1_200_000 // current_wpm()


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
gc_us = 0       # how long the last quiet-time collection took (us)
gc_last = 0     # when it ran (us)
hid_pending = 0  # us spent in USB key writes since the last loop pass (not a stall)
hid_max = 0      # longest single USB key write in this window (us)


def out(line):
    try:
        ser.write((line + "\n").encode())
    except Exception:
        pass


def ser_check():
    """Send the hello whenever the host (newly) opens the data port."""
    global ser_open
    is_open = ser.connected
    if is_open and not ser_open:
        out("H CWT fw=%s out=%s mode=%s wpm=%d" % (FW, OUTPUT, KEYER_MODE, current_wpm()))
    ser_open = is_open
    return is_open


def report(ch, on, t_us):
    global ser_seq
    if ser is None:
        return
    ser_seq += 1
    if ser_check():
        out("E %d %d %s %d" % (ser_seq, t_us, ch, 1 if on else 0))


def loop_tick(t, busy=False):
    """Track the longest pause between loop passes; report it once a second,
    but never while an element or space is being timed (busy)."""
    global loop_last, loop_max, loop_slow, loop_win, hid_pending, hid_max
    if loop_last:
        d = t - loop_last - hid_pending
        if d > loop_max:
            loop_max = d
        if d > 2000:
            loop_slow += 1
    hid_pending = 0
    loop_last = t
    if not busy and t - loop_win >= 1_000_000:
        if ser_check():
            out("L %d %d %d %d %d" % (loop_max, loop_slow, current_wpm(), gc_us, hid_max))
        hid_max = 0
        loop_max = 0
        loop_slow = 0
        loop_win = t
        loop_last = now_us()  # don't count the report's own write


def poll_paddles(t, busy=False):
    """Report debounced paddle contact edges (human timing). Call once per loop pass."""
    if ser is None:
        return
    loop_tick(t, busy)
    for el, closed, ch in ((DIT, dit_pressed(), "D"), (DAH, dah_pressed(), "A")):
        st = pad[el]
        if closed != st[0] and t - st[1] >= DEBOUNCE_MS * 1000:
            st[0], st[1] = closed, t
            report(ch, closed, t)


def collect():
    """Garbage-collect now (quiet time only) and don't count it as a keying stall."""
    global gc_us, gc_last, loop_last
    t0 = now_us()
    gc.collect()
    t1 = now_us()
    gc_us, gc_last, loop_last = t1 - t0, t1, t1


def quiet_gc(t, quiet_since, collected):
    """Collect once per quiet spell after ~1 unit, and every 2 s while idle.
    Returns the updated 'collected' flag."""
    if quiet_since is None:
        return collected
    if (not collected and t - quiet_since >= unit_us()) or t - gc_last >= 2_000_000:
        collect()
        return True
    return collected


def get_keyboard():
    global kbd
    if kbd is None:
        try:
            kbd = Keyboard(usb_hid.devices)
        except Exception:  # host not ready yet; retry on next event
            kbd = None
    return kbd


def hid(action, key):
    global kbd, hid_pending, hid_max
    k = get_keyboard()
    if k is None:
        return
    t0 = now_us()
    try:
        if action == "press":
            k.press(key)
        else:
            k.release(key)
    except OSError:
        kbd = None  # phone asleep / cable pulled; reconnect on next event
    dt = now_us() - t0
    hid_pending += dt
    if dt > hid_max:
        hid_max = dt


def key_down():
    t = now_us()
    if SIDETONE and OUTPUT != "paddles":
        buzzer.duty_cycle = TONE_DUTY
    led.value = True
    if OUTPUT == "keyed":
        hid("press", OUTPUT_KEY)
    report("K", True, t)
    return t


def key_up():
    t = now_us()
    buzzer.duty_cycle = IDLE_DUTY
    led.value = False
    if OUTPUT == "keyed":
        hid("release", OUTPUT_KEY)
    report("K", False, t)
    return t


# ---------------- iambic keyer ----------------
def wait_until(deadline, memory, sending):
    """Busy-wait to an absolute deadline (us) while latching the opposite paddle
    (Mode B memory). Returns the time it ended."""
    while True:
        t = now_us()
        if t >= deadline:
            return t
        poll_paddles(t, True)
        if KEYER_MODE == "iambic_b":
            if sending == DIT and dah_pressed():
                memory[DAH] = True
            elif sending == DAH and dit_pressed():
                memory[DIT] = True


def send(element, memory, start):
    """Key one element starting at 'start' (us). Tone and space end on exact
    deadlines measured from 'start', so lengths don't drift. Returns the end of
    the inter-element space, which the next element chains from."""
    unit = unit_us()
    key_down()
    on_end = start + unit * (3 if element == DAH else 1)
    wait_until(on_end, memory, element)
    key_up()
    space_end = on_end + unit
    wait_until(space_end, memory, element)
    return space_end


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
    timeline = None      # end of the last inter-element space (us)
    quiet_since = None   # when the keyer went idle (us)
    collected = True
    while True:
        nxt = iambic_step(last)
        if last is not None:
            # memory from the element just sent (Mode B) wins over idle
            opposite = DAH if last == DIT else DIT
            if memory[opposite]:
                nxt = opposite
        memory[DIT] = memory[DAH] = False
        t = now_us()
        if nxt is None:
            last = None
            if quiet_since is None:
                quiet_since = t
            poll_paddles(t)
            collected = quiet_gc(t, quiet_since, collected)
            if ser is None:
                time.sleep(0.0005)
            continue
        # chain off the previous deadline when sending continuously; otherwise start now
        start = timeline if timeline is not None and t - timeline < unit_us() else t
        quiet_since = None
        collected = False
        timeline = send(nxt, memory, start)
        last = nxt


# ---------------- straight key ----------------
def run_straight():
    down = False
    changed = 0
    quiet_since = None
    collected = True
    while True:
        t = now_us()
        closed = dit_pressed() or dah_pressed()
        if closed != down and t - changed >= DEBOUNCE_MS * 1000:
            down, changed = closed, t
            if down:
                key_down()
                quiet_since = None
                collected = False
            else:
                key_up()
                quiet_since = t
        poll_paddles(t, down)
        if not down:
            collected = quiet_gc(t, quiet_since, collected)
        time.sleep(0.0002)


# ---------------- paddle passthrough (v1) ----------------
def run_paddles():
    state = {DIT: False, DAH: False}
    changed = {DIT: 0, DAH: 0}
    keys = {DIT: DIT_KEY, DAH: DAH_KEY}
    quiet_since = None
    collected = True
    while True:
        t = now_us()
        if ser is not None:
            loop_tick(t, state[DIT] or state[DAH])
        for el, closed in ((DIT, dit_pressed()), (DAH, dah_pressed())):
            if closed != state[el] and t - changed[el] >= DEBOUNCE_MS * 1000:
                state[el], changed[el] = closed, t
                hid("press" if closed else "release", keys[el])
                report("D" if el == DIT else "A", closed, t)
        busy = state[DIT] or state[DAH]
        led.value = busy
        if busy:
            quiet_since = None
            collected = False
        elif quiet_since is None:
            quiet_since = t
        collected = quiet_gc(t, quiet_since, collected)
        time.sleep(0.0002)


if OUTPUT == "paddles":
    run_paddles()
elif KEYER_MODE == "straight":
    run_straight()
else:
    run_iambic()
