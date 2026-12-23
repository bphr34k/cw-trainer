// MCT v3 rev1 - USB on core 0.
//  * Keyboard: keyed output as one held Left Ctrl ("keyed"), or Left/Right Ctrl per paddle ("paddles").
//  * Serial: the same timing protocol as Pico firmware v3-v5.1, so the web trainer's Timing lab
//    and "grade from Pico timing" work unchanged:
//      H CWT fw=<v> out=<keyed|paddles|none> mode=<iambic_b|iambic_a|straight> wpm=<n>
//      E <seq> <us> <K|D|A> <1|0>
//      L <max_gap_us> <passes_over_2ms> <wpm> <gc_us=0> <max_hid_us>
#include "config.h"
#include "link.h"
#include "ui.h"
#include <Keyboard.h>

static bool s_open = false;
static uint32_t s_seq = 0, s_dropsSeen = 0, s_repSeen = 0, s_hidMax = 0;

static const char *outName(uint8_t o) { return o == OUT_KEYED ? "keyed" : o == OUT_PADDLES ? "paddles" : "none"; }
static const char *modeName(uint8_t m) { return m == IAMBIC_A ? "iambic_a" : m == STRAIGHT ? "straight" : "iambic_b"; }

static char *u64toa(uint64_t v, char *end) { *--end = 0; do { *--end = '0' + (v % 10); v /= 10; } while (v); return end; }

static void hid(bool press, uint8_t key) {
  uint64_t t0 = time_us_64();
  if (press) Keyboard.press(key); else Keyboard.release(key);
  uint32_t dt = (uint32_t)(time_us_64() - t0);
  if (dt > s_hidMax) s_hidMax = dt;
}

void linkSetup() {
  Serial.begin(115200);
  Keyboard.begin();
}

void linkService() {
  bool open = (bool)Serial;  // true while the host holds DTR (the Timing lab sets it)
  if (open && !s_open)
    Serial.printf("H CWT fw=%s out=%s mode=%s wpm=%u oled=%s\n", FW_VERSION, outName(g_set.output), modeName(g_set.mode), g_set.wpm, uiOledOk() ? "yes" : "no");
  s_open = open;

  // Keyer events lost to a full queue show up as a gap in seq, which the Timing lab counts as drops.
  uint32_t d = g_drops;
  if (d != s_dropsSeen) { s_seq += d - s_dropsSeen; s_dropsSeen = d; }

  KeyEvent e;
  for (int n = 0; n < 64 && queue_try_remove(&g_evq, &e); n++) {
    s_seq++;
    uint8_t out = g_set.output;
    if (e.ch == 'K' && out == OUT_KEYED) hid(e.on, KEY_LEFT_CTRL);
    if (out == OUT_PADDLES && (e.ch == 'D' || e.ch == 'A')) hid(e.on, e.ch == 'D' ? KEY_LEFT_CTRL : KEY_RIGHT_CTRL);
    uiOnEvent(e);
    if (open && Serial.availableForWrite() > 48) {
      char b[24];
      Serial.printf("E %lu %s %c %u\n", (unsigned long)s_seq, u64toa(e.t, b + sizeof b), e.ch, e.on);
    }
  }

  uint32_t rs = g_rep.seq;
  if (rs != s_repSeen) {
    s_repSeen = rs;
    if (open && Serial.availableForWrite() > 48)
      Serial.printf("L %lu %lu %u 0 %lu\n", (unsigned long)g_rep.maxGap, (unsigned long)g_rep.slow, g_set.wpm, (unsigned long)s_hidMax);
    s_hidMax = 0;
  }
}
