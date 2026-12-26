// MCT v3 rev1 - pins, defaults and shared types.
#pragma once
#include <Arduino.h>
#include <pico/util/queue.h>

#define FW_VERSION "mct3-r2.2"

// ---- pins (RP2040-Zero, see WIRING.md) ----
constexpr uint8_t PIN_DIT    = 14;  // jack TIP   (dit paddle)
constexpr uint8_t PIN_DAH    = 15;  // jack RING1 (dah paddle)
constexpr uint8_t PIN_BUZ    = 7;   // buzzer I/O (PWM)
constexpr uint8_t PIN_SDA    = 4;   // OLED SDA (I2C0)
constexpr uint8_t PIN_SCL    = 5;   // OLED SCL (I2C0)
constexpr uint8_t PIN_ENC_A  = 8;   // encoder CLK
constexpr uint8_t PIN_ENC_B  = 3;   // encoder DT
constexpr uint8_t PIN_ENC_SW = 6;   // encoder SW (push)
// GP9 reserved for a future rig key output.

constexpr uint32_t DEBOUNCE_US = 5000;

enum KeyerMode : uint8_t { IAMBIC_B = 0, IAMBIC_A = 1, STRAIGHT = 2 };
enum OutMode   : uint8_t { OUT_KEYED = 0, OUT_PADDLES = 1, OUT_NONE = 2 };

// Written by core 0 (menu), read by core 1 (keyer) one field at a time.
struct Settings {
  uint16_t magic;
  uint8_t  wpm;        // 10..40
  uint8_t  mode;       // KeyerMode
  uint8_t  swap;       // 1 = swap dit/dah
  uint8_t  sidetone;   // 1 = buzzer on
  uint8_t  activeLow;  // 1 = buzzer module sounds when I/O is low ("low-level trigger")
  uint8_t  output;     // OutMode
  uint16_t toneHz;     // 400..1000
  uint8_t  volPct;     // PWM duty %, 1..50
  uint8_t  cwpm;       // trainer playback character speed, 10..40
  uint8_t  ewpm;       // trainer playback effective (Farnsworth) speed, 5..cwpm
  uint8_t  bigText;    // 0 = small, 1 = large: keyer text 3 lines x 8, lessons full screen with click = pause
  uint8_t  autoClr;    // keyer screen auto clear: 0 off, 1 = 15 s, 2 = 30 s, 3 = 60 s
  uint8_t  showCall;   // keyer screen top line: 1 = callsign (double size), 0 = status
  char     call[11];   // operator callsign, A-Z 0-9 /
};
extern volatile Settings g_set;
constexpr uint16_t SETTINGS_MAGIC = 0x4D35;

// One timing event from the keyer core, stamped with the microsecond clock.
struct KeyEvent { uint64_t t; uint8_t ch; uint8_t on; };  // ch: 'K' keyed, 'D' dit paddle, 'A' dah paddle
extern queue_t g_evq;
extern volatile uint32_t g_drops;

// Once-a-second loop report from the keyer core (same meaning as firmware v4/v5 'L' lines).
struct LoopReport { volatile uint32_t maxGap, slow, seq; };
extern LoopReport g_rep;
extern volatile bool g_keyerIdle;

// Trainer playback: core 0 fills text, then sets state = PLAY_REQ; core 1 plays it on the buzzer
// with Farnsworth spacing (no keyboard output, no K events). A paddle press stops it.
enum PlayState : uint8_t { PLAY_IDLE = 0, PLAY_REQ = 1, PLAY_BUSY = 2, PLAY_STOP = 3 };
struct PlayReq {
  char text[96];
  volatile uint8_t cwpm, ewpm;
  volatile uint8_t state;
  volatile int16_t pos;      // index of the character being played
  volatile uint64_t endUs;   // when playback finished or was stopped
  volatile uint32_t doneSeq; // +1 each time a playback ends
  volatile uint8_t aborted;  // last playback was cut short (paddle or stop request)
};
extern PlayReq g_play;

// Lesson progress, saved with the settings.
struct Progress {
  uint16_t magic;
  uint8_t charPct[9], wordPct[9], callPct[9], mastered[9];  // index 0 = numbers session, 1..8 = K5LN sessions
  uint8_t warmLevel;                                       // 0..8 = up to that session, 9 = full CWA
  uint8_t sprintStart, sprintCalls, sprintPeak;            // Call Sign Sprint: last start wpm, 25/50, best peak wpm
  uint16_t sprintBest;                                     // best score on a full run
};
extern Progress g_prog;
constexpr uint16_t PROGRESS_MAGIC = 0x5054;
