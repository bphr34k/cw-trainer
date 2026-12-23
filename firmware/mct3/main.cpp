// MCT v3 rev1 - entry points (kept out of the .ino so no prototype generator touches them).
// Core 1: keyer + sidetone only (hard real time, nothing else runs there).
// Core 0: USB keyboard + serial timing lines, screen, knob, settings.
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
