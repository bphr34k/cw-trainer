// MCT v3 rev1 - all-in-one CW keyer + trainer, RP2040-Zero, C++ (Arduino-Pico core).
// Fork of firmware/pico v5.1 (CircuitPython) - same keying rules and serial protocol.
//
// The code lives in main.cpp, keyer.cpp, link.cpp, ui.cpp and store.cpp. This file stays
// empty on purpose: the Arduino build generates prototypes for functions in .ino files,
// and keeping setup()/loop() in a .cpp file means nothing gets generated or rewritten.
//
// Build: board "Waveshare RP2040 Zero" (earlephilhower core), USB Stack "Pico SDK", library U8g2.
