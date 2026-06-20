#pragma once
#include <Arduino.h>

#define SERVO_ENTRY  0
#define SERVO_EXIT   1

#define SERVO_ENTRY_PIN  10
#define SERVO_EXIT_PIN   11

void servos_init();
void servo_set_angle(int id, int angle);
void entry_close();
void entry_open();
void exit_close();
void exit_open();