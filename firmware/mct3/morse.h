#pragma once
// Morse table shared by the decoder (core 0) and the trainer playback (core 1).
// Prosigns use the web trainer's single-character stand-ins:
//   + AR   = BT   * SK   & AS   ~ BK   ( KN
const char *morseCode(char c);       // ".-" or nullptr
char morseChar(const char *code);    // 'A' or 0
