#include <Arduino.h>
#include <string.h>
#include <stdlib.h>
#include <stdio.h>

#include "UartProtocol.h"
#include "ultrasonics.h"
#include "servos.h"
#include "lcd.h"
#include "semaphore.h"

// ─────────────────────────────────────────────────────────────────────────────
// Nano = strat de jos: citeste cei 4 senzori si actioneaza bariere/LCD/semafor.
// Mintea (OCR, DB, decizii) sta pe RPi. Comunicare prin USB-serial @ 9600.
//
// Protocol (vezi CLAUDE.md / PROTOCOL):
//   Nano -> RPi :  SE1:1/0  SE2:1/0  SX1:1/0  SX2:1/0   ACK:EU/ED/XU/XD   HB   RDY
//   RPi  -> Nano:  BAR:EU/ED/XU/XD   SEM:RED/YELLOW/GREEN   LCD:layout;spots;plate
//
// IMPORTANT: pe Serial merge DOAR protocolul. Fara print-uri de debug.
// ─────────────────────────────────────────────────────────────────────────────

UartProtocol uart(Serial, 9600);

// Numele trimise pe serial, in ordinea indicilor din ultrasonics.h (SE1,SE2,SX1,SX2)
static const char* const SENSOR_NAME[US_COUNT] = { "SE1", "SE2", "SX1", "SX2" };

// Starea curenta (deja filtrata de mediana din readUltrasonic) — emitem doar la schimbare
static bool    sensor_state[US_COUNT] = { false, false, false, false };
static uint8_t poll_idx = 0;                       // round-robin: un senzor / loop

static unsigned long last_hb = 0;
static const unsigned long HB_INTERVAL_MS = 2000;

// ─── LCD: parseaza "layout;spots;plate" respectand campurile goale ────────────
static void handle_lcd(const char* arg) {
    char layout[16] = {0};
    char spots_s[8] = {0};
    char plate[11]  = {0};
    int  i;

    const char* p = arg;
    for (i = 0; *p && *p != ';' && i < 15; i++) layout[i] = *p++;
    if (*p == ';') p++;
    for (i = 0; *p && *p != ';' && i < 7;  i++) spots_s[i] = *p++;
    if (*p == ';') p++;
    for (i = 0; *p && *p != ';' && i < 10; i++) plate[i] = *p++;

    LcdMessage m;
    m.spots = atoi(spots_s);
    strncpy(m.plate_number, plate, sizeof(m.plate_number) - 1);
    m.plate_number[sizeof(m.plate_number) - 1] = '\0';

    if      (strcmp(layout, "SPOTS") == 0)      m.layout = LCD_LAYOUT_AVAILABLE_SPOTS;
    else if (strcmp(layout, "VALIDATING") == 0) m.layout = LCD_LAYOUT_VALIDATING;
    else if (strcmp(layout, "GRANTED") == 0)    m.layout = LCD_LAYOUT_ACCESS_GRANTED;
    else if (strcmp(layout, "DENIED") == 0)     m.layout = LCD_LAYOUT_ACCESS_DENIED;
    else if (strcmp(layout, "FULL") == 0)       m.layout = LCD_LAYOUT_PARKING_FULL;
    else return;

    lcd_message(&m);
}

// ─── Dispecer comenzi de la RPi ───────────────────────────────────────────────
static void handle_command(const char* msg) {
    if (strncmp(msg, "BAR:", 4) == 0) {
        const char* arg = msg + 4;
        if      (strcmp(arg, "EU") == 0) { entry_open();  uart.send("ACK:EU"); }
        else if (strcmp(arg, "ED") == 0) { entry_close(); uart.send("ACK:ED"); }
        else if (strcmp(arg, "XU") == 0) { exit_open();   uart.send("ACK:XU"); }
        else if (strcmp(arg, "XD") == 0) { exit_close();  uart.send("ACK:XD"); }
    }
    else if (strncmp(msg, "SEM:", 4) == 0) {
        const char* arg = msg + 4;
        if      (strcmp(arg, "RED") == 0)    semaphore_set(SEM_RED);
        else if (strcmp(arg, "YELLOW") == 0) semaphore_set(SEM_YELLOW);
        else if (strcmp(arg, "GREEN") == 0)  semaphore_set(SEM_GREEN);
    }
    else if (strncmp(msg, "LCD:", 4) == 0) {
        handle_lcd(msg + 4);
    }
}

// ─── Citeste un senzor (round-robin) si emite frontul daca s-a schimbat ───────
static void poll_one_sensor() {
    bool present = is_car_present(poll_idx);
    if (present != sensor_state[poll_idx]) {
        sensor_state[poll_idx] = present;
        char frame[8];
        snprintf(frame, sizeof(frame), "%s:%d", SENSOR_NAME[poll_idx], present ? 1 : 0);
        uart.send(frame);
    }
    poll_idx = (poll_idx + 1) % US_COUNT;
}

void setup() {
    uart.begin();
    ultrasonics_init();
    servos_init();          // ridica/coboara la inchis
    lcd_init();
    semaphore_init();       // pleaca pe rosu

    delay(200);
    uart.send("RDY");       // anunta RPi-ul ca am pornit -> el reseteaza starile
    last_hb = millis();
}

void loop() {
    // 1) Comenzi de la RPi — prioritate, drenam tot ce e gata.
    uart.update();
    while (uart.hasMessage()) {
        handle_command(uart.getMessage());
        uart.update();
    }

    // 2) Un senzor pe iteratie (citirea cu mediana dureaza ~150ms).
    poll_one_sensor();

    // 3) Heartbeat periodic.
    if (millis() - last_hb >= HB_INTERVAL_MS) {
        last_hb = millis();
        uart.send("HB");
    }
}
