// MCT v3 rev1 - keyer and sidetone. Runs alone on core 1, so nothing on core 0
// (screen, knob, USB) can delay an element. Same rules as Pico firmware v5.1:
// elements and spaces end on absolute microsecond deadlines measured from their start,
// and continuous sending chains each element from the previous deadline.
#include "config.h"
#include "keyer.h"
#include "morse.h"
#include <string.h>
#include <hardware/pwm.h>
#include <hardware/gpio.h>
#include <hardware/clocks.h>

queue_t g_evq;
volatile uint32_t g_drops = 0;
LoopReport g_rep = {0, 0, 0};
volatile bool g_keyerIdle = true;
PlayReq g_play;

static uint s_slice, s_chan;
static uint32_t s_wrap = 0;
static uint16_t s_hz = 0;
static bool s_toneOn = false;

static void __not_in_flash_func(toneLevel)(bool on) {
  s_toneOn = on;
  uint32_t duty = (s_wrap + 1) * g_set.volPct / 100;
  bool st = on && g_set.sidetone && g_set.output != OUT_PADDLES;
  uint32_t lvl = g_set.activeLow ? (st ? (s_wrap + 1 - duty) : (s_wrap + 1)) : (st ? duty : 0);
  pwm_set_chan_level(s_slice, s_chan, lvl);
}

// Trainer playback tone: always audible (ignores the sidetone and USB-output settings).
static void __not_in_flash_func(toneRaw)(bool on) {
  uint32_t duty = (s_wrap + 1) * g_set.volPct / 100;
  uint32_t lvl = g_set.activeLow ? (on ? (s_wrap + 1 - duty) : (s_wrap + 1)) : (on ? duty : 0);
  pwm_set_chan_level(s_slice, s_chan, lvl);
}

static void toneConfig() {
  uint32_t f = clock_get_hz(clk_sys);
  uint16_t hz = g_set.toneHz;
  float div = (float)f / ((float)hz * 65536.0f);
  if (div < 1.0f) div = 1.0f;
  div = (float)((int)(div * 16.0f) + 1) / 16.0f;  // clkdiv has 4 fractional bits; round up
  pwm_set_clkdiv(s_slice, div);
  s_wrap = (uint32_t)((float)f / (div * hz)) - 1;
  pwm_set_wrap(s_slice, (uint16_t)s_wrap);
  s_hz = hz;
  toneLevel(s_toneOn);
}

static inline bool rawDit() { bool a = !gpio_get(PIN_DIT), b = !gpio_get(PIN_DAH); return g_set.swap ? b : a; }
static inline bool rawDah() { bool a = !gpio_get(PIN_DIT), b = !gpio_get(PIN_DAH); return g_set.swap ? a : b; }

static void __not_in_flash_func(push)(char ch, bool on, uint64_t t) {
  KeyEvent e{t, (uint8_t)ch, (uint8_t)on};
  if (!queue_try_add(&g_evq, &e)) g_drops = g_drops + 1;
}

// ---- loop-time report (longest pause between passes, passes over 2 ms) ----
static uint64_t s_lastPass = 0, s_win = 0;
static uint32_t s_wmax = 0, s_wslow = 0;
static void __not_in_flash_func(tick)(uint64_t t, bool busy) {
  if (s_lastPass) { uint32_t d = (uint32_t)(t - s_lastPass); if (d > s_wmax) s_wmax = d; if (d > 2000) s_wslow++; }
  s_lastPass = t;
  if (!busy && t - s_win >= 1000000) {
    g_rep.maxGap = s_wmax; g_rep.slow = s_wslow; __dmb(); g_rep.seq = g_rep.seq + 1;
    s_wmax = s_wslow = 0; s_win = t;
  }
}

// ---- debounced paddle contacts (operator hand timing: 'D' / 'A' events) ----
static bool s_pd[2] = {false, false};
static uint64_t s_pch[2] = {0, 0};
static void __not_in_flash_func(poll)(uint64_t t, bool busy) {
  tick(t, busy);
  bool c[2] = {rawDit(), rawDah()};
  for (int i = 0; i < 2; i++)
    if (c[i] != s_pd[i] && t - s_pch[i] >= DEBOUNCE_US) { s_pd[i] = c[i]; s_pch[i] = t; push(i ? 'A' : 'D', c[i], t); }
}

static void __not_in_flash_func(keyDown)() { uint64_t t = time_us_64(); toneLevel(true); push('K', true, t); }
static void __not_in_flash_func(keyUp)()   { uint64_t t = time_us_64(); toneLevel(false); push('K', false, t); }

enum { DIT = 0, DAH = 1, NONE = -1 };

// ---- trainer playback (Farnsworth timing, same formula as the web trainer's audio.js) ----
static bool __not_in_flash_func(playWait)(uint64_t deadline) {
  for (;;) {
    uint64_t t = time_us_64();
    if (t >= deadline) return true;
    poll(t, true);
    if (rawDit() || rawDah() || g_play.state == PLAY_STOP) return false;  // paddle or stop request ends playback
  }
}

static void runPlayback() {
  g_play.state = PLAY_BUSY;
  g_keyerIdle = false;
  uint32_t cw = g_play.cwpm, ew = g_play.ewpm;
  if (cw < 5) cw = 5;
  if (ew < 5) ew = 5;
  uint32_t u = 1200000u / cw, cg = 3 * u, wg = 7 * u;
  if (ew < cw) {
    float ta = (60.0f * cw - 37.2f * ew) / (float)(ew * cw);  // seconds of extra spacing per word
    cg = (uint32_t)(ta * 1e6f * 3.0f / 19.0f);
    wg = (uint32_t)(ta * 1e6f * 7.0f / 19.0f);
  }
  uint64_t t = time_us_64() + 30000;
  bool ok = true;
  for (int i = 0; ok && g_play.text[i]; i++) {
    g_play.pos = i;
    char c = g_play.text[i];
    if (c == ' ') { t += wg - cg; continue; }
    const char *code = morseCode(c);
    if (!code) continue;
    for (int j = 0; ok && code[j]; j++) {
      ok = playWait(t);
      if (!ok) break;
      toneRaw(true);
      t += (uint64_t)u * (code[j] == '-' ? 3 : 1);
      ok = playWait(t);
      toneRaw(false);
      t += code[j + 1] ? u : cg;
    }
  }
  toneRaw(false);
  int len = strlen(g_play.text);
  if (ok && len && g_play.text[len - 1] == ' ') ok = playWait(t);  // trailing space: wait out the word gap
  g_play.aborted = !ok;
  g_play.endUs = time_us_64();
  g_play.pos = -1;
  g_play.state = PLAY_IDLE;
  g_play.doneSeq = g_play.doneSeq + 1;
}

// Busy-wait to an absolute deadline while latching the opposite paddle (Mode B memory).
static void __not_in_flash_func(waitUntil)(uint64_t deadline, bool mem[2], int sending, bool modeB) {
  for (;;) {
    uint64_t t = time_us_64();
    if (t >= deadline) return;
    poll(t, true);
    if (modeB) {
      if (sending == DIT && rawDah()) mem[DAH] = true;
      else if (sending == DAH && rawDit()) mem[DIT] = true;
    }
  }
}

// Key one element from 'start'; tone and space end on deadlines measured from 'start'.
static uint64_t __not_in_flash_func(sendElement)(int el, uint64_t start, bool mem[2], bool modeB) {
  uint32_t unit = 1200000u / g_set.wpm;
  keyDown();
  uint64_t onEnd = start + (uint64_t)unit * (el == DAH ? 3 : 1);
  waitUntil(onEnd, mem, el, modeB);
  keyUp();
  uint64_t spaceEnd = onEnd + unit;
  waitUntil(spaceEnd, mem, el, modeB);
  return spaceEnd;
}

static int iambicStep(int last) {
  bool d = rawDit(), a = rawDah();
  if (d && a) return last == DIT ? DAH : DIT;  // squeeze: alternate
  if (d) return DIT;
  if (a) return DAH;
  return NONE;
}

void keyerSetup() {
  gpio_init(PIN_DIT); gpio_set_dir(PIN_DIT, GPIO_IN); gpio_pull_up(PIN_DIT);
  gpio_init(PIN_DAH); gpio_set_dir(PIN_DAH, GPIO_IN); gpio_pull_up(PIN_DAH);
  gpio_set_function(PIN_BUZ, GPIO_FUNC_PWM);
  s_slice = pwm_gpio_to_slice_num(PIN_BUZ);
  s_chan = pwm_gpio_to_channel(PIN_BUZ);
  toneConfig();
  pwm_set_enabled(s_slice, true);
}

void __not_in_flash_func(keyerLoop)() {
  static int last = NONE;
  static bool mem[2] = {false, false};
  static uint64_t timeline = 0;
  static bool haveTimeline = false;
  static bool sDown = false;
  static uint64_t sChange = 0;

  uint64_t t = time_us_64();
  uint8_t mode = g_set.mode, out = g_set.output;

  if (g_play.state == PLAY_REQ) { runPlayback(); return; }
  if (g_play.state == PLAY_STOP) g_play.state = PLAY_IDLE;

  if (out == OUT_PADDLES) {  // pass-through: report contacts only, core 0 sends L/R Ctrl
    g_keyerIdle = !(s_pd[0] || s_pd[1]);
    if (g_keyerIdle && g_set.toneHz != s_hz) toneConfig();
    poll(t, false);
    return;
  }

  if (mode == STRAIGHT) {
    bool c = rawDit() || rawDah();
    if (c != sDown && t - sChange >= DEBOUNCE_US) { sDown = c; sChange = t; if (c) keyDown(); else keyUp(); }
    g_keyerIdle = !sDown;
    if (!sDown && g_set.toneHz != s_hz) toneConfig();
    poll(t, sDown);
    return;
  }

  bool modeB = (mode == IAMBIC_B);
  int nxt = iambicStep(last);
  if (last != NONE) { int opp = last == DIT ? DAH : DIT; if (mem[opp]) nxt = opp; }  // Mode B memory wins
  mem[DIT] = mem[DAH] = false;
  if (nxt == NONE) {
    last = NONE;
    g_keyerIdle = true;
    if (g_set.toneHz != s_hz) toneConfig();
    poll(t, false);
    return;
  }
  g_keyerIdle = false;
  uint32_t unit = 1200000u / g_set.wpm;
  uint64_t start = (haveTimeline && t - timeline < unit) ? timeline : t;  // chain when continuous
  timeline = sendElement(nxt, start, mem, modeB);
  haveTimeline = true;
  last = nxt;
}
