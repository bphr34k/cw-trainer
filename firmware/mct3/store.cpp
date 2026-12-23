// MCT v3 - settings and lesson progress saved in flash (EEPROM emulation). A flash write pauses
// the keyer core for a few ms, so it only happens 3 s after the last change and while idle.
#include "config.h"
#include "store.h"
#include <EEPROM.h>
#include <string.h>

Progress g_prog;
constexpr int PROG_ADDR = 64;  // progress (about 40 bytes) sits after the settings

static void defaults(Settings &s) {
  memset(&s, 0, sizeof s);
  s.magic = SETTINGS_MAGIC; s.wpm = 25; s.mode = IAMBIC_B; s.swap = 1; s.sidetone = 1;
  s.activeLow = 1; s.output = OUT_KEYED; s.toneHz = 700; s.volPct = 2;
  s.cwpm = 20; s.ewpm = 15; s.bigText = 0; s.autoClr = 0; s.showCall = 0;
}
// g_set is shared with the keyer core; core 0 is the only writer.
static void toShared(const Settings &s) { memcpy((void *)&g_set, &s, sizeof s); }
static void fromShared(Settings &s) { memcpy(&s, (const void *)&g_set, sizeof s); }

void storeLoad() {
  static_assert(sizeof(Settings) <= PROG_ADDR, "settings overlap progress");
  EEPROM.begin(256);
  Settings s;
  EEPROM.get(0, s);
  bool ok = s.magic == SETTINGS_MAGIC && s.wpm >= 10 && s.wpm <= 40 && s.mode <= STRAIGHT && s.output <= OUT_NONE &&
            s.toneHz >= 400 && s.toneHz <= 1000 && s.volPct >= 1 && s.volPct <= 50 &&
            s.cwpm >= 10 && s.cwpm <= 40 && s.ewpm >= 5 && s.ewpm <= s.cwpm && s.autoClr <= 3;
  if (!ok) defaults(s);
  s.call[sizeof s.call - 1] = 0;
  toShared(s);
  EEPROM.get(PROG_ADDR, g_prog);
  if (g_prog.magic != PROGRESS_MAGIC) { memset(&g_prog, 0, sizeof g_prog); g_prog.magic = PROGRESS_MAGIC; }
}

static uint32_t s_dirtyAt = 0;
void storeMarkDirty() { s_dirtyAt = millis() | 1; }
void storeService() {
  if (!s_dirtyAt || millis() - s_dirtyAt < 3000 || !g_keyerIdle || g_play.state != PLAY_IDLE) return;
  Settings s; fromShared(s);
  EEPROM.put(0, s);
  EEPROM.put(PROG_ADDR, g_prog);
  EEPROM.commit();
  s_dirtyAt = 0;
}
