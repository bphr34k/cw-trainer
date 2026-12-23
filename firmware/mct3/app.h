#pragma once
#include "ui.h"
void appSetup();
void appService(const Input &in);    // every loop pass
void appDraw();                      // every 50 ms: fill the screen model
void appOnChar(char c);              // decoded character from the keyer, ' ' = word gap
