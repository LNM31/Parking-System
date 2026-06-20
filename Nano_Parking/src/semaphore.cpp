#include "semaphore.h"

void semaphore_init() {
    pinMode(SEM_RED_PIN, OUTPUT);
    pinMode(SEM_YELLOW_PIN, OUTPUT);
    pinMode(SEM_GREEN_PIN, OUTPUT);
    semaphore_set(SEM_RED);          // poarta de iesire pleaca pe rosu (inchisa)
}

void semaphore_set(SemColor color) {
    digitalWrite(SEM_RED_PIN,    color == SEM_RED);
    digitalWrite(SEM_YELLOW_PIN, color == SEM_YELLOW);
    digitalWrite(SEM_GREEN_PIN,  color == SEM_GREEN);
}
