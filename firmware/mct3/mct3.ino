// MCT v3 rev1 - all-in-one CW keyer + trainer, RP2040-Zero, C++ (Arduino-Pico core).
// Bench build: keyer, sidetone, USB keyboard output, serial timing, screen and knob.
// Fork of firmware/pico v5.1 (CircuitPython) - same keying rules and serial protocol.
//
// Core 1: keyer + sidetone only (hard real time, nothing else runs there).
// Core 0: USB keyboard + serial timing lines, screen, knob, settings.
//
// Build: Arduino IDE / arduino-cli, board "Waveshare RP2040 Zero" (earlephilhower core),
//        USB Stack "Pico SDK" (default), library U8g2.
#include "config.h"
#include "keyer.h"
#include "link.h"
#include "ui.h"
#include "store.h"

volatile Settings g_set;
static volatile bool g_ready = false;

void setup() {
  queue_init(&g_evq, sizeof(KeyEvent), 256);
  storeLoad();
  g_ready = true;
  linkSetup();
  uiSetup();
}

void loop() {
  linkService();
  uiService();
  storeService();
}

void setup1() {
  while (!g_ready) tight_loop_contents();
  keyerSetup();
}

void loop1() { keyerLoop(); }
