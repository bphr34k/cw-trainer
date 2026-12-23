// MCT v3 rev1 - pins, defaults and shared types.
#pragma once
#include <Arduino.h>
#include <pico/util/queue.h>

#define FW_VERSION "mct3-r1"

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
  uint8_t  rsv;
};
extern volatile Settings g_set;
constexpr uint16_t SETTINGS_MAGIC = 0x4D33;

// One timing event from the keyer core, stamped with the microsecond clock.
struct KeyEvent { uint64_t t; uint8_t ch; uint8_t on; };  // ch: 'K' keyed, 'D' dit paddle, 'A' dah paddle
extern queue_t g_evq;
extern volatile uint32_t g_drops;

// Once-a-second loop report from the keyer core (same meaning as firmware v4/v5 'L' lines).
struct LoopReport { volatile uint32_t maxGap, slow, seq; };
extern LoopReport g_rep;
extern volatile bool g_keyerIdle;
