#pragma once
void storeLoad();        // read settings from flash (defaults if blank or invalid)
void storeMarkDirty();   // a setting changed; saved a few seconds later while the keyer is idle
void storeService();
