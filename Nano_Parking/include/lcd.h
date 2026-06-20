#ifndef LCD_I2C_H
#define LCD_I2C_H

#include <Arduino.h>
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

#define LCD_I2C_ADDR   0x27
#define LCD_COLS       20
#define LCD_ROWS       4


typedef enum {
    LCD_LAYOUT_AVAILABLE_SPOTS,   /* "ParKING" + "Locuri disponibile: N"      */
    LCD_LAYOUT_VALIDATING,        /* "ParKING" + validating plate message      */
    LCD_LAYOUT_ACCESS_GRANTED,    /* "ParKING" + "Accesul este permis!"        */
    LCD_LAYOUT_ACCESS_DENIED,     /* "ParKING" + "Accesul NU este permis!"     */
    LCD_LAYOUT_PARKING_FULL,      /* "ParKING" + "Parcare plina"               */
} LcdLayout;


typedef struct {
    LcdLayout layout;
    int       spots;
    char      plate_number[11];   
} LcdMessage;


void lcd_init(void);
void lcd_clear(void);
void lcd_backlight(bool on);
void lcd_message(const LcdMessage *msg);
void parking_logo_top(void);
void parking_logo_bottom(void);
void crown(int column, int row);

#endif 