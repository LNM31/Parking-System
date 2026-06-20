#include "lcd.h"
#include <stdio.h>

LiquidCrystal_I2C lcd(LCD_I2C_ADDR, LCD_COLS, LCD_ROWS);


void lcd_init(void)
{
        
    byte crown_L[] = { 0x10, 0x10, 0x14, 0x1E, 0x1F, 0x1F, 0x1F, 0x1F };
    byte crown_M[] = { 0x04, 0x04, 0x04, 0x04, 0x1F, 0x1F, 0x1F, 0x1F };
    byte crown_R[] = { 0x01, 0x01, 0x05, 0x0F, 0x1F, 0x1F, 0x1F, 0x1F };

    Wire.begin();
    lcd.init();
    lcd.createChar(0, crown_L);
    lcd.createChar(1, crown_M);
    lcd.createChar(2, crown_R);
    lcd.clear(); 
    lcd.backlight();
}

void lcd_clear(void)
{
    lcd.clear();
}

void lcd_backlight(bool on)
{
    if (on)
        lcd.backlight();
    else
        lcd.noBacklight();
}

void crown(int column, int row)
{
    lcd.setCursor(column, row);
    lcd.write(byte(0)); // crown
    lcd.write(byte(1)); 
    lcd.write(byte(2)); 
}

void parking_logo_top()
{
            crown(0, 0);
            lcd.setCursor(6, 0);
            lcd.print("ParKING");
            crown(17,0);
}

void parking_logo_bottom()
{
    crown(0, 3);
    crown(17, 3);
}

void lcd_message(const LcdMessage *msg)
{
    char buf[LCD_COLS + 1];

    lcd.clear();

    switch (msg->layout) {

        case LCD_LAYOUT_AVAILABLE_SPOTS:
            parking_logo_top();
            lcd.setCursor(2, 2);
            lcd.print("Locuri libere: ");
            lcd.print(msg->spots);
            parking_logo_bottom();
            break;

        case LCD_LAYOUT_VALIDATING:
            parking_logo_top();
            lcd.setCursor(3, 1);
            lcd.print("Validare numar");
            lcd.setCursor(0, 2);
            lcd.print("de inmatriculare ...");
            parking_logo_bottom();
            break;

        case LCD_LAYOUT_ACCESS_GRANTED:
            parking_logo_top();
            lcd.setCursor(6, 1);
            lcd.print(msg->plate_number);
            lcd.setCursor(3, 2);
            lcd.print("Acces PERMIS :)");
            parking_logo_bottom();
            break;

        case LCD_LAYOUT_ACCESS_DENIED:
            parking_logo_top();
            lcd.setCursor(6, 1);
            lcd.print(msg->plate_number);
            lcd.setCursor(2, 2);
            lcd.print("Acces RESPINS :/");
            parking_logo_bottom();
            break;

        case LCD_LAYOUT_PARKING_FULL:
            parking_logo_top();
            lcd.setCursor(4, 1);
            lcd.print("Parcare plina");
            lcd.setCursor(5, 2);
            lcd.print("Reveniti :(");
            parking_logo_bottom();
            break;
    }
}



