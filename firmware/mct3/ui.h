#pragma once
#include "config.h"
void uiSetup();                      // core 0
void uiService();                    // core 0, every loop: knob, button, decoder, one screen row at most
void uiOnEvent(const KeyEvent &e);   // keyer events, for the decoder and paddle indicators
