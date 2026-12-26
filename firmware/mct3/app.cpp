// MCT v3 - trainer modes (core 0): menu, keyer, Koch lessons, listen & send back, warm-up, settings.
// Content follows the web trainer (js/data.js) plus a numbers session (session 0).
//
// Controls: hold the knob 1 s = back one level (from the keyer, back = the menu). Lists: turn to move
// (wraps around), click to choose. Settings: click to edit a value, turn to change it, click to finish.
// In the drills: click = play it again, turn = skip ahead (in a lesson, to the next step).
// Lessons with Text = Large: full-screen character, click = pause / resume, turn = forward / back.
//
// Learning order (from the K5LN manual):
//   Every lesson opens with a numbers listen: 1 to 0 and back to 1, each digit 10 times, at
//   30 wpm characters / 22 wpm spacing, shown on screen. Listen only; click skips it.
//   Session 0 teaches sending the digits: listen, send each 5 times, a 20-digit drill (pass 80 %),
//   then whole-number groups. Sessions 1-8 are the K5LN letters: pass 90 % characters, 70 % words.
//   Calls and numbers get their own score and never decide mastery. All sessions stay open.
#include "app.h"
#include "store.h"
#include "content.h"
#include <string.h>

enum Mode { M_MENU, M_KEYER, M_SETTINGS, M_CALL, M_PICK, M_LESSON, M_ECHO, M_WARMPICK, M_WARM, M_GAMES, M_SPRINT };
static Mode s_mode = M_KEYER;
static uint32_t rnd(uint32_t n) { return n ? rp2040.hwrand32() % n : 0; }
static int clampi(int v, int lo, int hi) { return v < lo ? lo : v > hi ? hi : v; }
static int wrapi(int v, int n) { return ((v % n) + n) % n; }

// ---------------------------------------------------------------- sessions (0 = numbers, 1-8 = K5LN)
static const char NUM_CHARS[] = "1234567890";
static const char NUM_GROUPS[] = "142 451 1425 1452 4241 335 1432 6122 1512 3316 807 1625 5763 6146 19 73 88 599 2027 1976";
static const char *sessChars(int n) { return n == 0 ? NUM_CHARS : LESSONS[n - 1].chars; }
static int curLesson() { for (int n = 0; n <= 8; n++) if (!g_prog.mastered[n]) return n; return 8; }
static int passChar(int n) { return n == 0 ? 80 : 90; }
static void poolFor(int n, char *out) {  // letters taught up to session n (session 0: the digits)
  out[0] = 0;
  if (n == 0) { strcpy(out, NUM_CHARS); return; }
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

// ---------------------------------------------------------------- playback helper
static uint32_t s_playSeq = 0;
enum Pause { RUNNING, PAUSED, RESUMING };  // lessons in Large text
static Pause s_pause = RUNNING;
static uint32_t s_holdAt = 0, s_holdMs = 0;  // short silence before the next playback (after a resume or a turn)
static void playHold(uint32_t ms) { s_holdAt = millis(); s_holdMs = ms; }
static bool playText(const char *t, uint8_t cw, uint8_t ew) {
  if (s_pause != RUNNING) return false;
  if (s_holdMs) { if (millis() - s_holdAt < s_holdMs) return false; s_holdMs = 0; }
  if (g_play.state != PLAY_IDLE || uiKeyBusy()) return false;
  strncpy(g_play.text, t, sizeof g_play.text - 1);
  g_play.text[sizeof g_play.text - 1] = 0;
  g_play.cwpm = cw; g_play.ewpm = ew;
  s_playSeq = g_play.doneSeq;
  __dmb();
  g_play.state = PLAY_REQ;
  return true;
}
static bool playDone() { return g_play.state == PLAY_IDLE && g_play.doneSeq != s_playSeq; }
static void playStop() { if (g_play.state == PLAY_BUSY || g_play.state == PLAY_REQ) g_play.state = PLAY_STOP; }

// ---------------------------------------------------------------- echo engine (it plays, you send it back)
enum EState { E_IDLE, E_PLAY, E_WAIT, E_RESULT };
struct Echo {
  char item[24], got[24];
  int ng, tries;
  bool hide, autoPlay, lastOk;
  EState st;
  uint32_t resultAt, rtMs;
  uint64_t playEnd;
  bool firstOk;   // passed on the first try
  bool oneShot;   // games: one try, a miss ends the item
  uint8_t cw, ew; // playback speed
  int replays;    // clicks to hear it again
  bool pend;      // playback wanted, waiting for the player or the key to be free
};
static Echo E;

static void echoPlay() {
  E.pend = !playText(E.item, E.cw, E.ew);
  if (!E.pend) E.st = E_PLAY;
}
static void echoBegin(const char *item, bool hide, bool autoPlay, uint8_t cw = 0, uint8_t ew = 0, bool oneShot = false) {
  memset(&E, 0, sizeof E);
  strncpy(E.item, item, sizeof E.item - 1);
  E.hide = hide; E.autoPlay = autoPlay; E.oneShot = oneShot;
  E.cw = cw ? cw : g_set.cwpm; E.ew = ew ? ew : g_set.ewpm;
  E.st = E_WAIT;
  E.playEnd = time_us_64();
  if (autoPlay) echoPlay();
}
static void echoResult(bool ok) {
  E.lastOk = ok;
  if (ok) { if (E.tries == 0) E.firstOk = true; }
  else E.tries = E.oneShot ? 2 : E.tries + 1;
  E.st = E_RESULT;
  E.resultAt = millis();
}
static void echoChar(char c) {
  if (E.st == E_PLAY) E.st = E_WAIT;  // the operator cut the playback short with the paddle
  if (E.st != E_WAIT || E.pend) return;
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
// returns true once when the item is finished (sent correctly)
static bool echoService(const Input &in) {
  if (E.st == E_WAIT && E.pend) echoPlay();
  if (E.st == E_PLAY && playDone()) { E.st = E_WAIT; E.playEnd = g_play.endUs; }
  if (in.click && E.st != E_RESULT && E.ng == 0) { E.replays++; echoPlay(); }
  if (E.st == E_RESULT) {
    uint32_t wait = E.lastOk ? 700 : (E.tries == 2 ? 1500 : 900);
    if (millis() - E.resultAt >= wait) {
      if (E.lastOk || E.oneShot) { E.st = E_IDLE; return true; }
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

// ---------------------------------------------------------------- repeat engine (send what's shown, no clock)
// Word spaces are ignored. Repeated groups (11111) count correct characters and a wrong one resets the
// count; mixed groups (ABCDEF, words) hold your place until the right character. HH restarts the group.
struct Rep { char item[24]; int pos; bool same, err, errAny; uint32_t at; bool pend; };
static Rep P;
static void repBegin(const char *item) {
  memset(&P, 0, sizeof P);
  strncpy(P.item, item, 23);
  P.same = true;
  for (int i = 1; P.item[i]; i++) if (P.item[i] != P.item[0]) P.same = false;
}
static void repChar(char c) {
  if (P.at || c == ' ' || !P.item[0]) return;
  if (c == '^') { P.pos = 0; P.err = false; return; }
  if (c == P.item[P.pos]) {
    P.err = false;
    if (!P.item[++P.pos]) P.at = millis() | 1;
  } else {
    P.err = true; P.errAny = true;
    if (P.same) P.pos = 0;
  }
}
static bool repDone() { return P.at && millis() - P.at > 600; }
static void repPlay() { playText(P.item, g_set.cwpm, g_set.ewpm); }
static void repDrawBody() {  // rows 1-5
  int n = strlen(P.item);
  if (P.at) scrRow(1, false, "Good!");
  else if (P.err) scrRow(1, true, P.same ? "Again from 0" : "Try again");
  else scrRow(1, false, "Send it   %d/%d", P.pos, n);
  char big[2] = {P.item[P.pos], 0};
  scrBig(P.at ? "OK" : big);
  scrRow(4, false, "%s", P.item);
  char cur[17]; memset(cur, ' ', 16); cur[16] = 0;
  if (!P.at && P.pos < 16) cur[P.pos] = '^';
  scrRow(5, false, "%s", cur);
}

// ---------------------------------------------------------------- numbers listen (1 to 0 and back, 10 each)
static const char NUMSEQ[] = "1234567890987654321";
static const int NUM_REPS = 10;
struct NumListen { int idx; bool playing; };
static NumListen NL;
static void numBegin() { NL.idx = 0; NL.playing = false; }
static int numTotal() { return (int)strlen(NUMSEQ) * NUM_REPS; }
static char numDigit() { return NUMSEQ[NL.idx / NUM_REPS]; }
static bool numService() {  // true when the whole sequence has played
  if (NL.idx >= numTotal()) return true;
  if (NL.playing) {
    if (!playDone()) return false;
    NL.playing = false;
    if (!g_play.aborted) NL.idx++;  // finished normally (a paddle press replays the same digit)
  }
  if (NL.idx >= numTotal()) return true;
  char t[3] = {numDigit(), ' ', 0};  // trailing space = a full word gap after each digit
  if (playText(t, 30, 22)) NL.playing = true;
  return false;
}
static void numDrawBody() {
  char big[2] = {numDigit(), 0};
  scrRow(1, false, "Listen  %d/%d", NL.idx % NUM_REPS + 1, NUM_REPS);
  scrBig(big);
  scrRow(4, false, "Digit %d of %d", NL.idx / NUM_REPS + 1, (int)strlen(NUMSEQ));
  scrRow(5, false, "30/22 wpm");
}

// ---------------------------------------------------------------- menu
static const char *const MENU[] = {"Keyer", "Lessons", "Listen & send", "Warm-up", "Games", "Settings"};
static const int MENU_N = 6;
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
enum Item { I_WPM, I_MODE, I_CALL, I_HEAD, I_SIZE, I_CLEAR, I_CWPM, I_EWPM, I_TONE, I_VOL, I_SIDE, I_SWAP, I_OUT, I_POL, I_RESET, I_COUNT };
static const char *const CLRTXT[] = {"Off", "15s", "30s", "60s"};
static const uint32_t CLRMS[] = {0, 15000, 30000, 60000};
static int s_item = 0;
static bool s_edit = false;     // settings: value being changed
static bool s_resetYes = false; // reset progress: confirm choice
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
    case I_RESET: s_resetYes = !s_resetYes; return;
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
    case I_RESET: snprintf(b, 17, s_edit && s_item == I_RESET ? "Reset? %s" : "Reset progress", s_resetYes ? "YES" : "No"); break;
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
  if (!c || !strchr(CALLCH, c) || s_ccur >= 10) return;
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
enum Step { S_NUMLISTEN, S_NUMSEND, S_INTRO, S_CHARS, S_GROUPS, S_WORDS, S_CALLS, S_NUMS, S_DONE };
static const char *const STEPNAME[] = {"Numbers", "Send", "New", "Chars", "Groups", "Words", "Calls", "Numbers", "Done"};
static const int STEPN[] = {0, 0, 0, 20, 5, 10, 5, 5, 0};
static const int NUM_SEND_REPS = 5;
static int s_pick = 0;
struct LessonRun {
  int n, step, idx, total, ok, introChar, introOk, charPct, wordPct;
  int callTot, callOk;
  bool hasWords, hasCalls;
  char pool[48];
};
static LessonRun R;
static bool s_turnLock = false;  // large lessons: a step was just crossed, ignore the rest of this spin

static void lessonItem();
static void lessonStep(int step) {
  R.step = step; R.idx = 0; R.total = 0; R.ok = 0;
  const bool zero = R.n == 0;
  switch (step) {
    case S_NUMLISTEN: numBegin(); return;
    case S_NUMSEND:   if (!zero) return lessonStep(S_INTRO); R.idx = 0; lessonItem(); return;
    case S_INTRO:     if (zero) return lessonStep(S_CHARS); break;
    case S_GROUPS:    if (zero) return lessonStep(S_NUMS); break;
    case S_WORDS:     if (zero) return lessonStep(S_NUMS);
                      loadToks(LESSONS[R.n - 1].words, R.pool); R.hasWords = s_ntok > 0;
                      if (!s_ntok) return lessonStep(S_CALLS);
                      break;
    case S_CALLS:     if (zero) return lessonStep(S_NUMS);
                      loadToks(LESSONS[R.n - 1].calls, R.pool); if (!s_ntok) return lessonStep(S_NUMS);
                      R.hasCalls = true;
                      break;
    case S_NUMS:      loadToks(zero ? NUM_GROUPS : LESSONS[R.n - 1].nums, R.pool); if (!s_ntok) return lessonStep(S_DONE);
                      R.hasCalls = true;
                      break;
    case S_DONE: {
      int wp = R.hasWords ? R.wordPct : 100;
      g_prog.charPct[R.n] = R.charPct;
      g_prog.wordPct[R.n] = R.hasWords ? R.wordPct : 0;
      g_prog.callPct[R.n] = R.callTot ? R.callOk * 100 / R.callTot : 0;
      if (R.charPct >= passChar(R.n) && wp >= 70) g_prog.mastered[R.n] = 1;
      storeMarkDirty();
      E.st = E_IDLE;
      return;
    }
  }
  lessonItem();
}
static void lessonStart(int n) {
  memset(&R, 0, sizeof R);
  R.n = n; poolFor(n, R.pool);
  s_pause = RUNNING; s_holdMs = 0; s_turnLock = false;
  lessonStep(S_NUMLISTEN);
}
static void lessonItem() {
  const char *ch = sessChars(R.n);
  char it[24] = {0};
  switch (R.step) {
    case S_NUMSEND: memset(it, NUM_CHARS[R.idx], NUM_SEND_REPS); repBegin(it); return;
    case S_INTRO: it[0] = ch[R.introChar]; echoBegin(it, false, true); return;
    case S_CHARS: it[0] = (R.n > 0 && rnd(10) < 4) ? ch[rnd(strlen(ch))] : pickChar(R.pool); break;
    case S_GROUPS: for (int i = 0; i < 4; i++) it[i] = pickChar(R.pool); break;
    default: strncpy(it, s_toks[rnd(s_ntok)], 23); break;
  }
  echoBegin(it, true, true);
}
static void lessonFinishStep() {
  if (R.step == S_CHARS) R.charPct = R.total ? R.ok * 100 / R.total : 0;
  if (R.step == S_WORDS) R.wordPct = R.total ? R.ok * 100 / R.total : 0;
}
static void lessonService(const Input &in) {
  if (R.step == S_DONE) {
    if (in.click) { s_pick = curLesson(); s_mode = M_PICK; }
    return;
  }
  if (R.step == S_NUMLISTEN) {  // listen only: click or turn skips
    if (in.click || in.turn > 0) { playStop(); return lessonStep(S_NUMSEND); }
    if (numService()) lessonStep(S_NUMSEND);
    return;
  }
  if (in.turn > 0) {  // skip to the next step
    lessonFinishStep();
    playStop();
    return lessonStep(R.step + 1);
  }
  if (R.step == S_NUMSEND) {
    if (in.click) repPlay();
    if (!repDone()) return;
    if (!NUM_CHARS[++R.idx]) return lessonStep(S_CHARS);
    return lessonItem();
  }
  if (!echoService(in)) return;
  if (R.step == S_INTRO) {  // each new character: send it back correctly twice
    if (++R.introOk >= 2) { R.introOk = 0; R.introChar++; }
    if (!sessChars(R.n)[R.introChar]) return lessonStep(S_CHARS);
    return lessonItem();
  }
  R.total++; if (E.firstOk) R.ok++;
  if (R.step == S_CALLS || R.step == S_NUMS) { R.callTot++; if (E.firstOk) R.callOk++; }
  if (R.total >= STEPN[R.step]) { lessonFinishStep(); return lessonStep(R.step + 1); }
  lessonItem();
}

// ---- lessons in Large text: one full-screen character, knob = transport control ----
// Click = pause / resume (the current item plays again from its start; nothing is scored).
// Turn right = next digit or new character, or the next step in a scored drill.
// Turn left = back one, or hear it again in a scored drill. One spin never crosses more than one step.
static const uint32_t PLAY_ICON_MS = 800;   // play symbol after a resume
static const uint32_t LEAD_IN_MS = 500;     // then the character is back on screen, before the sound
static uint32_t s_pauseAt = 0, s_resumeAt = 0, s_turnAt = 0;
static bool lessonLarge() { return g_set.bigText && R.step != S_DONE; }

static void lessonPause() {
  if (s_pause == RUNNING) s_pauseAt = millis();
  s_pause = PAUSED;
  playStop();
  NL.playing = false;
}
static void lessonResume() {  // the play symbol has been shown: carry on
  uint32_t held = millis() - s_pauseAt;
  s_pause = RUNNING;
  playHold(LEAD_IN_MS);
  if (R.step == S_NUMSEND) { if (P.at) P.at = (P.at + held) | 1; else P.pend = true; }
  else if (R.step != S_NUMLISTEN) {
    if (E.st == E_RESULT) E.resultAt += held;  // paused on a result: finish showing it
    else { E.st = E_WAIT; E.ng = 0; E.got[0] = 0; E.pend = true; }
  }
}
static void lessonCross(int step) { s_turnLock = true; lessonStep(step); }
static void lessonTurn(int turn) {
  uint32_t ms = millis();
  bool sameSpin = ms - s_turnAt < 400;
  s_turnAt = ms;
  if (s_turnLock && sameSpin) return;
  s_turnLock = false;
  if (R.step >= S_CHARS && turn < 0) {  // scored drill: hear it again
    if (s_pause == RUNNING && E.st == E_WAIT && E.ng == 0) echoPlay();
    return;
  }
  playStop();
  playHold(400);  // stay quiet while the knob is moving
  if (R.step >= S_CHARS) { lessonFinishStep(); return lessonCross(R.step + 1); }
  int d = turn > 0 ? 1 : -1;
  if (R.step == S_NUMLISTEN) {
    NL.playing = false;
    int at = NL.idx / NUM_REPS + d;
    if (at >= (int)strlen(NUMSEQ)) return lessonCross(S_NUMSEND);
    NL.idx = (at < 0 ? 0 : at) * NUM_REPS;
  } else if (R.step == S_NUMSEND) {
    if (R.idx + d >= 0) R.idx += d;
    if (!NUM_CHARS[R.idx]) return lessonCross(S_CHARS);
    lessonItem();
  } else {  // S_INTRO
    R.introOk = 0;
    if (R.introChar + d >= 0) R.introChar += d;
    if (!sessChars(R.n)[R.introChar]) return lessonCross(S_CHARS);
    lessonItem();
  }
}
static void lessonServiceLarge(const Input &in) {
  if (in.click) {
    if (s_pause == PAUSED) { s_pause = RESUMING; s_resumeAt = millis(); }
    else lessonPause();
  }
  if (in.turn) lessonTurn(in.turn);
  if (R.step == S_DONE) { s_pause = RUNNING; return; }
  if (s_pause == PAUSED) { playStop(); return; }
  if (s_pause == RESUMING) {
    if (millis() - s_resumeAt < PLAY_ICON_MS) return;
    lessonResume();
  }
  if (R.step == S_NUMSEND && P.pend) {
    char one[2] = {P.item[0], 0};
    if (playText(one, g_set.cwpm, g_set.ewpm)) P.pend = false;
  }
  lessonService(Input{});  // the knob has been handled; run the lesson as usual
}
static void lessonDrawLarge() {
  char big[9] = {0};
  if (R.step == S_NUMLISTEN) {
    if (s_pause == RUNNING) scrRow(0, false, "S%d Listen %d/%d", R.n, NL.idx % NUM_REPS + 1, NUM_REPS);
    else scrRow(0, false, "S%d Digit %d of %d", R.n, NL.idx / NUM_REPS + 1, (int)strlen(NUMSEQ));
    scrRow(1, false, "Digit %d of %d", NL.idx / NUM_REPS + 1, (int)strlen(NUMSEQ));
    big[0] = numDigit();
  } else if (R.step == S_NUMSEND) {
    scrRow(0, false, "S0 Send %d/10", R.idx + 1);
    if (P.at) scrRow(1, false, "Good!");
    else if (P.err) scrRow(1, true, "Again from 0");
    else scrRow(1, false, "Sent %d of %d", P.pos, (int)strlen(P.item));
    big[0] = P.item[0];
  } else {
    if (R.step == S_INTRO) scrRow(0, false, "S%d New %d/%d", R.n, R.introChar + 1, (int)strlen(sessChars(R.n)));
    else scrRow(0, false, "S%d %s %d/%d", R.n, R.n == 0 && R.step == S_CHARS ? "Digits" : STEPNAME[R.step], R.total + 1, STEPN[R.step]);
    bool reveal = !E.hide || E.tries >= 2 || (E.st == E_RESULT && E.lastOk);
    char last = E.ng ? E.got[E.ng - 1] : ' ';
    if (E.st == E_PLAY || E.pend) scrRow(1, false, "Listen");
    else if (E.st == E_WAIT) scrRow(1, E.tries >= 2, "Your turn");
    else if (E.lastOk) scrRow(1, false, E.rtMs && E.rtMs < 9999 && E.tries == 0 ? "OK  %lums" : "OK", (unsigned long)E.rtMs);
    else scrRow(1, true, E.tries < 2 ? "Sent %c - again" : "Sent %c - it is", last == '#' ? '_' : last);
    // hidden: a question mark, then what has been sent correctly so far
    strncpy(big, reveal ? E.item : (E.st == E_WAIT && E.ng) ? E.got : "?", 8);
  }
  if (s_pause == PAUSED) { scrRow(1, true, "Paused"); scrCanvasPause(); }
  else if (s_pause == RESUMING) { scrRow(1, false, "Resuming"); scrCanvasPlay(); }
  else scrCanvasText(big, R.step > S_INTRO && E.item[1] ? 3 : 0);  // groups: same size from the first letter
}
static void lessonDraw() {
  if (lessonLarge()) return lessonDrawLarge();
  if (R.step == S_DONE) {
    bool m = g_prog.mastered[R.n];
    scrRow(0, false, "Session %d done", R.n);
    scrRow(1, !m, m ? "Mastered!" : "Not yet");
    scrRow(2, false, "%s %3d%% /%d", R.n ? "Chars" : "Digits", R.charPct, passChar(R.n));
    if (R.hasWords) scrRow(3, false, "Words %3d%% /70", R.wordPct); else scrRow(3, false, "");
    if (R.hasCalls) scrRow(4, false, "Calls/num %3d%%", R.callTot ? R.callOk * 100 / R.callTot : 0); else scrRow(4, false, "");
    scrRow(5, false, "");
    scrRow(6, false, "Click: lessons");
    scrRow(7, false, "Hold: back");
    return;
  }
  if (R.step == S_NUMLISTEN) {
    scrRow(0, false, "S%d Numbers", R.n);
    numDrawBody();
    scrRow(6, false, "Listen only");
    scrRow(7, false, "Click: skip");
    return;
  }
  if (R.step == S_NUMSEND) {
    scrRow(0, false, "S0 Send %d/10", R.idx + 1);
    repDrawBody();
    scrRow(6, false, "Click: hear it");
    scrRow(7, false, "Turn: next step");
    return;
  }
  if (R.step == S_INTRO) scrRow(0, false, "S%d New %d/%d", R.n, R.introChar + 1, (int)strlen(sessChars(R.n)));
  else scrRow(0, false, "S%d %s %d/%d", R.n, R.n == 0 && R.step == S_CHARS ? "Digits" : STEPNAME[R.step], R.total + 1, STEPN[R.step]);
  echoDrawBody();
  scrRow(5, false, R.total ? "Score %d%%" : "", R.total ? R.ok * 100 / R.total : 0);
  scrRow(6, false, "Click: again");
  scrRow(7, false, "Turn: next step");
}
static void pickDraw() {
  scrRow(0, false, "Lessons");
  int m = 0; for (int n = 0; n <= 8; n++) m += g_prog.mastered[n];
  scrRow(1, false, "Mastered: %d/9", m);
  int first = clampi(s_pick - 3, 0, 3);
  for (int i = 0; i < 6; i++) {
    int n = first + i;
    char st[8];
    if (g_prog.mastered[n]) strcpy(st, "M");
    else if (g_prog.charPct[n]) snprintf(st, sizeof st, "%d%%", g_prog.charPct[n]);
    else st[0] = 0;
    scrRow(2 + i, n == s_pick, "S%d %-8s %s", n, n ? LESSONS[n - 1].chars : "Numbers", st);
  }
}

// ---------------------------------------------------------------- listen & send back (free practice)
static const char *const KIND[] = {"Chars", "Groups", "Words"};
static int s_kind = 0, s_eTot = 0, s_eOk = 0, s_eUpTo = 1;
static char s_ePool[64];
static void freeItem() {
  char it[24] = {0};
  if (s_kind == 0) it[0] = pickChar(s_ePool);
  else if (s_kind == 1) for (int i = 0; i < 4; i++) it[i] = pickChar(s_ePool);
  else strncpy(it, s_ntok ? s_toks[rnd(s_ntok)] : "TEA", 23);
  echoBegin(it, true, true);
}
static void freeStart() {
  s_eUpTo = clampi(curLesson(), 1, 8);
  poolFor(s_eUpTo, s_ePool);
  if (g_prog.mastered[0]) strcat(s_ePool, NUM_CHARS);
  s_eTot = s_eOk = 0;
  static char all[2600]; all[0] = 0;  // words: every lesson's list, filtered to the characters taught so far
  for (int i = 0; i < s_eUpTo; i++) { strncat(all, LESSONS[i].words, sizeof all - strlen(all) - 2); strcat(all, " "); }
  loadToks(all, s_ePool);
  freeItem();
}
static void freeService(const Input &in) {
  if (in.turn) {
    s_kind = wrapi(s_kind + (in.turn > 0 ? 1 : -1), 3);
    playStop();
    s_eTot = s_eOk = 0;
    freeItem();
    return;
  }
  if (!echoService(in)) return;
  s_eTot++; if (E.firstOk) s_eOk++;
  freeItem();
}
static void freeDraw() {
  scrRow(0, false, "%s S1-%d %d/%d", KIND[s_kind], s_eUpTo, s_eOk, s_eTot);
  echoDrawBody();
  scrRow(5, false, s_eTot ? "Score %d%%" : "", s_eTot ? s_eOk * 100 / s_eTot : 0);
  scrRow(6, false, "Click: again");
  scrRow(7, false, "Turn: %s", KIND[(s_kind + 1) % 3]);
}

// ---------------------------------------------------------------- warm-up (one warm-up, scaled to a level)
// Level 0-8 = "up to session N": 1 to 0, a 5-group of each letter learned so far, then a line of
// those letters mixed. Level 9 = the full CW Academy Everyday Send Code. Pick the level, it's remembered.
static const int WARM_FULL = 9;
static int s_wLevel = 0;
static char s_wBuf[3][400];
static const char *s_wLines[8];
static int s_wNLines = 0, s_wLine = 0, s_wTok = 0, s_wClean = 0, s_wGroups = 0;
static bool s_wDone = false;
static void warmBuild(int level) {
  s_wNLines = 0;
  if (level >= WARM_FULL) { for (int i = 0; i < WARMUP_LINES && i < 8; i++) s_wLines[s_wNLines++] = WARMUP[i]; return; }
  strcpy(s_wBuf[0], "11111 22222 33333 44444 55555 66666 77777 88888 99999 00000");
  s_wLines[s_wNLines++] = s_wBuf[0];
  char pool[48]; poolFor(level, pool);
  if (level == 0 || !pool[0]) return;
  s_wBuf[1][0] = 0;
  for (int i = 0; pool[i]; i++) { char g[7]; memset(g, pool[i], 5); g[5] = ' '; g[6] = 0; strcat(s_wBuf[1], g); }
  s_wLines[s_wNLines++] = s_wBuf[1];
  s_wBuf[2][0] = 0;
  for (int k = 0; k < 6; k++) { char g[7]; for (int i = 0; i < 5; i++) g[i] = pool[rnd(strlen(pool))]; g[5] = ' '; g[6] = 0; strcat(s_wBuf[2], g); }
  s_wLines[s_wNLines++] = s_wBuf[2];
}
static void warmItem() {
  loadToks(s_wLines[s_wLine], nullptr);
  while (s_wTok >= s_ntok) {
    s_wLine++; s_wTok = 0;
    if (s_wLine >= s_wNLines) { s_wDone = true; return; }
    loadToks(s_wLines[s_wLine], nullptr);
  }
  repBegin(s_toks[s_wTok]);
}
static void warmStart() {
  warmBuild(s_wLevel);
  s_wLine = s_wTok = s_wClean = s_wGroups = 0; s_wDone = false;
  warmItem();
}
static void warmService(const Input &in) {
  if (s_wDone) { if (in.click) { s_pick = curLesson(); s_mode = M_PICK; } return; }
  if (in.turn > 0) { s_wTok++; warmItem(); return; }
  if (in.click) repPlay();
  if (repDone()) {
    s_wGroups++; if (!P.errAny) s_wClean++;
    s_wTok++; warmItem();
  }
}
static void warmDraw() {
  if (s_wDone) {
    scrRow(0, false, "Warm-up done");
    scrRow(1, false, "%d/%d clean", s_wClean, s_wGroups);
    for (int r = 2; r < 6; r++) scrRow(r, false, "");
    scrRow(6, false, "Click: lessons");
    scrRow(7, false, "Hold: back");
    return;
  }
  if (s_wLevel >= WARM_FULL) scrRow(0, false, "Full CWA %d/%d", s_wLine + 1, s_wNLines);
  else scrRow(0, false, "Warm S%d %d/%d", s_wLevel, s_wLine + 1, s_wNLines);
  repDrawBody();
  scrRow(6, false, "Click: hear it");
  scrRow(7, false, "Turn: skip");
}
static void warmPickDraw() {
  scrRow(0, false, "Warm-up level");
  scrRow(1, false, "Turn, click: go");
  if (s_wLevel >= WARM_FULL) {
    scrBig("Full");
    scrRow(4, false, "CW Academy");
    scrRow(5, false, "Everyday Send");
  } else {
    char b[9]; snprintf(b, sizeof b, "S%d", s_wLevel);
    scrBig(b);
    scrRow(4, false, s_wLevel ? "1-0 + letters" : "1-0 only");
    char pool[48]; poolFor(s_wLevel, pool);
    scrRow(5, false, "%.16s", s_wLevel ? pool : "");
  }
  scrRow(6, false, "Yours: S%d", curLesson());
  scrRow(7, false, "Hold: back");
}

// ---------------------------------------------------------------- Call Sign Sprint (RufzXP-style, send it back)
// Same as the web trainer's sprint, but you send each call back with the paddle instead of typing it.
// Each call plays once at the current speed. Right: +2 wpm. Wrong: -3 wpm (one try). Points = characters x
// wpm; hearing it again (click) halves that call's points. Only full runs count toward the best score.
static const char *const PFX_US[] = {"K","W","N","AA","AB","AC","AD","AE","AF","AG","AI","AJ","AK","KA","KB","KC","KD","KE","KF","KG","KI","KJ","KK","KM","KN","KO","KQ","KW","WA","WB","WD","WQ"};
static const char *const PFX_DX[] = {"G","M","2E","DL","DK","DJ","F","EA","I","IK","IZ","ON","PA","OH","SM","LA","OZ","SP","OK","OM","HA","YO","LZ","9A","S5","OE","HB9","EI","GM","GW","CT","UA","RA","UR","JA","JH","JR","VE","VA","VK","ZL","ZS","PY","LU","CE","XE","KP4","KH6","KL7","4X","SV","TA"};
template <size_t N> static const char *pickOf(const char *const (&a)[N]) { return a[rnd(N)]; }
static void ltrs(char *out, int n) { int l = strlen(out); for (int i = 0; i < n; i++) out[l + i] = 'A' + rnd(26); out[l + n] = 0; }
static void digit(char *out) { int l = strlen(out); out[l] = '0' + rnd(10); out[l + 1] = 0; }
static void randCall(char *c) {  // ported from js/qso.js rcall()
  c[0] = 0;
  if (rnd(100) < 55) {
    const char *p = pickOf(PFX_US); strcpy(c, p); digit(c);
    ltrs(c, strlen(p) == 1 ? 2 + rnd(2) : 1 + rnd(3));
  } else {
    const char *p = pickOf(PFX_DX); strcpy(c, p);
    int pl = strlen(p);
    if (!(pl == 3 && p[2] >= '0' && p[2] <= '9')) digit(c);
    ltrs(c, 2 + rnd(2));
  }
  int r = rnd(100);
  if (r < 5) strcat(c, "/P"); else if (r < 8) strcat(c, "/M"); else if (r < 11) { strcat(c, "/"); digit(c); }
}
static int s_gSel = 2; static bool s_gEdit = false;
struct Sprint { int i, n, w, pts, ok, peak, start, lastPts; bool done; };
static Sprint SP;
static void sprintNext() {
  if (SP.i >= SP.n) { SP.done = true; E.st = E_IDLE;
    if (SP.pts > g_prog.sprintBest) g_prog.sprintBest = SP.pts;
    if (SP.peak > g_prog.sprintPeak) g_prog.sprintPeak = SP.peak;
    storeMarkDirty(); return; }
  char c[24]; randCall(c);
  echoBegin(c, true, true, SP.w, SP.w, true);
}
static void sprintStart() {
  memset(&SP, 0, sizeof SP);
  SP.n = g_prog.sprintCalls == 25 ? 25 : 50;
  SP.w = SP.start = clampi(g_prog.sprintStart ? g_prog.sprintStart : 20, 10, 40);
  sprintNext();
}
static void gamesService(const Input &in) {
  if (!g_prog.sprintStart) g_prog.sprintStart = 20;
  if (g_prog.sprintCalls != 25 && g_prog.sprintCalls != 50) g_prog.sprintCalls = 50;
  if (in.turn) {
    if (!s_gEdit) s_gSel = wrapi(s_gSel + in.turn, 3);
    else if (s_gSel == 0) { g_prog.sprintStart = clampi(g_prog.sprintStart + in.turn, 10, 40); storeMarkDirty(); }
    else if (s_gSel == 1) { g_prog.sprintCalls = g_prog.sprintCalls == 25 ? 50 : 25; storeMarkDirty(); }
  }
  if (in.click) {
    if (s_gSel == 2) { sprintStart(); s_mode = M_SPRINT; }
    else s_gEdit = !s_gEdit;
  }
}
static void gamesDraw() {
  scrRow(0, false, "Call Sign Sprint");
  scrRow(1, false, "Best %u  pk %u", g_prog.sprintBest, g_prog.sprintPeak);
  scrRow(2, false, "");
  scrRow(3, s_gSel == 0, "%cStart %2u wpm", s_gSel == 0 && s_gEdit ? '>' : ' ', g_prog.sprintStart ? g_prog.sprintStart : 20);
  scrRow(4, s_gSel == 1, "%cCalls %u", s_gSel == 1 && s_gEdit ? '>' : ' ', g_prog.sprintCalls == 25 ? 25 : 50);
  scrRow(5, s_gSel == 2, " Go!");
  scrRow(6, false, "Send each call");
  scrRow(7, false, "back. Hold: back");
}
static void sprintService(const Input &in) {
  if (SP.done) { if (in.click) s_mode = M_GAMES; return; }
  if (!echoService(in)) return;
  int len = strlen(E.item);
  SP.lastPts = E.lastOk ? len * SP.w * (E.replays ? 1 : 2) / 2 : 0;
  SP.pts += SP.lastPts;
  if (E.lastOk) { SP.ok++; if (SP.w > SP.peak) SP.peak = SP.w; SP.w = SP.w + 2 > 60 ? 60 : SP.w + 2; }
  else SP.w = SP.w - 3 < 8 ? 8 : SP.w - 3;
  SP.i++;
  sprintNext();
}
static void sprintDraw() {
  if (SP.done) {
    scrRow(0, false, "Sprint done");
    scrRow(1, false, "%d pts%s", SP.pts, SP.pts >= (int)g_prog.sprintBest && SP.pts ? " BEST!" : "");
    scrRow(2, false, "Right %d/%d", SP.ok, SP.n);
    scrRow(3, false, "Start %d wpm", SP.start);
    scrRow(4, false, "Peak  %d wpm", SP.peak);
    scrRow(5, false, "");
    scrRow(6, false, "Click: again");
    scrRow(7, false, "Hold: back");
    return;
  }
  scrRow(0, false, "%d/%d  %dwpm", SP.i + 1, SP.n, SP.w);
  echoDrawBody();
  scrRow(5, false, "Score %d", SP.pts);
  scrRow(6, false, "Click: again 1/2");
  scrRow(7, false, "Hold: stop");
}

// ---------------------------------------------------------------- dispatch
void appSetup() { s_wLevel = g_prog.warmLevel <= WARM_FULL ? g_prog.warmLevel : 0; }

void appOnChar(char c) {
  switch (s_mode) {
    case M_KEYER: keyerChar(c == '#' ? '_' : c); break;  // '_' = not a Morse character
    case M_CALL: callChar(c); break;
    case M_WARM: repChar(c); break;
    case M_LESSON: if (s_pause != RUNNING) break;  // paused: the keyer still sounds, nothing is graded
                   if (R.step == S_NUMSEND) repChar(c); else echoChar(c); break;
    case M_ECHO: case M_SPRINT: echoChar(c); break;
    default: break;
  }
}

void appService(const Input &in) {
  if (in.hold) {  // back one level
    playStop();
    E.st = E_IDLE;
    s_pause = RUNNING; s_holdMs = 0;
    switch (s_mode) {
      case M_CALL: callSave(); s_mode = M_SETTINGS; break;
      case M_LESSON: s_mode = M_PICK; break;
      case M_WARM: s_mode = M_WARMPICK; break;
      case M_SPRINT: s_mode = M_GAMES; break;
      case M_MENU: s_mode = M_KEYER; break;
      case M_KEYER: s_menu = 0; s_mode = M_MENU; break;
      default: s_mode = M_MENU; break;
    }
    s_edit = false; s_resetYes = false; s_gEdit = false;
    return;
  }
  switch (s_mode) {
    case M_MENU:
      if (in.turn) s_menu = wrapi(s_menu + in.turn, MENU_N);
      if (in.click) {
        switch (s_menu) {
          case 0: s_mode = M_KEYER; break;
          case 1: s_pick = curLesson(); s_mode = M_PICK; break;
          case 2: s_mode = M_ECHO; freeStart(); break;
          case 3: s_mode = M_WARMPICK; break;
          case 4: s_mode = M_GAMES; s_gSel = 2; s_gEdit = false; break;
          case 5: s_mode = M_SETTINGS; s_edit = false; break;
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
        else if (s_item == I_RESET && s_edit) {  // second click: apply if YES
          if (s_resetYes) {
            uint8_t lvl = g_prog.warmLevel;
            memset(&g_prog, 0, sizeof g_prog);
            g_prog.magic = PROGRESS_MAGIC; g_prog.warmLevel = lvl;
            storeMarkDirty();
          }
          s_resetYes = false; s_edit = false;
        }
        else s_edit = !s_edit;
      }
      break;
    case M_CALL: callService(in); break;
    case M_PICK:
      if (in.turn) s_pick = wrapi(s_pick + in.turn, 9);
      if (in.click) { lessonStart(s_pick); s_mode = M_LESSON; }
      break;
    case M_LESSON: if (lessonLarge()) lessonServiceLarge(in); else lessonService(in); break;
    case M_ECHO: freeService(in); break;
    case M_WARMPICK:
      if (in.turn) s_wLevel = wrapi(s_wLevel + in.turn, WARM_FULL + 1);
      if (in.click) {
        if (g_prog.warmLevel != s_wLevel) { g_prog.warmLevel = s_wLevel; storeMarkDirty(); }
        warmStart(); s_mode = M_WARM;
      }
      break;
    case M_WARM: warmService(in); break;
    case M_GAMES: gamesService(in); break;
    case M_SPRINT: sprintService(in); break;
  }
}

void appDraw() {
  char b[24];
  scrCanvasOff();
  scrBigOff();  // each screen turns on the double-size bands it uses
  switch (s_mode) {
    case M_MENU:
      scrRow(0, false, "MCT3 menu");
      scrRow(1, false, "%uwpm %s %s", g_set.wpm, modeShort(g_set.mode), Serial ? "PC" : "");
      for (int i = 0; i < MENU_N; i++) scrRow(2 + i, i == s_menu, " %s", MENU[i]);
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
      scrRow(0, false, "Settings");
      scrRow(1, false, s_edit ? (s_item == I_RESET ? "Turn, click: OK" : "Turn: change") : (s_item == I_CALL ? "Click: enter" : "Click: edit"));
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
    case M_WARMPICK: warmPickDraw(); break;
    case M_WARM: warmDraw(); break;
    case M_GAMES: gamesDraw(); break;
    case M_SPRINT: sprintDraw(); break;
  }
}
