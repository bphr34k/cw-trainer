# WCARC / K5NCO - Pico CW keyer: boot.py (for firmware v3)
# Adds the USB serial *data* port that the CW Trainer's Timing lab reads.
# Nothing is locked down: the CIRCUITPY drive and the REPL console stay
# available as usual. Set SERIAL_DATA = False to go back to stock USB devices.
# boot.py runs only on power-up / hard reset: unplug and replug after editing.

import usb_cdc
import usb_hid

SERIAL_DATA = True

usb_hid.enable((usb_hid.Device.KEYBOARD,))
if SERIAL_DATA:
    usb_cdc.enable(console=True, data=True)
