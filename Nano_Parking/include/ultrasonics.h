#pragma once
#include <Arduino.h>

#define US_COUNT 4
#define SE1 0
#define SE2 1
#define SX1 2
#define SX2 3

typedef struct {
    int trig;
    int echo;
    float threshold;
} ultrasonic_t;

extern ultrasonic_t ultrasonics[US_COUNT];

void ultrasonics_init();
float readUltrasonic(int idx);
void readAllUltrasonics();
bool is_occupied_standard(int idx);
bool is_car_present(int idx);