// MCT v3 - screen, knob and decoder (core 0).
// The screen is redrawn one 8x8 character (or one 16x16 big glyph) per loop pass, so USB key
// reports are never held up by a whole-screen refresh. What is shown is decided in app.cpp.
#include "ui.h"
#include "app.h"
#include "morse.h"
#include "bigfont.h"
#include <Wire.h>
#include <U8x8lib.h>
#include <stdarg.h>

static U8X8_SSD1306_128X64_NONAME_HW_I2C oled(U8X8_PIN_NONE);
static bool s_oledOk = false;
bool uiOledOk() { return s_oledOk; }

// ---------- screen model ----------
static char want[8][17], have[8][17];
static bool wantInv[8], haveInv[8];
static char bigWant[4][9], bigHave[4][9];
static bool bigOn[4], bigWasOn[4];

void scrRow(int r, bool inv, const char *fmt, ...) {
  if (r < 0 || r > 7) return;
  char b[40];
  va_list ap; va_start(ap, fmt); vsnprintf(b, sizeof b, fmt, ap); va_end(ap);
  snprintf(want[r], 17, "%-16s", b);
  wantInv[r] = inv;
}
// Band b covers rows 2b and 2b+1: up to 8 double-size characters; nullptr = back to normal rows.
void scrBigBand(int b, const char *s, bool centre) {
  if (b < 0 || b > 3) return;
  bigOn[b] = s != nullptr;
  if (!s) return;
  int n = strlen(s); if (n > 8) n = 8;
  memset(bigWant[b], ' ', 8); bigWant[b][8] = 0;
  memcpy(bigWant[b] + (centre ? (8 - n) / 2 : 0), s, n);
}
void scrBig(const char *s) { scrBigBand(1, s, true); }
void scrBigOff() { for (int b = 0; b < 4; b++) bigOn[b] = false; }

// ---------- canvas: rows 2-7 as a 128x48 picture (one huge character, or a pause / play symbol) ----------
static uint8_t cvWant[6][128], cvHave[6][128];
static bool cvValid[6][16];
static bool cvOn = false, cvWasOn = false;
void scrCanvasOff() { cvOn = false; }
static void cvBlit(const uint8_t *g, int w, int pages, int x, int y) {  // y = 0..47, any pixel row
  int p0 = y / 8, sh = y % 8;
  for (int p = 0; p < pages; p++)
    for (int i = 0; i < w; i++) {
      int cx = x + i; if (cx < 0 || cx > 127) continue;
      uint16_t v = (uint16_t)g[p * w + i] << sh;
      if (p0 + p < 6) cvWant[p0 + p][cx] |= v & 0xFF;
      if (p0 + p + 1 < 6) cvWant[p0 + p + 1][cx] |= v >> 8;
    }
}
void scrCanvasText(const char *s, int minLen) {  // as large as fits: 1-2 characters 48 px high, up to 5 = 40, up to 8 = 32
  cvOn = true;
  memset(cvWant, 0, sizeof cvWant);
  int n = strlen(s); if (n > 8) n = 8;
  int z = n > minLen ? n : minLen;  // the length the size is chosen for
  int w = z <= 2 ? 48 : z <= 5 ? 24 : 16, h = z <= 2 ? 48 : z <= 5 ? 40 : 32;
  for (int i = 0; i < n; i++) {
    const char *p = strchr(BF_CHARS, s[i]);
    if (!s[i] || !p) continue;
    int k = p - BF_CHARS;
    cvBlit(z <= 2 ? BF_48[k] : z <= 5 ? BF_24[k] : BF_16[k], w, h / 8, (128 - n * w) / 2 + i * w, (48 - h) / 2);
  }
}
void scrCanvasPause() {  // two bars, 40 px high
  cvOn = true;
  memset(cvWant, 0, sizeof cvWant);
  for (int x = 44; x < 84; x++) {
    if (x >= 58 && x < 70) continue;
    cvWant[0][x] = 0xF0; cvWant[5][x] = 0x0F;
    for (int p = 1; p < 5; p++) cvWant[p][x] = 0xFF;
  }
}
void scrCanvasPlay() {  // triangle pointing right
  cvOn = true;
  memset(cvWant, 0, sizeof cvWant);
  for (int x = 0; x < 36; x++) {
    int half = 20 - x * 20 / 36;
    for (int y = 24 - half; y < 24 + half; y++) cvWant[y / 8][48 + x] |= 1 << (y % 8);
  }
}

static void oledProbe() {
  Wire.beginTransmission(0x3C);
  if (Wire.endTransmission() != 0) return;
  s_oledOk = true;
  oled.begin();
  Wire.setClock(400000);
  oled.setFont(u8x8_font_chroma48medium8_r);
  oled.clearDisplay();
  memset(have, ' ', sizeof have);
  for (auto &r : have) r[16] = 0;
  memset(haveInv, 0, sizeof haveInv);
  memset(bigHave, ' ', sizeof bigHave);
  memset(bigWasOn, 0, sizeof bigWasOn);
  memset(cvValid, 0, sizeof cvValid);
}

static int s_cr = 0, s_cc = 0;
static void drawOne() {
  if (!s_oledOk) return;
  if (cvOn != cvWasOn) {  // canvas on / off: redraw rows 2-7
    cvWasOn = cvOn;
    memset(cvValid, 0, sizeof cvValid);
    for (int r = 2; r < 8; r++) memset(have[r], 1, 16);
  }
  for (int b = 0; b < 4; b++)
    if (bigOn[b] != bigWasOn[b]) {  // switching a band between big and normal: redraw it all
      bigWasOn[b] = bigOn[b];
      memset(have[2 * b], 1, 16); memset(have[2 * b + 1], 1, 16);
      memset(bigHave[b], 1, 8);
    }
  for (int r = 0; r < 8; r++)
    if (wantInv[r] != haveInv[r]) { haveInv[r] = wantInv[r]; memset(have[r], 1, 16); }
  for (int b = 0; b < 4; b++)
    if (bigOn[b])
      for (int i = 0; i < 8; i++)
        if (bigWant[b][i] != bigHave[b][i]) {
          oled.setInverseFont(0);
          oled.draw2x2Glyph(i * 2, 2 * b, bigWant[b][i]);
          bigHave[b][i] = bigWant[b][i];
          return;
        }
  if (cvOn)
    for (int c = 0; c < 16; c++)
      for (int p = 0; p < 6; p++)
        if (!cvValid[p][c] || memcmp(&cvWant[p][c * 8], &cvHave[p][c * 8], 8)) {
          oled.drawTile(c, p + 2, 1, &cvWant[p][c * 8]);
          memcpy(&cvHave[p][c * 8], &cvWant[p][c * 8], 8);
          cvValid[p][c] = true;
          return;
        }
  for (int n = 0; n < 128; n++) {
    int r = s_cr, c = s_cc;
    if (++s_cc == 16) { s_cc = 0; s_cr = (s_cr + 1) & 7; }
    if (bigOn[r / 2] || (cvOn && r >= 2)) continue;
    if (want[r][c] != have[r][c]) {
      char s[2] = {want[r][c], 0};
      oled.setInverseFont(wantInv[r] ? 1 : 0);
      oled.drawString(c, r, s);
      have[r][c] = want[r][c];
      return;
    }
  }
}

// ---------- encoder (KY-040, interrupts on both pins) ----------
static volatile int32_t s_encRaw = 0;
static volatile uint8_t s_encState = 0;
static void encIsr() {
  static const int8_t tbl[16] = {0, -1, 1, 0, 1, 0, 0, -1, -1, 0, 0, 1, 0, 1, -1, 0};
  uint8_t s = ((s_encState << 2) | (digitalRead(PIN_ENC_A) << 1) | digitalRead(PIN_ENC_B)) & 0x0F;
  s_encRaw += tbl[s];
  s_encState = s;
}
static int32_t s_encUsed = 0;
static int encSteps() {  // one step per detent (4 transitions)
  int32_t r = s_encRaw, d = (r - s_encUsed) / 4;
  s_encUsed += d * 4;
  return (int)d;
}

// ---------- decoder (keyed output -> characters) ----------
static char s_sym[10]; static int s_nsym = 0;
static uint64_t s_downAt = 0, s_upAt = 0, s_lastDown = 0, s_letterStart = 0;
static bool s_down = false, s_wordDone = true;
static uint32_t s_ditEst = 48000;  // straight-key dit estimate (us)
static bool s_padD = false, s_padA = false;

bool uiPadDit() { return s_padD; }
bool uiPadDah() { return s_padA; }
uint64_t uiLastKeyDown() { return s_lastDown; }
uint64_t uiLetterStart() { return s_letterStart; }
bool uiKeyBusy() { return s_down || s_nsym > 0; }

static uint32_t unitUs() { return g_set.mode == STRAIGHT ? s_ditEst : 1200000u / g_set.wpm; }
static void endLetter() {
  if (!s_nsym) return;
  s_sym[s_nsym] = 0;
  char c = morseChar(s_sym);
  if (!c && s_nsym >= 7 && !strchr(s_sym, '-')) c = '^';  // 7+ dits = HH, the error sign
  s_nsym = 0; s_wordDone = false;
  appOnChar(c ? c : '#');  // '#' = not a Morse character
}

void uiOnEvent(const KeyEvent &e) {
  if (e.ch == 'D') s_padD = e.on;
  if (e.ch == 'A') s_padA = e.on;
  if (e.ch != 'K') return;
  if (e.on) { if (!s_nsym) s_letterStart = e.t; s_down = true; s_downAt = e.t; s_lastDown = e.t; return; }
  s_down = false; s_upAt = e.t;
  uint32_t len = (uint32_t)(e.t - s_downAt), u = unitUs();
  bool dah = len > 2 * u;
  if (g_set.mode == STRAIGHT) {  // adapt the dit estimate from the operator's own marks
    uint32_t est = dah ? len / 3 : len;
    if (est < 20000) est = 20000;
    if (est > 150000) est = 150000;
    s_ditEst = (s_ditEst * 3 + est) / 4;
  }
  if (s_nsym < 9) s_sym[s_nsym++] = dah ? '-' : '.';
}

static void decodeTick(uint64_t t) {
  if (s_down || !s_upAt) return;
  uint32_t gap = (uint32_t)(t - s_upAt), u = unitUs();
  if (s_nsym && gap > 2 * u) endLetter();
  if (!s_wordDone && gap > 5 * u) { s_wordDone = true; appOnChar(' '); }
}

// ---------- setup / service ----------
void uiSetup() {
  pinMode(PIN_ENC_A, INPUT_PULLUP);
  pinMode(PIN_ENC_B, INPUT_PULLUP);
  pinMode(PIN_ENC_SW, INPUT_PULLUP);
  s_encState = (digitalRead(PIN_ENC_A) << 1) | digitalRead(PIN_ENC_B);
  attachInterrupt(digitalPinToInterrupt(PIN_ENC_A), encIsr, CHANGE);
  attachInterrupt(digitalPinToInterrupt(PIN_ENC_B), encIsr, CHANGE);
  memset(want, ' ', sizeof want);
  for (auto &r : want) r[16] = 0;
  Wire.setSDA(PIN_SDA); Wire.setSCL(PIN_SCL);
  Wire.begin();
  oledProbe();
  appSetup();
}

void uiService() {
  uint64_t t = time_us_64();
  uint32_t ms = millis();
  Input in{};
  in.turn = encSteps();
  // button: click on release (if not held), hold fires once after 1 s
  static bool down = false, held = false; static uint32_t at = 0;
  bool b = !digitalRead(PIN_ENC_SW);
  if (b && !down && ms - at > 30) { down = true; held = false; at = ms; }
  else if (b && down && !held && ms - at > 1000) { held = true; in.hold = true; }
  else if (!b && down && ms - at > 30) { down = false; if (!held) in.click = true; at = ms; }

  static uint32_t lastProbe = 0;
  if (!s_oledOk && ms - lastProbe >= 2000 && g_keyerIdle) { lastProbe = ms; oledProbe(); }

  decodeTick(t);
  appService(in);
  static uint32_t lastDraw = 0;
  if (ms - lastDraw >= 50) { appDraw(); lastDraw = ms; }
  drawOne();
}
