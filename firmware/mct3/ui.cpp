// MCT v3 rev1 - bench screen and knob (core 0).
// The screen is redrawn one 8x8 character per loop pass (~0.3 ms on I2C at 400 kHz),
// so USB key reports are never held up by a whole-screen refresh.
//   Rows 0-1 (yellow band): status.  Row 3: the setting the knob changes.  Rows 4-7: decoded text.
//   Turn = change value.  Click = next setting.  Hold 1 s = back to WPM.
#include "ui.h"
#include "store.h"
#include <Wire.h>
#include <U8x8lib.h>

static U8X8_SSD1306_128X64_NONAME_HW_I2C oled(U8X8_PIN_NONE);
static bool s_oledOk = false;

static char want[8][17], have[8][17];
static void put(int row, const char *s) { snprintf(want[row], 17, "%-16s", s); }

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

// ---------- settings menu ----------
enum Item { I_WPM, I_MODE, I_TONE, I_VOL, I_SIDE, I_SWAP, I_OUT, I_POL, I_COUNT };
static int s_item = I_WPM;
static int clampi(int v, int lo, int hi) { return v < lo ? lo : v > hi ? hi : v; }
static const char *modeTxt(uint8_t m) { return m == IAMBIC_A ? "Iambic A" : m == STRAIGHT ? "Straight" : "Iambic B"; }
static const char *outTxt(uint8_t o) { return o == OUT_KEYED ? "Keyed" : o == OUT_PADDLES ? "Paddles" : "None"; }

static void adjust(int d) {
  switch (s_item) {
    case I_WPM:  g_set.wpm = clampi(g_set.wpm + d, 10, 40); break;
    case I_MODE: g_set.mode = (g_set.mode + 3 + (d > 0 ? 1 : -1)) % 3; break;
    case I_TONE: g_set.toneHz = clampi(g_set.toneHz + 10 * d, 400, 1000); break;
    case I_VOL:  g_set.volPct = clampi(g_set.volPct + d, 1, 50); break;
    case I_SIDE: g_set.sidetone = !g_set.sidetone; break;
    case I_SWAP: g_set.swap = !g_set.swap; break;
    case I_OUT:  g_set.output = (g_set.output + 3 + (d > 0 ? 1 : -1)) % 3; break;
    case I_POL:  g_set.activeLow = !g_set.activeLow; break;
  }
  storeMarkDirty();
}
static void itemLine(char *b) {
  switch (s_item) {
    case I_WPM:  snprintf(b, 17, ">Speed   %2u wpm", g_set.wpm); break;
    case I_MODE: snprintf(b, 17, ">Mode %s", modeTxt(g_set.mode)); break;
    case I_TONE: snprintf(b, 17, ">Tone   %4u Hz", g_set.toneHz); break;
    case I_VOL:  snprintf(b, 17, ">Volume    %2u%%", g_set.volPct); break;
    case I_SIDE: snprintf(b, 17, ">Sidetone  %s", g_set.sidetone ? "On" : "Off"); break;
    case I_SWAP: snprintf(b, 17, ">Swap pad  %s", g_set.swap ? "Yes" : "No"); break;
    case I_OUT:  snprintf(b, 17, ">USB out %s", outTxt(g_set.output)); break;
    case I_POL:  snprintf(b, 17, ">Buzzer %s", g_set.activeLow ? "ActLow" : "ActHi"); break;
  }
}

// ---------- decoder (keyed output -> text) ----------
static const char *const MORSE[] = {
  "A.-", "B-...", "C-.-.", "D-..", "E.", "F..-.", "G--.", "H....", "I..", "J.---", "K-.-", "L.-..", "M--",
  "N-.", "O---", "P.--.", "Q--.-", "R.-.", "S...", "T-", "U..-", "V...-", "W.--", "X-..-", "Y-.--", "Z--..",
  "0-----", "11.----", "2..---", "3...--", "4....-", "5.....", "6-....", "7--...", "8---..", "9----.",
  "/-..-.", "?..--..", "=-...-", ",--..--", "..-.-.-", "+.-.-."};
static char s_sym[10]; static int s_nsym = 0;
static char s_text[65]; static int s_ntext = 0;
static uint64_t s_downAt = 0, s_upAt = 0; static bool s_down = false, s_wordDone = true;
static uint32_t s_ditEst = 48000;  // straight-key dit estimate (us)
static bool s_padD = false, s_padA = false;

static void addChar(char c) {
  if (s_ntext == 64) { memmove(s_text, s_text + 16, 48); s_ntext = 48; }
  s_text[s_ntext++] = c; s_text[s_ntext] = 0;
}
static void endLetter() {
  if (!s_nsym) return;
  s_sym[s_nsym] = 0;
  char c = '*';
  for (auto m : MORSE) if (!strcmp(m + 1, s_sym)) { c = m[0]; break; }
  addChar(c); s_nsym = 0; s_wordDone = false;
}
static uint32_t unitUs() { return g_set.mode == STRAIGHT ? s_ditEst : 1200000u / g_set.wpm; }

void uiOnEvent(const KeyEvent &e) {
  if (e.ch == 'D') s_padD = e.on;
  if (e.ch == 'A') s_padA = e.on;
  if (e.ch != 'K') return;
  if (e.on) { s_down = true; s_downAt = e.t; return; }
  s_down = false; s_upAt = e.t;
  uint32_t len = (uint32_t)(e.t - s_downAt), u = unitUs();
  bool dah = len > 2 * u;
  if (g_set.mode == STRAIGHT) {  // adapt the dit estimate from the operator's own marks
    uint32_t est = dah ? len / 3 : len;
    s_ditEst = (s_ditEst * 3 + clampi(est, 20000, 150000)) / 4;
  }
  if (s_nsym < 9) s_sym[s_nsym++] = dah ? '-' : '.';
}

static void decodeTick(uint64_t t) {
  if (s_down || !s_upAt) return;
  uint32_t gap = (uint32_t)(t - s_upAt), u = unitUs();
  if (s_nsym && gap > 2 * u) endLetter();
  if (!s_wordDone && gap > 5 * u) { if (s_ntext && s_text[s_ntext - 1] != ' ') addChar(' '); s_wordDone = true; }
}

// ---------- screen ----------
static void compose() {
  char b[24];
  snprintf(b, sizeof b, "MCT3 %2uwpm %s", g_set.wpm, g_set.mode == STRAIGHT ? "Str" : g_set.mode == IAMBIC_A ? "IamA" : "IamB");
  put(0, b);
  snprintf(b, sizeof b, "%s %s %s %s", Serial ? "PC" : "--", s_padD ? "D" : ".", s_padA ? "A" : ".", outTxt(g_set.output));
  put(1, b);
  put(2, "");
  itemLine(b); put(3, b);
  for (int r = 0; r < 4; r++) {
    char line[17] = {0};
    int start = r * 16;
    if (start < s_ntext) strncpy(line, s_text + start, 16);
    put(4 + r, line);
  }
}

static int s_cr = 0, s_cc = 0;
static void drawOne() {  // draw the next changed character, if any
  if (!s_oledOk) return;
  for (int n = 0; n < 128; n++) {
    int r = s_cr, c = s_cc;
    if (++s_cc == 16) { s_cc = 0; s_cr = (s_cr + 1) & 7; }
    if (want[r][c] != have[r][c]) {
      char s[2] = {want[r][c], 0};
      oled.setInverseFont(r == 3 ? 1 : 0);
      oled.drawString(c, r, s);
      have[r][c] = want[r][c];
      return;
    }
  }
}

void uiSetup() {
  pinMode(PIN_ENC_A, INPUT_PULLUP);
  pinMode(PIN_ENC_B, INPUT_PULLUP);
  pinMode(PIN_ENC_SW, INPUT_PULLUP);
  s_encState = (digitalRead(PIN_ENC_A) << 1) | digitalRead(PIN_ENC_B);
  attachInterrupt(digitalPinToInterrupt(PIN_ENC_A), encIsr, CHANGE);
  attachInterrupt(digitalPinToInterrupt(PIN_ENC_B), encIsr, CHANGE);

  Wire.setSDA(PIN_SDA); Wire.setSCL(PIN_SCL);
  Wire.begin();
  Wire.beginTransmission(0x3C);
  s_oledOk = Wire.endTransmission() == 0;  // runs fine with no screen attached
  if (s_oledOk) {
    oled.begin();
    Wire.setClock(400000);
    oled.setFont(u8x8_font_chroma48medium8_r);
    oled.clearDisplay();
  }
  memset(have, ' ', sizeof have);
  for (auto &r : have) r[16] = 0;
}

void uiService() {
  uint64_t t = time_us_64();
  // knob
  int d = encSteps();
  if (d) adjust(d);
  // button: click = next setting, hold 1 s = back to speed
  static bool down = false, held = false; static uint32_t at = 0;
  bool b = !digitalRead(PIN_ENC_SW);
  uint32_t ms = millis();
  if (b && !down && ms - at > 30) { down = true; held = false; at = ms; }
  else if (b && down && !held && ms - at > 1000) { held = true; s_item = I_WPM; }
  else if (!b && down && ms - at > 30) { down = false; if (!held) s_item = (s_item + 1) % I_COUNT; at = ms; }

  decodeTick(t);
  static uint32_t lastCompose = 0;
  if (ms - lastCompose >= 50) { compose(); lastCompose = ms; }
  drawOne();
}
