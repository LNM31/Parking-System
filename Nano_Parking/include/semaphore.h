#pragma once
#include <Arduino.h>

// Semafor (3 LED-uri) = doar la IESIRE.
// Pini liberi pe Nano: A4/A5 sunt I2C (LCD), 2-9 ultrasonici, 10/11 servo.
// Folosim A0/A1/A2 ca pini digitali.
#define SEM_RED_PIN     A0
#define SEM_YELLOW_PIN  A1
#define SEM_GREEN_PIN   A2

typedef enum {
    SEM_RED,
    SEM_YELLOW,
    SEM_GREEN,
} SemColor;

void semaphore_init();
void semaphore_set(SemColor color);
