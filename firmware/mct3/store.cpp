// MCT v3 rev1 - settings saved in flash (EEPROM emulation). A flash write pauses the
// keyer core for a few ms, so it only happens 3 s after the last change and while idle.
#include "config.h"
#include "store.h"
#include <EEPROM.h>

static void defaults(Settings &s) {
  s.magic = SETTINGS_MAGIC; s.wpm = 25; s.mode = IAMBIC_B; s.swap = 1; s.sidetone = 1;
  s.activeLow = 1; s.output = OUT_KEYED; s.toneHz = 700; s.volPct = 2; s.rsv = 0;
}
static void toShared(const Settings &s) {
  g_set.magic = s.magic; g_set.wpm = s.wpm; g_set.mode = s.mode; g_set.swap = s.swap; g_set.sidetone = s.sidetone;
  g_set.activeLow = s.activeLow; g_set.output = s.output; g_set.toneHz = s.toneHz; g_set.volPct = s.volPct; g_set.rsv = 0;
}
static void fromShared(Settings &s) {
  s.magic = g_set.magic; s.wpm = g_set.wpm; s.mode = g_set.mode; s.swap = g_set.swap; s.sidetone = g_set.sidetone;
  s.activeLow = g_set.activeLow; s.output = g_set.output; s.toneHz = g_set.toneHz; s.volPct = g_set.volPct; s.rsv = 0;
}

void storeLoad() {
  EEPROM.begin(256);
  Settings s;
  EEPROM.get(0, s);
  bool ok = s.magic == SETTINGS_MAGIC && s.wpm >= 10 && s.wpm <= 40 && s.mode <= STRAIGHT && s.output <= OUT_NONE &&
            s.toneHz >= 400 && s.toneHz <= 1000 && s.volPct >= 1 && s.volPct <= 50;
  if (!ok) defaults(s);
  toShared(s);
}

static uint32_t s_dirtyAt = 0;
void storeMarkDirty() { s_dirtyAt = millis() | 1; }
void storeService() {
  if (!s_dirtyAt || millis() - s_dirtyAt < 3000 || !g_keyerIdle) return;
  Settings s; fromShared(s);
  EEPROM.put(0, s);
  EEPROM.commit();
  s_dirtyAt = 0;
}
