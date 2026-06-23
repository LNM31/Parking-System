#include "servos.h"
#include <Servo.h>

static Servo servos[2];

// Angles (degrees) for open/closed positions — adjust per your gate geometry
static const int EXIT_OPEN  = 160;
static const int EXIT_CLOSED = 50;
static const int ENTRY_OPEN  = 130;
static const int ENTRY_CLOSED = 180;


void servos_init() {
    servos[SERVO_ENTRY].attach(SERVO_ENTRY_PIN);
    servos[SERVO_EXIT].attach(SERVO_EXIT_PIN);
    entry_close();
    exit_close();
}

void servo_set_angle(int id, int angle) {
    if (id < 0 || id > 1) return;
    servos[id].write(angle);
}

void entry_open()
{
    servo_set_angle(SERVO_ENTRY, ENTRY_OPEN);
}

void entry_close()
{
    servo_set_angle(SERVO_ENTRY, ENTRY_CLOSED);
}

void exit_open()
{
    servo_set_angle(SERVO_EXIT, EXIT_OPEN);
}

void exit_close()
{
    servo_set_angle(SERVO_EXIT, EXIT_CLOSED);
}

