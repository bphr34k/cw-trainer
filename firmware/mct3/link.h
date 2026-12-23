#pragma once
void linkSetup();    // core 0
void linkService();  // core 0, every loop: drain keyer events -> USB keyboard + serial timing lines
