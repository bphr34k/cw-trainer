// MCT v3 - trainer modes (core 0): menu, keyer, settings, Koch lessons, listen & send back, warm-up.
// Content and pass marks follow the web trainer (js/data.js, js/core.js defaults):
// character test 90 %, word test 70 %, playback 20 wpm characters at 15 wpm effective.
//
// Controls: hold the knob 1 s = back one level (from the keyer, back = the menu). Lists: turn to move
// (wraps around), click to choose. Settings: click to edit a value, turn to change it, click to finish.
// In the drills: click = play it again, turn = skip ahead (in a lesson, to the next step).
#include "app.h"
#include "store.h"
#include "content.h"
#include <string.h>

enum Mode { M_MENU, M_KEYER, M_SETTINGS, M_CALL, M_PICK, M_LESSON, M_ECHO, M_WARM };
static Mode s_mode = M_KEYER;
static uint32_t rnd(uint32_t n) { return n ? rp2040.hwrand32() % n : 0; }
static int clampi(int v, int lo, int hi) { return v < lo ? lo : v > hi ? hi : v; }
static int wrapi(int v, int n) { return ((v % n) + n) % n; }

// ---------------------------------------------------------------- progress helpers
static int topMastered() { int t = 0; for (int n = 1; n <= 8; n++) if (g_prog.mastered[n]) t = n; return t; }
static bool unlocked(int n) { return n <= topMastered() + 1; }
static int curLesson() { return clampi(topMastered() + 1, 1, 8); }
static void poolFor(int n, char *out) {  // all characters taught up to session n
  out[0] = 0;
  for (int i = 0; i < n && i < 8; i++) strcat(out, LESSONS[i].chars);
}

// ---------------------------------------------------------------- weak characters
static const char ALLCH[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,?/+=*&~(";
static uint8_t s_miss[sizeof(ALLCH)];
static int chIdx(char c) { const char *p = strchr(ALLCH, c); return p ? p - ALLCH : -1; }
static void markChar(char c, bool ok) {
  int i = chIdx(c); if (i < 0) return;
  if (ok) { if (s_miss[i]) s_miss[i]--; } else if (s_miss[i] < 6) s_miss[i] += 2;
}
static char pickChar(const char *pool) {  // characters missed recently come up more often
  int n = strlen(pool), tot = 0, w[64];
  for (int i = 0; i < n && i < 64; i++) { int k = chIdx(pool[i]); w[i] = 1 + (k >= 0 ? s_miss[k] : 0); tot += w[i]; }
  int r = rnd(tot);
  for (int i = 0; i < n && i < 64; i++) { if (r < w[i]) return pool[i]; r -= w[i]; }
  return pool[0];
}

// ---------------------------------------------------------------- word lists
static char s_tok[2600];
static const char *s_toks[400];
static int s_ntok = 0;
static bool fitsPool(const char *w, const char *pool) {
  for (; *w; w++) if (!strchr(pool, *w) && !(*w >= '0' && *w <= '9')) return false;
  return true;
}
static void loadToks(const char *list, const char *pool) {  // split, keep the ones this pool can send
  strncpy(s_tok, list, sizeof s_tok - 1); s_tok[sizeof s_tok - 1] = 0;
  s_ntok = 0;
  for (char *p = strtok(s_tok, " "); p && s_ntok < 400; p = strtok(nullptr, " "))
    if (!pool || fitsPool(p, pool)) s_toks[s_ntok++] = p;
}

// ---------------------------------------------------------------- echo engine (play, then the operator sends it back)
enum EState { E_IDLE, E_PLAY, E_WAIT, E_RESULT };
struct Echo {
  char item[24], got[24];
  int ng, tries;
  bool hide, autoPlay, lastOk;
  EState st;
  uint32_t resultAt, playSeq, rtMs;
  uint64_t playEnd;
  bool done;      // item finished (passed, or failed twice)
  bool firstOk;   // passed on the first try
};
static Echo E;

static void echoPlay() {
  if (g_play.state != PLAY_IDLE || uiKeyBusy()) return;
  strncpy(g_play.text, E.item, sizeof g_play.text - 1);
  g_play.cwpm = g_set.cwpm; g_play.ewpm = g_set.ewpm;
  E.playSeq = g_play.doneSeq;
  __dmb();
  g_play.state = PLAY_REQ;
  E.st = E_PLAY;
}
static void echoBegin(const char *item, bool hide, bool autoPlay) {
  memset(&E, 0, sizeof E);
  strncpy(E.item, item, sizeof E.item - 1);
  E.hide = hide; E.autoPlay = autoPlay;
  E.st = E_WAIT;
  E.playEnd = time_us_64();
  if (autoPlay) echoPlay();
}
static void echoResult(bool ok) {
  E.lastOk = ok;
  if (ok) { if (E.tries == 0) E.firstOk = true; }
  else E.tries++;
  E.st = E_RESULT;
  E.resultAt = millis();
}
static void echoChar(char c) {
  if (E.st == E_PLAY) E.st = E_WAIT;  // the operator cut the playback short with the paddle
  if (E.st != E_WAIT) return;
  if (c == ' ') return;                              // pauses never grade
  if (c == '^') { E.ng = 0; E.got[0] = 0; return; }  // HH: start this item over, no penalty
  if (E.ng == 0) E.rtMs = (uint32_t)((uiLetterStart() > E.playEnd ? uiLetterStart() - E.playEnd : 0) / 1000);
  if (E.ng < 23) { E.got[E.ng++] = c; E.got[E.ng] = 0; }
  int len = strlen(E.item);
  if (strncmp(E.got, E.item, E.ng)) {  // wrong character: grade now
    for (int i = 0; i < E.ng && i < len; i++) markChar(E.item[i], E.got[i] == E.item[i]);
    echoResult(false);
  } else if (E.ng >= len) {
    for (int i = 0; i < len; i++) markChar(E.item[i], E.tries == 0);
    echoResult(true);
  }
}
// returns true once when the item is finished
static bool echoService(const Input &in) {
  if (E.st == E_PLAY && g_play.doneSeq != E.playSeq && g_play.state == PLAY_IDLE) {
    E.st = E_WAIT; E.playEnd = g_play.endUs;
  }
  if (in.click && E.st != E_RESULT && E.ng == 0) echoPlay();
  if (E.st == E_RESULT) {
    uint32_t wait = E.lastOk ? 700 : (E.tries == 2 ? 1500 : 900);
    if (millis() - E.resultAt >= wait) {
      if (E.lastOk) { E.st = E_IDLE; E.done = true; return true; }
      E.ng = 0; E.got[0] = 0; E.st = E_WAIT;  // try again until it's right (after 2 misses the answer shows)
      if (E.autoPlay) echoPlay();
    }
  }
  return false;
}
static void echoDrawBody() {  // rows 1-4
  bool reveal = !E.hide || E.tries >= 2 || (E.st == E_RESULT && E.lastOk);  // a first retry stays hidden
  if (E.st == E_PLAY) scrRow(1, false, "Listen...");
  else if (E.st == E_WAIT && E.tries >= 2) scrRow(1, true, E.ng ? "Sending..." : "Send it");
  else if (E.st == E_WAIT) scrRow(1, false, E.ng ? "Sending..." : "Your turn");
  else if (E.lastOk) scrRow(1, false, E.rtMs && E.rtMs < 9999 && E.tries == 0 ? "OK  %lums" : "OK", (unsigned long)E.rtMs);
  else if (E.tries < 2) scrRow(1, true, "Again");
  else scrRow(1, true, "It was:");
  if (strlen(E.item) <= 8) { scrBig(reveal ? E.item : "?"); }
  else { scrBig(nullptr); scrRow(2, false, "%s", reveal ? E.item : "?"); scrRow(3, false, ""); }
  scrRow(4, false, "Sent: %s", E.got);
}

// ---------------------------------------------------------------- menu
static const char *const MENU[] = {"Keyer", "Warm-up", "Lessons", "Listen & send", "Settings"};
static const int MENU_N = 5;
static int s_menu = 0;

// ---------------------------------------------------------------- keyer screen
static char s_text[65]; static int s_ntext = 0;
static uint32_t s_lastCharMs = 0;
static void keyerChar(char c) {
  s_lastCharMs = millis();
  if (c == ' ' && (!s_ntext || s_text[s_ntext - 1] == ' ')) return;
  if (s_ntext == 64) { memmove(s_text, s_text + 16, 48); s_ntext = 48; }
  s_text[s_ntext++] = c; s_text[s_ntext] = 0;
}

// ---------------------------------------------------------------- settings
enum Item { I_WPM, I_MODE, I_CALL, I_HEAD, I_SIZE, I_CLEAR, I_CWPM, I_EWPM, I_TONE, I_VOL, I_SIDE, I_SWAP, I_OUT, I_POL, I_COUNT };
static const char *const CLRTXT[] = {"Off", "15s", "30s", "60s"};
static const uint32_t CLRMS[] = {0, 15000, 30000, 60000};
static int s_item = 0;
static bool s_edit = false;  // settings: value being changed
static const char *modeTxt(uint8_t m) { return m == IAMBIC_A ? "Iambic A" : m == STRAIGHT ? "Straight" : "Iambic B"; }
static const char *modeShort(uint8_t m) { return m == IAMBIC_A ? "IamA" : m == STRAIGHT ? "Str" : "IamB"; }
static const char *outTxt(uint8_t o) { return o == OUT_KEYED ? "Keyed" : o == OUT_PADDLES ? "Paddles" : "None"; }
static void adjust(int item, int d) {
  switch (item) {
    case I_WPM:  g_set.wpm = clampi(g_set.wpm + d, 10, 40); break;
    case I_MODE: g_set.mode = (g_set.mode + 3 + (d > 0 ? 1 : -1)) % 3; break;
    case I_CWPM: g_set.cwpm = clampi(g_set.cwpm + d, 10, 40); if (g_set.ewpm > g_set.cwpm) g_set.ewpm = g_set.cwpm; break;
    case I_EWPM: g_set.ewpm = clampi(g_set.ewpm + d, 5, g_set.cwpm); break;
    case I_TONE: g_set.toneHz = clampi(g_set.toneHz + 10 * d, 400, 1000); break;
    case I_VOL:  g_set.volPct = clampi(g_set.volPct + d, 1, 50); break;
    case I_SIDE: g_set.sidetone = !g_set.sidetone; break;
    case I_SWAP: g_set.swap = !g_set.swap; break;
    case I_OUT:  g_set.output = (g_set.output + 3 + (d > 0 ? 1 : -1)) % 3; break;
    case I_POL:  g_set.activeLow = !g_set.activeLow; break;
    case I_HEAD: g_set.showCall = !g_set.showCall; break;
    case I_SIZE: g_set.bigText = !g_set.bigText; break;
    case I_CLEAR: g_set.autoClr = (g_set.autoClr + 4 + (d > 0 ? 1 : -1)) % 4; break;
    case I_CALL: return;  // edited on its own screen (click)
  }
  storeMarkDirty();
}
static void itemLine(int item, char *b) {
  switch (item) {
    case I_WPM:  snprintf(b, 17, "Key speed %2u", g_set.wpm); break;
    case I_MODE: snprintf(b, 17, "Mode %s", modeTxt(g_set.mode)); break;
    case I_CWPM: snprintf(b, 17, "Copy char %2u", g_set.cwpm); break;
    case I_EWPM: snprintf(b, 17, "Copy eff  %2u", g_set.ewpm); break;
    case I_TONE: snprintf(b, 17, "Tone %4u Hz", g_set.toneHz); break;
    case I_VOL:  snprintf(b, 17, "Volume %2u%%", g_set.volPct); break;
    case I_SIDE: snprintf(b, 17, "Sidetone %s", g_set.sidetone ? "On" : "Off"); break;
    case I_SWAP: snprintf(b, 17, "Swap pad %s", g_set.swap ? "Yes" : "No"); break;
    case I_OUT:  snprintf(b, 17, "USB out %s", outTxt(g_set.output)); break;
    case I_POL:  snprintf(b, 17, "Buzzer %s", g_set.activeLow ? "ActLow" : "ActHi"); break;
    case I_CALL: snprintf(b, 17, "Call %s", g_set.call[0] ? (const char *)g_set.call : "(click)"); break;
    case I_HEAD: snprintf(b, 17, "Top line %s", g_set.showCall ? "Call" : "Status"); break;
    case I_SIZE: snprintf(b, 17, "Text %s", g_set.bigText ? "Large" : "Small"); break;
    case I_CLEAR: snprintf(b, 17, "Auto clear %s", CLRTXT[g_set.autoClr]); break;
  }
}

// ---------------------------------------------------------------- callsign entry (send it, or dial it)
static const char CALLCH[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/";
static char s_cbuf[11]; static int s_ccur = 0;
static void callBegin() { memset(s_cbuf, 0, sizeof s_cbuf); strncpy(s_cbuf, (const char *)g_set.call, 10); s_ccur = 0; }
static void callSave() {
  int n = strlen(s_cbuf);
  while (n && s_cbuf[n - 1] == ' ') s_cbuf[--n] = 0;
  memset((void *)g_set.call, 0, sizeof g_set.call);
  strncpy((char *)g_set.call, s_cbuf, 10);
  storeMarkDirty();
}
static void callChar(char c) {
  if (!strchr(CALLCH, c) || !c || s_ccur >= 10) return;
  s_cbuf[s_ccur++] = c;
}
static void callService(const Input &in) {
  if (in.turn) {
    int len = strlen(s_cbuf);
    if (s_ccur > len) s_ccur = len;
    const char *p = s_ccur < len ? strchr(CALLCH, s_cbuf[s_ccur]) : nullptr;
    int i = p ? p - CALLCH : (in.turn > 0 ? -1 : 0);
    int n = sizeof CALLCH - 1;
    s_cbuf[s_ccur] = CALLCH[((i + in.turn) % n + n) % n];
  }
  if (in.click) {
    if (s_ccur >= (int)strlen(s_cbuf) || s_ccur >= 9) { callSave(); s_mode = M_SETTINGS; return; }  // click past the end = done
    s_ccur++;
  }
}
static void callDraw() {
  scrRow(0, false, "Callsign");
  scrRow(1, false, "Send it or turn");
  char show[9] = {0}; strncpy(show, s_cbuf, 8);
  scrBigBand(1, show[0] ? show : " ", false);
  char cur[17]; memset(cur, ' ', 16); cur[16] = 0;
  if (s_ccur < 8) { cur[s_ccur * 2] = '^'; cur[s_ccur * 2 + 1] = '^'; }
  scrRow(4, false, "%s", cur);
  scrRow(5, false, "Click: next");
  scrRow(6, false, "Click at end: OK");
  scrRow(7, false, "Hold: save, back");
}

// ---------------------------------------------------------------- lessons
enum Step { S_INTRO, S_CHARS, S_GROUPS, S_WORDS, S_CALLS, S_NUMS, S_DONE };
static const char *const STEPNAME[] = {"New", "Chars", "Groups", "Words", "Calls", "Numbers", "Done"};
static const int STEPN[] = {0, 20, 5, 10, 5, 5, 0};
static int s_pick = 1;
struct LessonRun { int n, step, idx, total, ok, introChar, introOk, charPct, wordPct; bool hasWords; char pool[48]; };
static LessonRun R;

static void lessonItem();
static void lessonStep(int step) {
  R.step = step; R.idx = 0; R.total = 0; R.ok = 0;
  const Lesson &l = LESSONS[R.n - 1];
  if (step == S_WORDS) { loadToks(l.words, R.pool); R.hasWords = s_ntok > 0; if (!s_ntok) return lessonStep(S_CALLS); }
  if (step == S_CALLS) { loadToks(l.calls, R.pool); if (!s_ntok) return lessonStep(S_NUMS); }
  if (step == S_NUMS) { loadToks(l.nums, R.pool); if (!s_ntok) return lessonStep(S_DONE); }
  if (step == S_DONE) {
    int wp = R.hasWords ? R.wordPct : 100;
    g_prog.charPct[R.n] = R.charPct; g_prog.wordPct[R.n] = R.hasWords ? R.wordPct : 0;
    if (R.charPct >= 90 && wp >= 70) g_prog.mastered[R.n] = 1;
    storeMarkDirty();
    E.st = E_IDLE;
    return;
  }
  lessonItem();
}
static void lessonStart(int n) {
  memset(&R, 0, sizeof R);
  R.n = n; poolFor(n, R.pool);
  lessonStep(S_INTRO);
}
static void lessonItem() {
  const Lesson &l = LESSONS[R.n - 1];
  char it[24] = {0};
  switch (R.step) {
    case S_INTRO: it[0] = l.chars[R.introChar]; echoBegin(it, false, true); return;
    case S_CHARS: it[0] = rnd(10) < 4 ? l.chars[rnd(strlen(l.chars))] : pickChar(R.pool); break;
    case S_GROUPS: for (int i = 0; i < 4; i++) it[i] = pickChar(R.pool); break;
    default: strncpy(it, s_toks[rnd(s_ntok)], 23); break;
  }
  echoBegin(it, true, true);
}
static void lessonService(const Input &in) {
  if (R.step == S_DONE) {
    if (in.click) { s_pick = clampi(curLesson(), 1, 8); s_mode = M_PICK; }
    return;
  }
  if (in.turn > 0) {  // skip to the next step
    if (R.step == S_CHARS) R.charPct = R.total ? R.ok * 100 / R.total : 0;
    if (R.step == S_WORDS) R.wordPct = R.total ? R.ok * 100 / R.total : 0;
    if (g_play.state == PLAY_BUSY) g_play.state = PLAY_STOP;
    lessonStep(R.step + 1);
    return;
  }
  if (!echoService(in)) return;
  const Lesson &l = LESSONS[R.n - 1];
  if (R.step == S_INTRO) {  // each new character: echo it correctly twice
    if (E.lastOk && ++R.introOk >= 2) { R.introOk = 0; R.introChar++; }
    if (!l.chars[R.introChar]) return lessonStep(S_CHARS);
    return lessonItem();
  }
  R.total++; if (E.firstOk) R.ok++;
  if (R.total >= STEPN[R.step]) {
    if (R.step == S_CHARS) R.charPct = R.ok * 100 / R.total;
    if (R.step == S_WORDS) R.wordPct = R.ok * 100 / R.total;
    return lessonStep(R.step + 1);
  }
  lessonItem();
}
static void lessonDraw() {
  if (R.step == S_DONE) {
    scrBig(nullptr);
    bool m = g_prog.mastered[R.n];
    scrRow(0, false, "Session %d done", R.n);
    scrRow(1, !m, m ? "Mastered!" : "Not yet");
    scrRow(2, false, "Chars %3d%% /90", R.charPct);
    if (R.hasWords) scrRow(3, false, "Words %3d%% /70", R.wordPct); else scrRow(3, false, "");
    scrRow(4, false, "");
    scrRow(5, false, m && R.n < 8 ? "Next: session %d" : "", R.n + 1);
    scrRow(6, false, "Click: lessons");
    scrRow(7, false, "Hold: back");
    return;
  }
  if (R.step == S_INTRO) scrRow(0, false, "S%d New %d/%d", R.n, R.introChar + 1, (int)strlen(LESSONS[R.n - 1].chars));
  else scrRow(0, false, "S%d %s %d/%d", R.n, STEPNAME[R.step], R.total + 1, STEPN[R.step]);
  echoDrawBody();
  scrRow(5, false, R.total ? "Score %d%%" : "", R.total ? R.ok * 100 / R.total : 0);
  scrRow(6, false, "Click: again");
  scrRow(7, false, "Turn: next step");
}
static void pickDraw() {
  scrBig(nullptr);
  scrRow(0, false, "Lessons");
  scrRow(1, false, "Mastered: %d/8", topMastered());
  int first = clampi(s_pick - 3, 1, 3);
  for (int i = 0; i < 6; i++) {
    int n = first + i;
    const char *st = g_prog.mastered[n] ? "M" : unlocked(n) ? "open" : "lock";
    scrRow(2 + i, n == s_pick, "S%d %-6s %s", n, LESSONS[n - 1].chars, st);
  }
}

// ---------------------------------------------------------------- listen & send back (free practice)
static const char *const KIND[] = {"Chars", "Groups", "Words"};
static int s_kind = 0, s_eTot = 0, s_eOk = 0;
static char s_ePool[48];
static void freeItem() {
  char it[24] = {0};
  if (s_kind == 0) it[0] = pickChar(s_ePool);
  else if (s_kind == 1) for (int i = 0; i < 4; i++) it[i] = pickChar(s_ePool);
  else strncpy(it, s_ntok ? s_toks[rnd(s_ntok)] : "TEA", 23);
  echoBegin(it, true, true);
}
static void freeStart() {
  poolFor(curLesson(), s_ePool);
  s_eTot = s_eOk = 0;
  // words: every lesson's list, filtered to the characters taught so far
  static char all[2600]; all[0] = 0;
  for (int i = 0; i < curLesson(); i++) { strncat(all, LESSONS[i].words, sizeof all - strlen(all) - 2); strcat(all, " "); }
  loadToks(all, s_ePool);
  freeItem();
}
static void freeService(const Input &in) {
  if (in.turn) {
    s_kind = (s_kind + 3 + (in.turn > 0 ? 1 : -1)) % 3;
    if (g_play.state == PLAY_BUSY) g_play.state = PLAY_STOP;
    s_eTot = s_eOk = 0;
    freeItem();
    return;
  }
  if (!echoService(in)) return;
  s_eTot++; if (E.firstOk) s_eOk++;
  freeItem();
}
static void freeDraw() {
  scrRow(0, false, "%s S1-%d %d/%d", KIND[s_kind], curLesson(), s_eOk, s_eTot);
  echoDrawBody();
  scrRow(5, false, s_eTot ? "Score %d%%" : "", s_eTot ? s_eOk * 100 / s_eTot : 0);
  scrRow(6, false, "Click: again");
  scrRow(7, false, "Turn: %s", KIND[(s_kind + 1) % 3]);
}

// ---------------------------------------------------------------- warm-up (sending practice, no clock)
// Word spaces are ignored: it just watches the characters. Repeated groups (11111, EEEEE) count
// correct characters and a wrong one resets the count. Mixed groups (ABCDEF, words) hold your place
// until the right character comes. HH (7+ dits) restarts the group. A finished group moves on by itself.
static int s_wLine = 0, s_wTok = 0, s_wPos = 0, s_wClean = 0, s_wGroups = 0;
static bool s_wDone = false, s_wErr = false, s_wSame = false, s_wErrGroup = false;
static char s_wItem[24];
static uint32_t s_wAt = 0;  // when the group was finished (0 = in progress)
static void warmItem() {
  loadToks(WARMUP[s_wLine], nullptr);
  while (s_wTok >= s_ntok) {
    s_wLine++; s_wTok = 0;
    if (s_wLine >= WARMUP_LINES) { s_wDone = true; return; }
    loadToks(WARMUP[s_wLine], nullptr);
  }
  strncpy(s_wItem, s_toks[s_wTok], 23); s_wItem[23] = 0;
  s_wSame = true;
  for (int i = 1; s_wItem[i]; i++) if (s_wItem[i] != s_wItem[0]) s_wSame = false;
  s_wPos = 0; s_wErr = false; s_wErrGroup = false; s_wAt = 0;
}
static void warmStart() { s_wLine = s_wTok = s_wClean = s_wGroups = 0; s_wDone = false; warmItem(); }
static void warmNext() { s_wTok++; warmItem(); }
static void warmChar(char c) {
  if (s_wDone || s_wAt || c == ' ') return;
  if (c == '^') { s_wPos = 0; s_wErr = false; return; }
  if (c == s_wItem[s_wPos]) {
    s_wErr = false;
    if (!s_wItem[++s_wPos]) { s_wGroups++; if (!s_wErrGroup) s_wClean++; s_wAt = millis() | 1; }
  } else {
    s_wErr = true; s_wErrGroup = true;
    if (s_wSame) s_wPos = 0;  // repeated group: count starts over
  }
}
static void warmPlay() {
  if (g_play.state != PLAY_IDLE || uiKeyBusy()) return;
  strncpy(g_play.text, s_wItem, sizeof g_play.text - 1);
  g_play.cwpm = g_set.cwpm; g_play.ewpm = g_set.ewpm;
  __dmb();
  g_play.state = PLAY_REQ;
}
static void warmService(const Input &in) {
  if (s_wDone) { if (in.click) { lessonStart(curLesson()); s_mode = M_LESSON; } return; }
  if (in.turn > 0) { warmNext(); return; }
  if (in.click) warmPlay();
  if (s_wAt && millis() - s_wAt > 600) warmNext();
}
static void warmDraw() {
  if (s_wDone) {
    scrRow(0, false, "Warm-up done");
    scrRow(1, false, "%d/%d clean", s_wClean, s_wGroups);
    for (int r = 2; r < 6; r++) scrRow(r, false, "");
    scrRow(6, false, "Click: session %d", curLesson());
    scrRow(7, false, "Hold: back");
    return;
  }
  int n = strlen(s_wItem);
  scrRow(0, false, "Warm-up %d/%d", s_wLine + 1, WARMUP_LINES);
  if (s_wAt) scrRow(1, false, "Good!");
  else if (s_wErr) scrRow(1, true, s_wSame ? "Again from 0" : "Try again");
  else scrRow(1, false, "Send it   %d/%d", s_wPos, n);
  char big[2] = {s_wAt ? ' ' : s_wItem[s_wPos], 0};
  scrBig(s_wAt ? "OK" : big);
  scrRow(4, false, "%s", s_wItem);
  char cur[17]; memset(cur, ' ', 16); cur[16] = 0;
  if (!s_wAt && s_wPos < 16) cur[s_wPos] = '^';
  scrRow(5, false, "%s", cur);
  scrRow(6, false, "Click: hear it");
  scrRow(7, false, "Turn: skip");
}

// ---------------------------------------------------------------- dispatch
void appSetup() {}

void appOnChar(char c) {
  if (s_mode == M_KEYER) keyerChar(c == '#' ? '_' : c);  // '_' = not a Morse character
  else if (s_mode == M_CALL) callChar(c);
  else if (s_mode == M_WARM) warmChar(c);
  else if (s_mode == M_LESSON || s_mode == M_ECHO) echoChar(c);
}

void appService(const Input &in) {
  if (in.hold) {  // back one level
    if (g_play.state == PLAY_BUSY || g_play.state == PLAY_REQ) g_play.state = PLAY_STOP;
    E.st = E_IDLE;
    switch (s_mode) {
      case M_CALL: callSave(); s_mode = M_SETTINGS; break;
      case M_LESSON: s_mode = M_PICK; break;
      case M_MENU: s_mode = M_KEYER; break;
      case M_KEYER: s_menu = 0; s_mode = M_MENU; break;
      default: s_mode = M_MENU; break;
    }
    s_edit = false;
    return;
  }
  switch (s_mode) {
    case M_MENU:
      if (in.turn) s_menu = wrapi(s_menu + in.turn, MENU_N);
      if (in.click) {
        switch (s_menu) {
          case 0: s_mode = M_KEYER; break;
          case 1: s_mode = M_WARM; warmStart(); break;
          case 2: s_pick = curLesson(); s_mode = M_PICK; break;
          case 3: s_mode = M_ECHO; freeStart(); break;
          case 4: s_mode = M_SETTINGS; s_edit = false; break;
        }
      }
      break;
    case M_KEYER:
      if (in.turn) adjust(I_WPM, in.turn);
      if (in.click) { s_ntext = 0; s_text[0] = 0; }
      if (g_set.autoClr && s_ntext && millis() - s_lastCharMs > CLRMS[g_set.autoClr]) { s_ntext = 0; s_text[0] = 0; }
      break;
    case M_SETTINGS:
      if (in.turn) { if (s_edit) adjust(s_item, in.turn); else s_item = wrapi(s_item + in.turn, I_COUNT); }
      if (in.click) {
        if (s_item == I_CALL) { callBegin(); s_mode = M_CALL; }
        else s_edit = !s_edit;
      }
      break;
    case M_CALL: callService(in); break;
    case M_PICK:
      if (in.turn) s_pick = wrapi(s_pick - 1 + in.turn, 8) + 1;
      if (in.click && unlocked(s_pick)) { lessonStart(s_pick); s_mode = M_LESSON; }
      break;
    case M_LESSON: lessonService(in); break;
    case M_ECHO: freeService(in); break;
    case M_WARM: warmService(in); break;
  }
}

void appDraw() {
  char b[24];
  scrBigOff();  // each screen turns on the double-size bands it uses
  switch (s_mode) {
    case M_MENU:
      scrBig(nullptr);
      scrRow(0, false, "MCT3 menu");
      scrRow(1, false, "%uwpm %s %s", g_set.wpm, modeShort(g_set.mode), Serial ? "PC" : "");
      for (int i = 0; i < 5; i++) scrRow(2 + i, i == s_menu, " %s", MENU[i]);
      scrRow(7, false, "");
      break;
    case M_KEYER: {
      bool head = g_set.showCall && g_set.call[0];
      if (head) scrBigBand(0, (const char *)g_set.call, true);
      else {
        scrRow(0, false, "MCT3 %2uwpm %s", g_set.wpm, modeShort(g_set.mode));
        scrRow(1, false, "%s %s %s %s", Serial ? "PC" : "--", uiPadDit() ? "D" : ".", uiPadDah() ? "A" : ".", outTxt(g_set.output));
      }
      if (g_set.bigText) {  // 3 lines x 8 at double size, newest line at the bottom
        int lines = (s_ntext + 7) / 8, first = lines > 3 ? lines - 3 : 0;
        for (int i = 0; i < 3; i++) {
          char line[9] = {0};
          int at = (first + i) * 8;
          if (at < s_ntext) strncpy(line, s_text + at, 8);
          scrBigBand(1 + i, line, false);
        }
      } else {
        scrRow(2, false, head ? "" : "Turn: speed");
        scrRow(3, false, head ? "" : "Click: clear");
        for (int r = 0; r < 4; r++) {
          char line[17] = {0};
          if (r * 16 < s_ntext) strncpy(line, s_text + r * 16, 16);
          scrRow(4 + r, false, "%s", line);
        }
      }
      break;
    }
    case M_SETTINGS: {
      scrBig(nullptr);
      scrRow(0, false, "Settings");
      scrRow(1, false, s_edit ? "Turn: change" : s_item == I_CALL ? "Click: enter" : "Click: edit");
      int first = clampi(s_item - 2, 0, I_COUNT - 6);
      for (int i = 0; i < 6; i++) {
        int it = first + i;
        itemLine(it, b);
        scrRow(2 + i, it == s_item, "%c%s", it == s_item && s_edit ? '>' : ' ', b);
      }
      break;
    }
    case M_CALL: callDraw(); break;
    case M_PICK: pickDraw(); break;
    case M_LESSON: lessonDraw(); break;
    case M_ECHO: freeDraw(); break;
    case M_WARM: warmDraw(); break;
  }
}
