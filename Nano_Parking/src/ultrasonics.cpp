#include "ultrasonics.h"

ultrasonic_t ultrasonics[US_COUNT] = {
    {3, 2, 5.0},   //trig, echo, threshold   //3 posibil la threshold
    {4, 5, 5.0},   
    {6, 7, 5.0},  
    {8, 9, 5.0}   
};

float occupied_threshold = 4.5;


void ultrasonics_init() {
  for (int i = 0; i < US_COUNT; i++) {
    pinMode(ultrasonics[i].trig, OUTPUT);
    pinMode(ultrasonics[i].echo, INPUT);
  }
}

static float ping(int idx) {
  digitalWrite(ultrasonics[idx].trig, LOW);
  delayMicroseconds(2);
  digitalWrite(ultrasonics[idx].trig, HIGH);
  delayMicroseconds(10);
  digitalWrite(ultrasonics[idx].trig, LOW);
  long dur = pulseIn(ultrasonics[idx].echo, HIGH, 25000);
  if (dur == 0) return -1.0f;
  return dur * 0.0343f / 2.0f;
}

float readUltrasonic(int idx) {
  const int N = 5;
  float samples[N];
  int valid = 0;

  for (int i = 0; i < N; i++) {
    float v = ping(idx);
    if (v >= 0) samples[valid++] = v;
    delay(30);  // HC-SR04 needs ≥30ms between pings to avoid ghost echoes
  }

  if (valid == 0) return -1.0f;

  // bubble sort → pick median
  for (int i = 0; i < valid - 1; i++)
    for (int j = i + 1; j < valid; j++)
      if (samples[j] < samples[i]) { float t = samples[i]; samples[i] = samples[j]; samples[j] = t; }

  return samples[valid / 2];
}

bool is_occupied_standard(int idx)
{
  return (readUltrasonic(idx)<=occupied_threshold);
}

void readAllUltrasonics() {
    Serial.print("SE1 "); Serial.print(readUltrasonic(SE1)); Serial.print("|");
    Serial.print("SE2 "); Serial.print(readUltrasonic(SE2)); Serial.print("|");
    Serial.print("SX1 "); Serial.print(readUltrasonic(SX1)); Serial.print("|");
    Serial.print("SX2 "); Serial.print(readUltrasonic(SX2)); Serial.print("|");
    Serial.println("");
}

bool is_car_present(int idx)
{
  float res = readUltrasonic(idx);
  return ((res < ultrasonics[idx].threshold) && res >= 0.0f);
}


