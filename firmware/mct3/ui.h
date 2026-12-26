#pragma once
#include "config.h"
void uiSetup();                      // core 0
void uiService();                    // core 0, every loop: knob, button, decoder, one screen cell at most
void uiOnEvent(const KeyEvent &e);   // keyer events, for the decoder and paddle indicators
bool uiOledOk();                     // screen found on I2C

// screen (8 rows x 16 chars; rows 0-1 show in the yellow band)
void scrRow(int r, bool inv, const char *fmt, ...);
void scrBig(const char *s);          // rows 2-3, up to 8 double-size characters, centred; nullptr = off
void scrBigBand(int band, const char *s, bool centre);  // band 0-3 = rows 0-1 .. 6-7
void scrBigOff();                    // all bands back to normal rows

// canvas: rows 2-7 (the blue area) as one picture; rows 0-1 stay text
void scrCanvasText(const char *s, int minLen = 0);  // up to 8 characters, as large as fits (one = 48 px high)
void scrCanvasPause();
void scrCanvasPlay();
void scrCanvasOff();

// decoder / paddle state
bool uiPadDit();
bool uiPadDah();
uint64_t uiLastKeyDown();            // time of the most recent key-down (us)
uint64_t uiLetterStart();           // first key-down of the letter being decoded / last decoded
bool uiKeyBusy();                    // keying or a letter still being assembled

struct Input { int turn; bool click; bool hold; };
